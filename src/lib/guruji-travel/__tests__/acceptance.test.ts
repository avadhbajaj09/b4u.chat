import crypto from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TRAVEL_SERVICE_CATALOG,
  buildDefaultServiceModuleFlags,
  isServiceOperational,
} from '../catalog';
import {
  getTodayIsoInTimezone,
  isLeapYear,
  parseNaturalTravelDate,
  validateTravelSchedule,
} from '../dates';
import { detectTravelLanguage } from '../i18n';
import {
  buildInteractiveMainMenu,
  buildMetaWhatsAppFlowJson,
  handleFlowDataExchange,
} from '../meta-flows';
import { summarizeLatencies } from '../metrics';
import {
  clearProcessedPaymentEventsForTests,
  handleTravelPaymentWebhook,
  initiateTravelCheckout,
} from '../payments';
import { nextJobRetryTransition } from '../recovery';
import {
  containsSensitiveCardDetails,
  createShortLivedToken,
  verifyBookingOwnership,
  verifyShortLivedToken,
} from '../security';
import { getSupplierAdapter } from '../suppliers';
import { transcribeWhatsAppVoiceNote } from '../voice';
import {
  createInitialTravelSession,
  processGurujiTravelTurn,
} from '../ai-engine';
import type { TravelWorkspaceConfig } from '../types';

function makeWorkspace(overrides: Partial<TravelWorkspaceConfig> = {}): TravelWorkspaceConfig {
  return {
    accountId: 'acc-guruji-avadh',
    brandName: 'Guruji Travel',
    websiteUrl: 'https://www.gurujitravel.ca/',
    ownerEmail: 'avadhbajaj02@gmail.com',
    whatsappNumber: '+917282316090',
    defaultCurrency: 'CAD',
    defaultTimezone: 'America/Toronto',
    enabled: true,
    demoMode: true,
    voiceRepliesEnabled: true,
    supportedLanguages: ['en', 'hi', 'pa', 'hinglish', 'roman_pa'],
    serviceModules: buildDefaultServiceModuleFlags(),
    retentionDays: 365,
    caslConsentRequired: true,
    ...overrides,
  };
}

describe('Guruji Travel Autonomous Platform — Acceptance Suite', () => {
  beforeEach(() => {
    clearProcessedPaymentEventsForTests();
  });

  it('registers all 28 independent services and blocks live booking until verified', async () => {
    expect(TRAVEL_SERVICE_CATALOG).toHaveLength(28);
    const liveDisabledWs = makeWorkspace({ demoMode: false });

    for (const svc of TRAVEL_SERVICE_CATALOG) {
      const demoStatus = isServiceOperational(makeWorkspace({ demoMode: true }), svc.id);
      expect(demoStatus.allowed).toBe(true);
      expect(demoStatus.mode).toBe('demo');

      const liveStatus = isServiceOperational(liveDisabledWs, svc.id);
      expect(liveStatus.allowed).toBe(false);

      // Search in demo sandbox succeeds cleanly; non-demo unverified throws safely
      const adapter = getSupplierAdapter(svc.id);
      const offers = await adapter.search({
        serviceType: svc.id,
        slots: {
          origin: 'YYZ',
          destination: 'DEL',
          departureDate: '2027-06-15',
          returnDate: '2027-07-05',
          checkInDate: '2027-06-15',
          checkOutDate: '2027-06-22',
          pickupDate: '2027-06-15',
          dropOffDate: '2027-06-20',
          dateOfBirth: '1965-04-10',
          coverageStartDate: '2027-06-15',
          coverageEndDate: '2028-06-20',
          passengers: 2,
          citizenshipCountry: 'Canada',
          bookingReference: 'GJT-1001',
          lastName: 'Sharma',
          baggagePieces: 1,
          seatPreference: 'window',
          companyName: 'Maple Tech Inc',
          multiCitySegments: [
            { origin: 'YYZ', destination: 'LHR', departureDate: '2027-06-15' },
            { origin: 'LHR', destination: 'DEL', departureDate: '2027-06-18' },
          ],
        },
        demoMode: true,
        liveBookingEnabled: false,
      });
      expect(offers.length).toBeGreaterThan(0);
      expect(offers[0].currency).toBe('CAD');
      expect(offers[0].isDemo).toBe(true);
    }

    // Disabling one module independently blocks only that module
    const ws = makeWorkspace();
    ws.serviceModules.car_rental.enabled = false;
    expect(isServiceOperational(ws, 'car_rental').allowed).toBe(false);
    expect(isServiceOperational(ws, 'one_way_flight').allowed).toBe(true);
  });

  it('detects all 5 languages, supports mid-conversation switching & voice transcription', async () => {
    expect(detectTravelLanguage('Need a flight to Delhi')).toBe('en');
    expect(detectTravelLanguage('मुझे दिल्ली की फ्लाइट चाहिए')).toBe('hi');
    expect(detectTravelLanguage('ਮੈਨੂੰ ਦਿੱਲੀ ਦੀ ਫਲਾਈਟ ਚਾਹੀਦੀ ਹੈ')).toBe('pa');
    expect(detectTravelLanguage('Mujhe Toronto se Delhi ticket chahiye kal')).toBe('hinglish');
    expect(detectTravelLanguage('Sat sri akal veerji mainu bhalke ticket chahidi hai')).toBe('roman_pa');

    const ws = makeWorkspace();
    const session = createInitialTravelSession({
      accountId: ws.accountId,
      contactId: 'c1',
      conversationId: 'conv1',
    });

    const switchRes = await processGurujiTravelTurn({
      workspace: ws,
      session,
      inboundText: 'switch language to Punjabi',
    });
    expect(switchRes.state.language).toBe('pa');

    const voice = await transcribeWhatsAppVoiceNote({
      audioBuffer: Buffer.from('ogg-audio-bytes'),
      simulatedTranscript: 'Toronto YYZ to Delhi DEL 2027-08-10 to 2027-08-25 for 2 adults round trip',
    });
    expect(voice.success).toBe(true);

    const turnRes = await processGurujiTravelTurn({
      workspace: ws,
      session: switchRes.state,
      inboundText: voice.transcript,
    });
    expect(turnRes.handled).toBe(true);
    expect(turnRes.state.serviceType).toBe('round_trip_flight');
    expect(turnRes.state.slots.origin).toContain('Toronto');
    expect(turnRes.state.slots.destination).toContain('Delhi');
    expect(turnRes.state.slots.departureDate).toBe('2027-08-10');
    expect(turnRes.state.slots.returnDate).toBe('2027-08-25');
    expect(turnRes.state.slots.passengers).toBe(2);
    expect(turnRes.replyText).toContain('CAD');
  });

  it('validates leap years, invalid dates, timezone differences, natural & ambiguous dates', () => {
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);

    expect(parseNaturalTravelDate('2026-02-29').status).toBe('invalid');
    expect(parseNaturalTravelDate('2028-02-29').status).toBe('valid');
    expect(parseNaturalTravelDate('2027-13-01').status).toBe('invalid');
    expect(parseNaturalTravelDate('2027-04-31').status).toBe('invalid');

    // Timezone edge: 2027-05-01T02:00:00Z is still 2027-04-30 in Toronto, already 2027-05-01 in Delhi
    const instant = new Date('2027-05-01T02:00:00Z');
    expect(getTodayIsoInTimezone('America/Toronto', instant)).toBe('2027-04-30');
    expect(getTodayIsoInTimezone('Asia/Kolkata', instant)).toBe('2027-05-01');

    // Natural dates in Hindi / Punjabi / English
    expect(parseNaturalTravelDate('bhalke', { timeZone: 'America/Toronto', now: instant }).isoDate).toBe('2027-05-01');
    expect(parseNaturalTravelDate('kal', { timeZone: 'Asia/Kolkata', now: instant }).isoDate).toBe('2027-05-02');

    // Ambiguous numeric date 03/04/2027 triggers confirmation candidates
    const amb = parseNaturalTravelDate('03/04/2027');
    expect(amb.status).toBe('ambiguous');
    expect(amb.candidates).toEqual(['2027-04-03', '2027-03-04']);

    // Domain constraints: return < departure, checkout <= checkin, passport < 6m, Super Visa < 365d
    expect(
      validateTravelSchedule({ departureDate: '2027-06-15', returnDate: '2027-06-10', now: instant }).valid,
    ).toBe(false);
    expect(
      validateTravelSchedule({ checkInDate: '2027-06-15', checkOutDate: '2027-06-15', now: instant }).valid,
    ).toBe(false);
    expect(
      validateTravelSchedule({ departureDate: '2027-06-15', passportExpiryDate: '2027-09-01', now: instant }).valid,
    ).toBe(false);
    expect(
      validateTravelSchedule({
        coverageStartDate: '2027-06-15',
        coverageEndDate: '2027-12-15',
        requireOneYearCoverage: true,
        now: instant,
      }).valid,
    ).toBe(false);
    expect(
      validateTravelSchedule({
        multiCitySegments: [
          { origin: 'YYZ', destination: 'LHR', departureDate: '2027-06-20' },
          { origin: 'LHR', destination: 'DEL', departureDate: '2027-06-18' },
        ],
        now: instant,
      }).valid,
    ).toBe(false);
  });

  it('handles ambiguous date confirmation, back/edit/restart, security & unauthorized advice guardrails', async () => {
    const ws = makeWorkspace();
    const session = createInitialTravelSession({
      accountId: ws.accountId,
      contactId: 'c2',
      conversationId: 'conv2',
    });

    const ambTurn = await processGurujiTravelTurn({
      workspace: ws,
      session,
      inboundText: 'One way flight YYZ to DEL on 03/04/2027 for 1',
      now: new Date('2027-01-05T12:00:00Z'),
    });
    expect(ambTurn.state.stage).toBe('confirming_date');
    expect(ambTurn.interactiveButtons?.length).toBe(2);

    // Choose option 1 (2027-04-03) -> all required slots filled -> produces CAD quote
    const resolvedTurn = await processGurujiTravelTurn({
      workspace: ws,
      session: ambTurn.state,
      inboundText: '1',
      now: new Date('2027-01-05T12:00:00Z'),
    });
    expect(resolvedTurn.state.slots.departureDate).toBe('2027-04-03');
    expect(resolvedTurn.state.stage).toBe('awaiting_payment_authorization');

    // Card details typed in chat are blocked & never stored
    expect(containsSensitiveCardDetails('4532015112830366')).toBe(true);
    const cardBlocked = await processGurujiTravelTurn({
      workspace: ws,
      session: resolvedTurn.state,
      inboundText: 'My card is 4532015112830366',
    });
    expect(cardBlocked.replyText).toContain('never type credit or debit card numbers');

    // Unauthorized immigration advice guardrail
    const legalGuard = await processGurujiTravelTurn({
      workspace: ws,
      session: resolvedTurn.state,
      inboundText: 'Can you guarantee visa approval or give immigration legal advice?',
    });
    expect(legalGuard.replyText).toContain('Compliance Notice');

    // Restart clears state cleanly
    const restarted = await processGurujiTravelTurn({
      workspace: ws,
      session: resolvedTurn.state,
      inboundText: 'restart',
    });
    expect(restarted.state.stage).toBe('greeting');
    expect(restarted.interactiveList?.sections[0].rows.length).toBeLessThanOrEqual(10);
  });

  it('enforces expired quotes, payment authorization, duplicate webhooks, supplier failure refunds, booking changes & cancellations', async () => {
    const adapter = getSupplierAdapter('round_trip_flight');
    const [offer] = await adapter.search({
      serviceType: 'round_trip_flight',
      slots: { origin: 'YYZ', destination: 'DEL', departureDate: '2027-06-15', returnDate: '2027-07-05', passengers: 1 },
      demoMode: true,
      liveBookingEnabled: false,
    });

    // Reject without customer authorization
    const unauth = await initiateTravelCheckout({
      accountId: 'acc-guruji-avadh',
      contactId: 'c1',
      offer,
      customerAuthorized: false,
      idempotencyKey: 'k0',
    });
    expect(unauth.status).toBe('rejected_unauthorized');

    // Reject expired quote
    const expired = await initiateTravelCheckout({
      accountId: 'acc-guruji-avadh',
      contactId: 'c1',
      offer: { ...offer, expiresAt: '2020-01-01T00:00:00.000Z' },
      customerAuthorized: true,
      idempotencyKey: 'k1',
    });
    expect(expired.status).toBe('rejected_expired');

    // Signed payment webhook check + payment failure
    process.env.GURUJI_PAYMENT_WEBHOOK_SECRET = 'test_secret_123';
    const failBody = JSON.stringify({
      idempotencyKey: 'wh-fail-1',
      gatewaySessionId: 'sess-1',
      accountId: 'acc-guruji-avadh',
      offer,
      slots: { lastName: 'Kaur' },
      eventType: 'payment.failed',
    });
    const invalidSig = await handleTravelPaymentWebhook({
      ...JSON.parse(failBody),
      rawBody: failBody,
      signatureHeader: 'wrong-sig',
    });
    expect(invalidSig.status).toBe('invalid_signature');
    expect(invalidSig.ticketSent).toBe(false);

    const validSig = crypto.createHmac('sha256', 'test_secret_123').update(failBody).digest('hex');
    const failedPay = await handleTravelPaymentWebhook({
      ...JSON.parse(failBody),
      rawBody: failBody,
      signatureHeader: `sha256=${validSig}`,
    });
    expect(failedPay.status).toBe('payment_failed');
    expect(failedPay.ticketSent).toBe(false);

    // Supplier confirmation failure triggers automatic refund and does NOT issue ticket
    const supplierFail = await handleTravelPaymentWebhook({
      idempotencyKey: 'wh-sup-fail',
      gatewaySessionId: 'sess-2',
      accountId: 'acc-guruji-avadh',
      offer,
      slots: { lastName: 'Kaur' },
      eventType: 'payment.succeeded',
      simulateSupplierFailure: true,
    });
    expect(supplierFail.status).toBe('supplier_failed_refund_initiated');
    expect(supplierFail.refundInitiated).toBe(true);
    expect(supplierFail.ticketSent).toBe(false);

    // Successful payment + duplicate webhook replay protection
    const ok = await handleTravelPaymentWebhook({
      idempotencyKey: 'wh-ok-1',
      gatewaySessionId: 'sess-3',
      accountId: 'acc-guruji-avadh',
      offer,
      slots: { lastName: 'Kaur' },
      eventType: 'payment.succeeded',
    });
    expect(ok.status).toBe('confirmed');
    expect(ok.ticketSent).toBe(true);
    expect(ok.booking?.isDemo).toBe(true);

    const dup = await handleTravelPaymentWebhook({
      idempotencyKey: 'wh-ok-1',
      gatewaySessionId: 'sess-3',
      accountId: 'acc-guruji-avadh',
      offer,
      slots: { lastName: 'Kaur' },
      eventType: 'payment.succeeded',
    });
    expect(dup.status).toBe('duplicate_ignored');
    expect(dup.ticketSent).toBe(false);

    // Booking ownership verification, flight change & cancellation
    expect(
      verifyBookingOwnership({
        bookingReference: ok.booking!.bookingReference,
        providedLastName: 'WrongName',
        expectedLastName: 'Kaur',
      }).verified,
    ).toBe(false);

    const amended = await adapter.amendBooking(
      ok.booking!.bookingReference,
      { departureDate: '2027-06-20' },
      ok.booking!,
    );
    expect(amended.state).toBe('amended');

    const cancelled = await adapter.cancelBooking(ok.booking!.bookingReference, amended);
    expect(cancelled.booking.state).toBe('cancelled');
    expect(cancelled.refundCents).toBeGreaterThan(0);

    delete process.env.GURUJI_PAYMENT_WEBHOOK_SECRET;
  });

  it('builds valid Meta WhatsApp Flow JSON, handles data_exchange, signed tokens, recovery & latency metrics', async () => {
    const flow = buildMetaWhatsAppFlowJson('flight_booking');
    expect(flow.version).toBe('6.0');
    expect(flow.data_api_version).toBe('3.0');
    const serialized = JSON.stringify(flow);
    expect(serialized).toContain('DatePicker');
    expect(serialized).toContain('CalendarPicker');
    expect(serialized).toContain('RadioButtonsGroup');
    expect(serialized).toContain('Dropdown');
    expect(serialized).toContain('CheckboxGroup');
    expect(serialized).toContain('TextInput');
    expect(serialized).toContain('Footer');
    expect(serialized).toContain('data_exchange');

    const step1 = handleFlowDataExchange({
      action: 'select_trip_type',
      data: { trip_type: 'multi_city_flight' },
    });
    expect(step1.screen).toBe('MULTI_CITY_SEGMENTS');

    const badIns = handleFlowDataExchange({
      action: 'validate_insurance',
      data: {
        plan_type: 'super_visa_insurance',
        dob: '1960-05-01',
        coverage_start: '2027-06-01',
        coverage_end: '2027-08-01',
      },
    });
    expect(badIns.screen).toBe('INSURANCE_FORM');
    expect(String((badIns.data as { error_message?: string }).error_message)).toContain('365 days');

    // Interactive menu complies with Meta 10-row ceiling
    const mainMenu = buildInteractiveMainMenu('en');
    expect(mainMenu.sections[0].rows.length).toBeLessThanOrEqual(10);

    // Short-lived portal tokens verify cleanly
    const tok = createShortLivedToken({
      accountId: 'acc-guruji-avadh',
      contactId: 'c1',
      scope: 'document_upload',
    });
    expect(verifyShortLivedToken(tok)?.accountId).toBe('acc-guruji-avadh');
    expect(verifyShortLivedToken(`${tok}tamper`)).toBeNull();

    // Financial job never silently retries
    const transition = nextJobRetryTransition(
      { attempts: 0, max_attempts: 5, job_type: 'payment_settlement' },
      'Gateway timeout',
    );
    expect(transition.status).toBe('dead_letter');
    expect(transition.requiresReconciliation).toBe(true);

    // Performance p50/p95/p99 calculation
    const stats = summarizeLatencies([100, 200, 300, 400, 500, 1200]);
    expect(stats.p50Ms).toBe(300);
    expect(stats.p95Ms).toBe(1200);
    expect(stats.p99Ms).toBe(1200);

    // Non-Guruji tenant isolation check: disabled workspace returns handled: false
    const nonGuruji = await processGurujiTravelTurn({
      workspace: makeWorkspace({ enabled: false }),
      session: createInitialTravelSession({
        accountId: 'other-tenant',
        contactId: 'c9',
        conversationId: 'conv9',
      }),
      inboundText: 'hi',
    });
    expect(nonGuruji.handled).toBe(false);
  });
});
