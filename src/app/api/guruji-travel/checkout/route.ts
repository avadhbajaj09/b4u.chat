import { NextResponse } from 'next/server';
import { verifyShortLivedToken } from '@/lib/guruji-travel/security';
import {
  handleTravelPaymentWebhook,
  type PaymentWebhookInput,
} from '@/lib/guruji-travel/payments';

/**
 * GET /api/guruji-travel/checkout?token=...&session=...
 * Verifies the short-lived checkout authorization token before displaying session details.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token') || '';
  const sessionId = searchParams.get('session') || '';

  const payload = verifyShortLivedToken(token);
  if (!payload || payload.scope !== 'checkout') {
    return NextResponse.json(
      { error: 'Checkout link expired or invalid. Request a fresh CAD quote in WhatsApp.' },
      { status: 401 },
    );
  }

  return NextResponse.json({
    valid: true,
    sessionId,
    offerRef: payload.ref ?? null,
    currency: 'CAD',
    mode: 'demo_checkout',
  });
}

/**
 * POST /api/guruji-travel/checkout
 * Verified & idempotent payment webhook receiver for CAD checkout reconciliation.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get('x-guruji-signature');

  let body: Omit<PaymentWebhookInput, 'rawBody' | 'signatureHeader'>;
  try {
    body = JSON.parse(rawBody) as Omit<PaymentWebhookInput, 'rawBody' | 'signatureHeader'>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (!body.idempotencyKey || !body.offer || !body.eventType) {
    return NextResponse.json(
      { error: 'idempotencyKey, offer, and eventType are required' },
      { status: 400 },
    );
  }

  const outcome = await handleTravelPaymentWebhook({
    ...body,
    rawBody,
    signatureHeader: sig,
  });

  const status = outcome.status === 'invalid_signature' ? 401 : 200;
  return NextResponse.json(outcome, { status });
}
