import crypto from 'node:crypto';
import type { TravelLanguage } from './types';

function getSigningSecret(): string {
  return (
    process.env.GURUJI_TRAVEL_SIGNING_SECRET?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.META_APP_SECRET?.trim() ||
    'guruji-travel-dev-signing-secret-change-in-prod'
  );
}

export interface SignedPortalPayload {
  accountId: string;
  contactId: string;
  scope: 'document_upload' | 'checkout' | 'booking_manage';
  ref?: string;
  exp: number; // unix seconds
}

/**
 * Create a short-lived HMAC-SHA256 signed token for sensitive customer
 * actions (passport uploads, CAD checkout, identity-verified booking portal).
 */
export function createShortLivedToken(
  payload: Omit<SignedPortalPayload, 'exp'>,
  ttlSeconds = 900,
): string {
  const full: SignedPortalPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + Math.max(60, Math.min(ttlSeconds, 3600)),
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyShortLivedToken(token: string): SignedPortalPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedPortalPayload;
    if (!decoded.accountId || !decoded.contactId || !decoded.exp) return null;
    if (Math.floor(Date.now() / 1000) > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Detect payment card PANs or CVVs typed directly into WhatsApp chat so we never
 * store raw card details and immediately guide the customer to hosted checkout.
 */
export function containsSensitiveCardDetails(text: string): boolean {
  const digitsOnlyRuns = text.match(/(?:\d[ -]*?){13,19}/g) ?? [];
  for (const run of digitsOnlyRuns) {
    const clean = run.replace(/\D/g, '');
    if (clean.length >= 13 && clean.length <= 19 && luhnCheck(clean)) {
      return true;
    }
  }
  return false;
}

function luhnCheck(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function redactCardNumbersForLog(text: string): string {
  return text.replace(/(?:\d[ -]*?){13,19}/g, (match) => {
    const clean = match.replace(/\D/g, '');
    if (clean.length >= 13 && clean.length <= 19 && luhnCheck(clean)) {
      return `[REDACTED-CARD-${clean.slice(-4)}]`;
    }
    return match;
  });
}

/**
 * Enforce customer verification before disclosing or changing an existing booking.
 */
export function verifyBookingOwnership(args: {
  bookingReference: string;
  providedLastName?: string;
  expectedLastName?: string | null;
  providedDob?: string;
  expectedDob?: string | null;
}): { verified: boolean; reason?: string } {
  if (!args.bookingReference.trim()) {
    return { verified: false, reason: 'Missing booking reference.' };
  }
  if (!args.providedLastName && !args.providedDob) {
    return { verified: false, reason: 'Last name or date of birth verification is required.' };
  }
  if (args.expectedLastName && args.providedLastName) {
    if (args.expectedLastName.trim().toLowerCase() === args.providedLastName.trim().toLowerCase()) {
      return { verified: true };
    }
    return { verified: false, reason: 'Passenger last name does not match this booking.' };
  }
  if (args.expectedDob && args.providedDob) {
    if (args.expectedDob.trim() === args.providedDob.trim()) {
      return { verified: true };
    }
    return { verified: false, reason: 'Date of birth does not match this booking.' };
  }
  return { verified: false, reason: 'Unable to verify passenger identity for this booking.' };
}

/**
 * Guardrail preventing unauthorized immigration or regulated insurance advice claims.
 */
export function buildComplianceResponseIfRestrictedQuestion(
  text: string,
  language: TravelLanguage,
): string | null {
  const lower = text.toLowerCase();
  const asksLegalImmigration =
    /\b(guarantee visa|visa approval guarantee|represent me at ircc|rcic|immigration lawyer|legal advice|appeal visa refusal)\b/i.test(lower);
  const asksLicensedInsuranceAdvice =
    /\b(licensed insurance advisor|recommend coverage legally|diagnose pre-existing)\b/i.test(lower);

  if (!asksLegalImmigration && !asksLicensedInsuranceAdvice) return null;

  if (language === 'hi') {
    return 'महत्वपूर्ण सूचना: गुरुजी ट्रैवल लाइसेंस प्राप्त इमिग्रेशन वकील या बीमा सलाहकार की कानूनी सलाह नहीं देता। हम केवल सामान्य ट्रैवल बुकिंग व दस्तावेज़ चेकलिस्ट सहायता देते हैं — आधिकारिक नियम हमेशा IRCC / संबंधित दूतावास या लाइसेंस प्राप्त सलाहकार से जांचें।';
  }
  if (language === 'pa' || language === 'roman_pa') {
    return 'Zaroori Suchna: Guruji Travel regulated legal, immigration, ya licensed insurance advice nahi dinda. Assi sirf travel booking te general checklist madad dinde haan — official faisla IRCC / embassy ya licensed advisor kol hunda hai.';
  }
  return 'Compliance Notice: Guruji Travel does not provide regulated immigration, legal, or licensed insurance advice and cannot guarantee visa outcomes. We assist only with general document checklists, bookings, and official self-service links.';
}
