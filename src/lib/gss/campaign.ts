export interface RawHistoricalContactInput {
  phone: string;
  name?: string | null;
  city?: string | null;
  verifiedWhatsappPermission?: boolean;
  optInSource?: string | null;
  optedOut?: boolean;
}

export interface NormalizedCampaignContact {
  phoneE164: string;
  name: string | null;
  city: string | null;
  optInSource: string | null;
}

export interface CampaignPrelaunchReport {
  totalContacts: number;
  duplicateContacts: number;
  invalidNumbers: number;
  eligibleContacts: number;
  missingPermission: number;
  optedOutContacts: number;
  estimatedMessages: number;
  availableDailyCapacity: number;
  estimatedCostInr: number;
  eligibleList: NormalizedCampaignContact[];
  excludedSamples: Array<{
    phone: string;
    reason: 'invalid' | 'duplicate' | 'opted_out' | 'missing_permission';
  }>;
}

/**
 * Normalize Indian mobile numbers to E.164 (+91XXXXXXXXXX).
 * Returns null if not a valid 10-digit Indian mobile or E.164 phone.
 */
export function normalizeIndianPhoneE164(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');

  // Strip leading 0 from 11-digit domestic numbers (09993197533)
  let tenDigits: string | null = null;
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    tenDigits = digits;
  } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]\d{9}$/.test(digits.slice(1))) {
    tenDigits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    tenDigits = digits.slice(2);
  } else if (digits.length === 14 && digits.startsWith('0091') && /^[6-9]\d{9}$/.test(digits.slice(4))) {
    tenDigits = digits.slice(4);
  }

  if (tenDigits) {
    return `+91${tenDigits}`;
  }

  // Fallback for valid non-Indian E.164 numbers explicitly starting with +
  if (trimmed.startsWith('+') && /^\+[1-9]\d{7,14}$/.test(`+${digits}`)) {
    return `+${digits}`;
  }

  return null;
}

/**
 * Prepare batch audience + pre-launch compliance report.
 * NEVER treats historical Class 6 exam appearance or template delivery as permission.
 */
export function buildCampaignPrelaunchReport(args: {
  contacts: RawHistoricalContactInput[];
  suppressedPhonesE164: Set<string>;
  existingOptOutPhonesE164?: Set<string>;
  dailyMessagingLimit?: number;
  estimatedMarketingRateInr?: number;
}): CampaignPrelaunchReport {
  const {
    contacts,
    suppressedPhonesE164,
    existingOptOutPhonesE164 = new Set<string>(),
    dailyMessagingLimit = 1000,
    estimatedMarketingRateInr = 0.88,
  } = args;

  const seen = new Set<string>();
  const eligibleList: NormalizedCampaignContact[] = [];
  const excludedSamples: CampaignPrelaunchReport['excludedSamples'] = [];

  let duplicateContacts = 0;
  let invalidNumbers = 0;
  let missingPermission = 0;
  let optedOutContacts = 0;

  for (const row of contacts) {
    const e164 = normalizeIndianPhoneE164(row.phone);
    if (!e164) {
      invalidNumbers++;
      if (excludedSamples.length < 50) {
        excludedSamples.push({ phone: '[invalid]', reason: 'invalid' });
      }
      continue;
    }

    if (seen.has(e164)) {
      duplicateContacts++;
      if (excludedSamples.length < 50) {
        excludedSamples.push({
          phone: `${e164.slice(0, 5)}****${e164.slice(-2)}`,
          reason: 'duplicate',
        });
      }
      continue;
    }
    seen.add(e164);

    if (
      row.optedOut ||
      suppressedPhonesE164.has(e164) ||
      existingOptOutPhonesE164.has(e164)
    ) {
      optedOutContacts++;
      if (excludedSamples.length < 50) {
        excludedSamples.push({
          phone: `${e164.slice(0, 5)}****${e164.slice(-2)}`,
          reason: 'opted_out',
        });
      }
      continue;
    }

    if (row.verifiedWhatsappPermission !== true) {
      missingPermission++;
      if (excludedSamples.length < 50) {
        excludedSamples.push({
          phone: `${e164.slice(0, 5)}****${e164.slice(-2)}`,
          reason: 'missing_permission',
        });
      }
      continue;
    }

    eligibleList.push({
      phoneE164: e164,
      name: row.name?.trim() || null,
      city: row.city?.trim() || null,
      optInSource: row.optInSource?.trim() || 'verified_parent_consent',
    });
  }

  return {
    totalContacts: contacts.length,
    duplicateContacts,
    invalidNumbers,
    eligibleContacts: eligibleList.length,
    missingPermission,
    optedOutContacts,
    estimatedMessages: eligibleList.length,
    availableDailyCapacity: dailyMessagingLimit,
    estimatedCostInr: Number((eligibleList.length * estimatedMarketingRateInr).toFixed(2)),
    eligibleList,
    excludedSamples,
  };
}

/**
 * Checks whether the 24-hour WhatsApp Customer Service Window is still open
 * based on the customer's last inbound message timestamp.
 */
export function isWithin24HourWindow(
  lastCustomerInboundIso: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastCustomerInboundIso) return false;
  const lastMs = Date.parse(lastCustomerInboundIso);
  if (!Number.isFinite(lastMs)) return false;
  const diffHours = (now.getTime() - lastMs) / (1000 * 60 * 60);
  return diffHours >= 0 && diffHours < 24;
}

export function assertBulkCampaignCanStart(args: {
  campaignStatus: string;
  adminApprovedBy: string | null;
  adminApprovedAt: string | null;
  eligibleCount: number;
}): void {
  if (!args.adminApprovedBy || !args.adminApprovedAt) {
    throw new Error(
      'Bulk campaign launch blocked: explicit administrator approval is required before sending.',
    );
  }
  if (args.campaignStatus === 'paused' || args.campaignStatus === 'cancelled') {
    throw new Error(`Campaign is currently ${args.campaignStatus}.`);
  }
  if (args.eligibleCount <= 0) {
    throw new Error('No eligible verified recipients in queue.');
  }
}

export function computeCampaignBatches<T>(
  items: T[],
  batchSize = 100,
): T[][] {
  const safeSize = Math.max(1, batchSize);
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    batches.push(items.slice(i, i + safeSize));
  }
  return batches;
}
