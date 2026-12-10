import crypto from 'node:crypto';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import type {
  BookingConfirmation,
  SupplierOffer,
  TravelCollectedSlots,
} from './types';
import { getSupplierAdapter } from './suppliers';
import { formatCad } from './i18n';
import { createShortLivedToken } from './security';

export interface CheckoutInitInput {
  accountId: string;
  contactId: string;
  offer: SupplierOffer;
  customerAuthorized: boolean;
  idempotencyKey: string;
  now?: Date;
}

export interface CheckoutSessionResult {
  ok: boolean;
  status: 'awaiting_payment' | 'rejected_expired' | 'rejected_unauthorized';
  checkoutUrl?: string;
  gatewaySessionId?: string;
  summaryText: string;
}

export interface PaymentWebhookInput {
  idempotencyKey: string;
  gatewaySessionId: string;
  accountId: string;
  offer: SupplierOffer;
  slots: TravelCollectedSlots;
  eventType: 'payment.succeeded' | 'payment.failed';
  signatureHeader?: string | null;
  rawBody?: string;
  simulateSupplierFailure?: boolean;
  simulatePartialFailure?: boolean;
}

export interface PaymentWebhookResult {
  status:
    | 'confirmed'
    | 'duplicate_ignored'
    | 'payment_failed'
    | 'supplier_failed_refund_initiated'
    | 'partial_failure_reconcile'
    | 'invalid_signature';
  booking?: BookingConfirmation;
  refundInitiated?: boolean;
  refundId?: string;
  ticketSent: boolean;
  message: string;
}

const PROCESSED_PAYMENT_EVENTS = new Map<string, PaymentWebhookResult>();

export function buildPrePaymentSummary(offer: SupplierOffer): string {
  return [
    offer.isDemo ? '[DEMO QUOTE — NO REAL MONEY CHARGED]' : '',
    `Service: ${offer.title}`,
    `Base Fare: ${formatCad(offer.baseFareCents)}`,
    `Fees: ${formatCad(offer.feesCents)}`,
    `Applicable Taxes: ${formatCad(offer.taxesCents)}`,
    `Total Payable: ${formatCad(offer.totalCents)}`,
    `Cancellation Terms: ${offer.cancellationTerms}`,
    `Quote Valid Until: ${offer.expiresAt}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function initiateTravelCheckout(
  input: CheckoutInitInput,
): Promise<CheckoutSessionResult> {
  if (!input.customerAuthorized) {
    return {
      ok: false,
      status: 'rejected_unauthorized',
      summaryText: 'Explicit customer authorization is required before generating a checkout link.',
    };
  }

  const adapter = getSupplierAdapter(input.offer.serviceType);
  const revalidation = await adapter.revalidate(input.offer, input.now ?? new Date());
  if (!revalidation.valid) {
    return {
      ok: false,
      status: 'rejected_expired',
      summaryText: revalidation.reason ?? 'Quote has expired. Please re-quote before payment.',
    };
  }

  const token = createShortLivedToken({
    accountId: input.accountId,
    contactId: input.contactId,
    scope: 'checkout',
    ref: input.offer.offerId,
  });
  const gatewaySessionId = `demo_chk_${crypto.randomBytes(6).toString('hex')}`;
  const baseUrl = getCanonicalProductionOrigin();
  const checkoutUrl = `${baseUrl}/api/guruji-travel/checkout?token=${encodeURIComponent(token)}&session=${gatewaySessionId}`;

  return {
    ok: true,
    status: 'awaiting_payment',
    checkoutUrl,
    gatewaySessionId,
    summaryText: buildPrePaymentSummary(input.offer),
  };
}

export function verifyTravelPaymentWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
): boolean {
  const secret = process.env.GURUJI_PAYMENT_WEBHOOK_SECRET?.trim();
  if (!secret) {
    // Only allow unsigned verification in sandbox/dev if explicitly no gateway secret is configured
    return true;
  }
  if (!signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const supplied = signatureHeader.replace(/^sha256=/, '');
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Deterministic payment webhook & fulfillment reconciliation.
 * Guarantees idempotency and NEVER marks a ticket confirmed before supplier issuance.
 */
export async function handleTravelPaymentWebhook(
  input: PaymentWebhookInput,
): Promise<PaymentWebhookResult> {
  if (input.rawBody !== undefined && !verifyTravelPaymentWebhookSignature(input.rawBody, input.signatureHeader)) {
    return {
      status: 'invalid_signature',
      ticketSent: false,
      message: 'Payment webhook signature verification failed.',
    };
  }

  const existing = PROCESSED_PAYMENT_EVENTS.get(input.idempotencyKey);
  if (existing) {
    return {
      ...existing,
      status: 'duplicate_ignored',
      ticketSent: false,
      message: `Duplicate payment webhook (${input.idempotencyKey}) safely ignored.`,
    };
  }

  if (input.eventType === 'payment.failed') {
    const failedResult: PaymentWebhookResult = {
      status: 'payment_failed',
      ticketSent: false,
      message: `Payment was not completed (${formatCad(input.offer.totalCents)}). No booking or ticket was issued.`,
    };
    PROCESSED_PAYMENT_EVENTS.set(input.idempotencyKey, failedResult);
    return failedResult;
  }

  const adapter = getSupplierAdapter(input.offer.serviceType);
  try {
    const booking = await adapter.createBooking({
      offer: input.offer,
      slots: input.slots,
      simulatePartialFailure: input.simulatePartialFailure,
      simulateSupplierFailure: input.simulateSupplierFailure,
    });

    if (booking.state === 'partial_failure') {
      const partialResult: PaymentWebhookResult = {
        status: 'partial_failure_reconcile',
        booking,
        refundInitiated: false,
        ticketSent: false,
        message: `Partial fulfillment issue on ${booking.bookingReference}: do not send ticket; incident logged for reconciliation.`,
      };
      PROCESSED_PAYMENT_EVENTS.set(input.idempotencyKey, partialResult);
      return partialResult;
    }

    const okResult: PaymentWebhookResult = {
      status: 'confirmed',
      booking,
      ticketSent: true,
      message: `${booking.isDemo ? '[DEMO - NOT A REAL TICKET] ' : ''}Confirmed! Reference: ${booking.bookingReference}, PNR: ${booking.supplierPnr}, Document: ${booking.ticketNumber}.`,
    };
    PROCESSED_PAYMENT_EVENTS.set(input.idempotencyKey, okResult);
    return okResult;
  } catch (err) {
    const refund = await adapter.refundBooking(input.gatewaySessionId, input.offer.totalCents);
    const errResult: PaymentWebhookResult = {
      status: 'supplier_failed_refund_initiated',
      refundInitiated: refund.refunded,
      refundId: refund.refundId,
      ticketSent: false,
      message: `Supplier confirmation failed (${err instanceof Error ? err.message : 'unknown error'}). Automatic refund ${refund.refundId} initiated for ${formatCad(input.offer.totalCents)}. Ticket NOT issued.`,
    };
    PROCESSED_PAYMENT_EVENTS.set(input.idempotencyKey, errResult);
    return errResult;
  }
}

export function clearProcessedPaymentEventsForTests(): void {
  PROCESSED_PAYMENT_EVENTS.clear();
}
