import type { GssExamConfig, GssRegistrationStatus, GssResolvedLanguage } from './types';

export interface DeadlineEvaluation {
  status: GssRegistrationStatus;
  verifiedDeadline: string;
  lateFee: number;
  lateFeeApplicable: boolean;
  todayIst: string;
  inCorrectionWindow: boolean;
  officialSourceUrl: string;
}

export function getIstDateIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function getIstTimeHhMm(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hh}:${mm}`;
}

export function formatReadableDate(dateIso: string, lang: GssResolvedLanguage): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utc);
}

export function addDaysIst(baseDateIso: string, days: number): string {
  const [y, m, d] = baseDateIso.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return utc.toISOString().slice(0, 10);
}

export function isValidCalendarDate(dateIso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Evaluate dynamic NTA AISSEE registration status in Asia/Kolkata.
 * Never claims fresh applications are allowed during the correction window,
 * and never invents an unverified cutoff time on boundary days.
 */
export function evaluateGssDeadline(
  config: GssExamConfig,
  now: Date = new Date(),
  lang: GssResolvedLanguage = 'en',
): DeadlineEvaluation {
  const todayIst = getIstDateIso(now);
  const inCorrectionWindow =
    todayIst >= config.correctionStart && todayIst <= config.correctionEnd;

  const activeDeadline =
    todayIst <= config.regularRegistrationDeadline
      ? config.regularRegistrationDeadline
      : config.lateRegistrationDeadline;

  const base: Omit<DeadlineEvaluation, 'status' | 'lateFeeApplicable'> = {
    verifiedDeadline: formatReadableDate(activeDeadline, lang),
    lateFee: config.lateFee,
    todayIst,
    inCorrectionWindow,
    officialSourceUrl: config.officialSourceUrl,
  };

  if (config.manualStatusOverride) {
    return {
      ...base,
      status: config.manualStatusOverride,
      lateFeeApplicable:
        config.manualStatusOverride === 'late_registration_open',
    };
  }

  if (config.registrationStatus === 'reopened') {
    return { ...base, status: 'reopened', lateFeeApplicable: false };
  }

  if (todayIst < config.regularRegistrationDeadline) {
    return { ...base, status: 'open', lateFeeApplicable: false };
  }

  if (todayIst === config.regularRegistrationDeadline) {
    // Unless cutoff time was verified and passed, regular or late follows NTA schedule
    if (todayIst < config.lateRegistrationDeadline) {
      return { ...base, status: 'open', lateFeeApplicable: false };
    }
    return { ...base, status: 'verification_required', lateFeeApplicable: false };
  }

  if (todayIst < config.lateRegistrationDeadline) {
    return {
      ...base,
      status: 'late_registration_open',
      lateFeeApplicable: true,
    };
  }

  if (todayIst === config.lateRegistrationDeadline) {
    if (!config.verifiedCutoffTime) {
      // Cutoff time unknown around deadline boundary -> verification_required
      return {
        ...base,
        status: 'verification_required',
        lateFeeApplicable: true,
      };
    }
    const nowTime = getIstTimeHhMm(now);
    if (nowTime <= config.verifiedCutoffTime) {
      return {
        ...base,
        status: 'late_registration_open',
        lateFeeApplicable: true,
      };
    }
    return { ...base, status: 'closed', lateFeeApplicable: false };
  }

  // Strictly after lateRegistrationDeadline (even if inside correctionStart..correctionEnd)
  return { ...base, status: 'closed', lateFeeApplicable: false };
}

export interface ParsedCallbackSchedule {
  ok: boolean;
  dateIso?: string;
  timeLabel?: string;
  displayDate?: string;
  errorReason?: 'past' | 'invalid' | 'ambiguous';
}

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function extractTimeExpression(text: string): {
  hour24: number | null;
  minute: number;
  label: string | null;
} {
  const lower = text.toLowerCase();

  // "5 pm", "6:30 PM", "10 am"
  const ampm = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(lower);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = Number(ampm[2] ?? '0');
    const mer = ampm[3].toLowerCase();
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      if (mer === 'pm' && h !== 12) h += 12;
      if (mer === 'am' && h === 12) h = 0;
      return {
        hour24: h,
        minute: m,
        label: `${ampm[1]}:${String(m).padStart(2, '0')} ${mer.toUpperCase()} IST`,
      };
    }
  }

  // Hindi "शाम 5 बजे", "सुबह 10 बजे", "दोपहर 2 बजे"
  const hindiBaje = /(सुबह|दोपहर|शाम|shaam|subah|dopahar)?\s*(\d{1,2})(?::(\d{2}))?\s*(बजे|baje)/i.exec(text);
  if (hindiBaje) {
    const period = (hindiBaje[1] ?? '').toLowerCase();
    let h = Number(hindiBaje[2]);
    const m = Number(hindiBaje[3] ?? '0');
    if (h >= 1 && h <= 23 && m >= 0 && m <= 59) {
      if ((period.includes('शाम') || period.includes('shaam') || period.includes('दोपहर') || period.includes('dopahar')) && h < 12) {
        h += 12;
      }
      const mer = h >= 12 ? 'PM' : 'AM';
      const displayH = h > 12 ? h - 12 : h === 0 ? 12 : h;
      return {
        hour24: h,
        minute: m,
        label: `${displayH}:${String(m).padStart(2, '0')} ${mer} IST`,
      };
    }
  }

  if (/\b(morning|subah)\b|सुबह/i.test(text)) {
    return { hour24: 11, minute: 0, label: 'Morning (10:00 AM – 1:00 PM IST)' };
  }
  if (/\b(afternoon|dopahar)\b|दोपहर/i.test(text)) {
    return { hour24: 15, minute: 0, label: 'Afternoon (2:00 PM – 5:00 PM IST)' };
  }
  if (/\b(evening|shaam|sham)\b|शाम/i.test(text)) {
    return { hour24: 18, minute: 0, label: 'Evening (5:00 PM – 7:00 PM IST)' };
  }

  return { hour24: null, minute: 0, label: null };
}

/**
 * Parse natural-language or explicit schedule date/time in Asia/Kolkata.
 * Rejects past dates, past times today, and invalid calendar dates.
 */
export function parseCallbackDateTimeIst(
  input: string,
  now: Date = new Date(),
  lang: GssResolvedLanguage = 'en',
): ParsedCallbackSchedule {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, errorReason: 'ambiguous' };
  const lower = trimmed.toLowerCase();

  const todayIso = getIstDateIso(now);
  const [nowY, nowM, nowD] = todayIso.split('-').map(Number);
  const nowHm = getIstTimeHhMm(now);
  const [nowH, nowMin] = nowHm.split(':').map(Number);

  let targetIso: string | null = null;

  // Explicit ISO date YYYY-MM-DD
  const isoMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(trimmed);
  if (isoMatch) {
    if (!isValidCalendarDate(isoMatch[1])) {
      return { ok: false, errorReason: 'invalid' };
    }
    targetIso = isoMatch[1];
  }

  // DD Month (e.g. 30 Feb, 15 December 2026)
  if (!targetIso) {
    const dmMatch = /\b(\d{1,2})\s+([a-zA-Z]+)(?:\s+(\d{4}))?\b/.exec(lower);
    if (dmMatch && MONTHS[dmMatch[2]]) {
      const day = Number(dmMatch[1]);
      const month = MONTHS[dmMatch[2]];
      const year = dmMatch[3] ? Number(dmMatch[3]) : nowY;
      const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (!isValidCalendarDate(candidate)) {
        return { ok: false, errorReason: 'invalid' };
      }
      targetIso = candidate;
    }
  }

  // Today / Tomorrow / Parso
  if (!targetIso) {
    if (/\b(today|aaj)\b|आज/i.test(trimmed)) {
      targetIso = todayIso;
    } else if (/\b(tomorrow|kal)\b|कल/i.test(trimmed)) {
      targetIso = addDaysIst(todayIso, 1);
    } else if (/\b(yesterday)\b|बीता कल/i.test(trimmed)) {
      return { ok: false, errorReason: 'past' };
    } else {
      for (let i = 0; i < WEEKDAYS.length; i++) {
        if (lower.includes(WEEKDAYS[i])) {
          const todayWeekday = new Date(
            Date.UTC(nowY, nowM - 1, nowD, 12, 0, 0),
          ).getUTCDay();
          let diff = (i - todayWeekday + 7) % 7;
          if (diff === 0) diff = 7;
          targetIso = addDaysIst(todayIso, diff);
          break;
        }
      }
    }
  }

  // Also check explicit numeric invalid dates like 32/12/2026 or 30/02/2026
  if (!targetIso) {
    const dmy = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/.exec(trimmed);
    if (dmy) {
      const day = Number(dmy[1]);
      const month = Number(dmy[2]);
      const year = dmy[3]
        ? dmy[3].length === 2
          ? 2000 + Number(dmy[3])
          : Number(dmy[3])
        : nowY;
      const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (!isValidCalendarDate(candidate)) {
        return { ok: false, errorReason: 'invalid' };
      }
      targetIso = candidate;
    }
  }

  const timeParsed = extractTimeExpression(trimmed);

  // If user only provided a time without a date ("5 PM"), assume today if future, or reject/ambiguous
  if (!targetIso) {
    return { ok: false, errorReason: 'ambiguous' };
  }

  if (targetIso < todayIso) {
    return { ok: false, errorReason: 'past' };
  }

  if (targetIso === todayIso && timeParsed.hour24 !== null) {
    const requestedMinutes = timeParsed.hour24 * 60 + timeParsed.minute;
    const currentMinutes = nowH * 60 + nowMin;
    if (requestedMinutes <= currentMinutes) {
      return { ok: false, errorReason: 'past' };
    }
  }

  return {
    ok: true,
    dateIso: targetIso,
    timeLabel: timeParsed.label ?? 'Morning (10:00 AM – 1:00 PM IST)',
    displayDate: formatReadableDate(targetIso, lang),
  };
}
