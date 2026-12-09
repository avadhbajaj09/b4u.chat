import type { MultiCitySegment, TravelLanguage } from './types';

export interface DateParseResult {
  status: 'valid' | 'ambiguous' | 'invalid';
  isoDate?: string; // YYYY-MM-DD
  candidates?: [string, string];
  flexibleDays?: number;
  error?: string;
}

export interface DateValidationResult {
  valid: boolean;
  error?: string;
}

const MONTH_MAP: Record<string, number> = {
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

const AIRPORT_TIMEZONES: Record<string, string> = {
  YYZ: 'America/Toronto',
  YTZ: 'America/Toronto',
  YUL: 'America/Toronto',
  YOW: 'America/Toronto',
  YVR: 'America/Vancouver',
  YYC: 'America/Edmonton',
  YEG: 'America/Edmonton',
  YWG: 'America/Winnipeg',
  YHZ: 'America/Halifax',
  DEL: 'Asia/Kolkata',
  BOM: 'Asia/Kolkata',
  ATQ: 'Asia/Kolkata',
  IXC: 'Asia/Kolkata',
  BLR: 'Asia/Kolkata',
  AMD: 'Asia/Kolkata',
  HYD: 'Asia/Kolkata',
  LHR: 'Europe/London',
  JFK: 'America/New_York',
  EWR: 'America/New_York',
  ORD: 'America/Chicago',
  SFO: 'America/Los_Angeles',
  DXB: 'Asia/Dubai',
  CUN: 'America/Cancun',
  PUJ: 'America/Santo_Domingo',
};

export function resolveLocationTimezone(locationOrCode?: string, fallback = 'America/Toronto'): string {
  if (!locationOrCode) return fallback;
  const upper = locationOrCode.trim().toUpperCase();
  if (AIRPORT_TIMEZONES[upper]) return AIRPORT_TIMEZONES[upper];
  for (const [code, tz] of Object.entries(AIRPORT_TIMEZONES)) {
    if (upper.includes(code)) return tz;
  }
  if (/toronto|canada|brampton|mississauga|ontario|montreal|ottawa/i.test(locationOrCode)) {
    return 'America/Toronto';
  }
  if (/vancouver|surrey|victoria|british columbia/i.test(locationOrCode)) {
    return 'America/Vancouver';
  }
  if (/delhi|amritsar|chandigarh|mumbai|india|punjab|jalandhar|ludhiana/i.test(locationOrCode)) {
    return 'Asia/Kolkata';
  }
  if (/cancun|mexico/i.test(locationOrCode)) {
    return 'America/Cancun';
  }
  return fallback;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 0;
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDay = daysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseIsoDateParts(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return { year, month, day };
}

export function getTodayIsoInTimezone(timeZone: string, now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now); // YYYY-MM-DD
}

export function addDaysToIso(iso: string, deltaDays: number): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return utc.toISOString().slice(0, 10);
}

export function diffDaysIso(startIso: string, endIso: string): number {
  const s = parseIsoDateParts(startIso);
  const e = parseIsoDateParts(endIso);
  if (!s || !e) return NaN;
  const sMs = Date.UTC(s.year, s.month - 1, s.day);
  const eMs = Date.UTC(e.year, e.month - 1, e.day);
  return Math.round((eMs - sMs) / 86_400_000);
}

export function formatHumanDate(iso: string, language: TravelLanguage = 'en'): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return iso;
  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  const locale = language === 'hi' ? 'hi-IN' : language === 'pa' ? 'pa-IN' : 'en-CA';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utcDate);
}

/**
 * Parse natural-language, numeric, or ISO dates in English, Hindi, Punjabi,
 * Hinglish, and Roman Punjabi, flagging ambiguous DD/MM vs MM/DD dates for confirmation.
 */
export function parseNaturalTravelDate(
  rawInput: string,
  options?: { timeZone?: string; now?: Date; allowPast?: boolean },
): DateParseResult {
  const tz = options?.timeZone ?? 'America/Toronto';
  const now = options?.now ?? new Date();
  const todayIso = getTodayIsoInTimezone(tz, now);
  const todayParts = parseIsoDateParts(todayIso)!;

  let cleaned = rawInput.trim().toLowerCase();
  if (!cleaned) {
    return { status: 'invalid', error: 'Empty date input.' };
  }

  // Extract optional flexibility ("+-3 days", "flexible 3 days")
  let flexibleDays: number | undefined;
  const flexMatch = /(?:\+\/?-|flexible(?:\s+by)?)\s*(\d+)\s*days?/i.exec(cleaned);
  if (flexMatch) {
    flexibleDays = Number(flexMatch[1]);
    cleaned = cleaned.replace(flexMatch[0], '').trim();
  }

  // 1) Strict ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cleaned);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return { status: 'invalid', error: `Invalid calendar date "${rawInput}".` };
    }
    return { status: 'valid', isoDate: toIsoDate(year, month, day), flexibleDays };
  }

  // 2) Natural keywords across English / Hindi / Punjabi / Hinglish / Roman Punjabi
  if (/\b(today|aaj|ajj|आज|ਅੱਜ)\b/u.test(cleaned)) {
    return { status: 'valid', isoDate: todayIso, flexibleDays };
  }
  if (/\b(tomorrow|tmrw|kal|bhalke|कल|ਕੱਲ੍ਹ|ਭਲਕੇ)\b/u.test(cleaned)) {
    return { status: 'valid', isoDate: addDaysToIso(todayIso, 1), flexibleDays };
  }
  if (/\b(day after tomorrow|parso|parson|परसों|ਪਰਸੋਂ)\b/u.test(cleaned)) {
    return { status: 'valid', isoDate: addDaysToIso(todayIso, 2), flexibleDays };
  }
  if (/\b(next week|agle hafte|agla hafta|अगले हफ्ते|ਅਗਲੇ ਹਫ਼ਤੇ)\b/u.test(cleaned)) {
    return { status: 'valid', isoDate: addDaysToIso(todayIso, 7), flexibleDays };
  }
  if (/\b(next month|agle mahine|अगले महीने|ਅਗਲੇ ਮਹੀਨੇ)\b/u.test(cleaned)) {
    return { status: 'valid', isoDate: addDaysToIso(todayIso, 30), flexibleDays };
  }

  // Weekday ("next friday", "agle shukarvar", "aane wale somwar")
  const weekdayMap: Array<[RegExp, number]> = [
    [/\b(sunday|sun|itwar|etwar|रविवार|ਐਤਵਾਰ)\b/u, 0],
    [/\b(monday|mon|somwar|somvaar|सोमवार|ਸੋਮਵਾਰ)\b/u, 1],
    [/\b(tuesday|tue|tues|mangalwar|mangal|मंगलवार|ਮੰਗਲਵਾਰ)\b/u, 2],
    [/\b(wednesday|wed|budhwar|budh|बुधवार|ਬੁੱਧਵਾਰ)\b/u, 3],
    [/\b(thursday|thu|thurs|veerwar|guruwar|बृहस्पतिवार|वीरवार|ਵੀਰਵਾਰ)\b/u, 4],
    [/\b(friday|fri|shukarwar|shukrawar|शुक्रवार|ਸ਼ੁੱਕਰਵਾਰ)\b/u, 5],
    [/\b(saturday|sat|shaniwar|shanivar|शनिवार|ਸ਼ਨੀਵਾਰ)\b/u, 6],
  ];
  for (const [pattern, targetDow] of weekdayMap) {
    if (pattern.test(cleaned)) {
      const utcNow = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day));
      const currentDow = utcNow.getUTCDay();
      let delta = (targetDow - currentDow + 7) % 7;
      if (delta === 0 || /\b(next|agla|agle)\b/.test(cleaned)) {
        delta = delta === 0 ? 7 : delta;
      }
      return { status: 'valid', isoDate: addDaysToIso(todayIso, delta), flexibleDays };
    }
  }

  // 3) Named month formats: "15 mar 2027", "march 15, 2027", "15 march"
  const monthNamesPattern = Object.keys(MONTH_MAP).join('|');
  const dmyText = new RegExp(`^(\\d{1,2})\\s+(${monthNamesPattern})(?:[,\\s]+(\\d{4}))?$`, 'i').exec(cleaned);
  const mdyText = new RegExp(`^(${monthNamesPattern})\\s+(\\d{1,2})(?:[,\\s]+(\\d{4}))?$`, 'i').exec(cleaned);

  if (dmyText || mdyText) {
    const day = Number(dmyText ? dmyText[1] : mdyText![2]);
    const monthStr = (dmyText ? dmyText[2] : mdyText![1]).toLowerCase();
    const month = MONTH_MAP[monthStr];
    const explicitYear = dmyText ? dmyText[3] : mdyText![3];
    let year = explicitYear ? Number(explicitYear) : todayParts.year;

    if (!explicitYear) {
      if (!isValidCalendarDate(year, month, day)) {
        return { status: 'invalid', error: `Invalid date "${rawInput}".` };
      }
      const candidate = toIsoDate(year, month, day);
      if (!options?.allowPast && candidate < todayIso) {
        year += 1;
      }
    }

    if (!isValidCalendarDate(year, month, day)) {
      return { status: 'invalid', error: `Invalid date "${rawInput}".` };
    }
    return { status: 'valid', isoDate: toIsoDate(year, month, day), flexibleDays };
  }

  // 4) Slash / dash numeric: DD/MM/YYYY or MM/DD/YYYY
  const numericMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/.exec(cleaned);
  if (numericMatch) {
    const a = Number(numericMatch[1]);
    const b = Number(numericMatch[2]);
    const rawYear = Number(numericMatch[3]);
    const year = numericMatch[3].length === 2 ? 2000 + rawYear : rawYear;

    const dmyValid = isValidCalendarDate(year, b, a);
    const mdyValid = isValidCalendarDate(year, a, b);

    if (!dmyValid && !mdyValid) {
      return { status: 'invalid', error: `Invalid date "${rawInput}".` };
    }
    if (dmyValid && mdyValid && a !== b) {
      return {
        status: 'ambiguous',
        candidates: [toIsoDate(year, b, a), toIsoDate(year, a, b)],
        flexibleDays,
        error: `Date "${rawInput}" is ambiguous between DD/MM and MM/DD.`,
      };
    }
    const isoDate = dmyValid ? toIsoDate(year, b, a) : toIsoDate(year, a, b);
    return { status: 'valid', isoDate, flexibleDays };
  }

  return { status: 'invalid', error: `Could not understand date "${rawInput}".` };
}

export function validateTravelSchedule(params: {
  departureDate?: string;
  returnDate?: string;
  checkInDate?: string;
  checkOutDate?: string;
  pickupDate?: string;
  dropOffDate?: string;
  dateOfBirth?: string;
  passportExpiryDate?: string;
  coverageStartDate?: string;
  coverageEndDate?: string;
  requireOneYearCoverage?: boolean;
  multiCitySegments?: MultiCitySegment[];
  timeZone?: string;
  now?: Date;
}): DateValidationResult {
  const tz = params.timeZone ?? 'America/Toronto';
  const todayIso = getTodayIsoInTimezone(tz, params.now ?? new Date());

  const ensureIso = (value: string | undefined, label: string): string | null => {
    if (!value) return null;
    if (!parseIsoDateParts(value)) {
      throw new Error(`${label} must be a valid calendar date in YYYY-MM-DD format.`);
    }
    return value;
  };

  try {
    const dep = ensureIso(params.departureDate, 'Departure date');
    const ret = ensureIso(params.returnDate, 'Return date');
    const checkIn = ensureIso(params.checkInDate, 'Check-in date');
    const checkOut = ensureIso(params.checkOutDate, 'Check-out date');
    const pickup = ensureIso(params.pickupDate, 'Pickup date');
    const dropOff = ensureIso(params.dropOffDate, 'Drop-off date');
    const dob = ensureIso(params.dateOfBirth, 'Date of birth');
    const passportExp = ensureIso(params.passportExpiryDate, 'Passport expiry date');
    const covStart = ensureIso(params.coverageStartDate, 'Policy start date');
    const covEnd = ensureIso(params.coverageEndDate, 'Policy end date');

    if (dep && dep < todayIso) {
      return { valid: false, error: `Departure date ${dep} cannot be in the past (${todayIso} in ${tz}).` };
    }
    if (dep && ret && ret < dep) {
      return { valid: false, error: `Return date ${ret} cannot be earlier than departure date ${dep}.` };
    }
    if (checkIn && checkIn < todayIso) {
      return { valid: false, error: `Check-in date ${checkIn} cannot be in the past.` };
    }
    if (checkIn && checkOut && checkOut <= checkIn) {
      return { valid: false, error: `Check-out date ${checkOut} must be after check-in date ${checkIn}.` };
    }
    if (pickup && pickup < todayIso) {
      return { valid: false, error: `Pickup date ${pickup} cannot be in the past.` };
    }
    if (pickup && dropOff && dropOff < pickup) {
      return { valid: false, error: `Drop-off date ${dropOff} cannot be earlier than pickup date ${pickup}.` };
    }
    if (dob && dob >= todayIso) {
      return { valid: false, error: 'Date of birth must be in the past.' };
    }
    if (passportExp) {
      const referenceDate = ret ?? dep ?? todayIso;
      const minExpiry = addDaysToIso(referenceDate, 180);
      if (passportExp < minExpiry) {
        return {
          valid: false,
          error: `Passport expiry ${passportExp} is less than 6 months beyond travel date ${referenceDate}.`,
        };
      }
    }
    if (covStart && covStart < todayIso) {
      return { valid: false, error: `Policy coverage start ${covStart} cannot be in the past.` };
    }
    if (covStart && covEnd) {
      if (covEnd <= covStart) {
        return { valid: false, error: `Policy coverage end ${covEnd} must be after start date ${covStart}.` };
      }
      if (params.requireOneYearCoverage && diffDaysIso(covStart, covEnd) < 365) {
        return {
          valid: false,
          error: 'Super Visa insurance requires at least 365 days of continuous coverage.',
        };
      }
    }
    if (params.multiCitySegments && params.multiCitySegments.length > 0) {
      let prevDate = todayIso;
      for (let i = 0; i < params.multiCitySegments.length; i += 1) {
        const seg = params.multiCitySegments[i];
        if (!parseIsoDateParts(seg.departureDate)) {
          return { valid: false, error: `Segment ${i + 1} has an invalid date ${seg.departureDate}.` };
        }
        if (seg.departureDate < prevDate) {
          return {
            valid: false,
            error: `Segment ${i + 1} date (${seg.departureDate}) cannot be before ${prevDate}.`,
          };
        }
        prevDate = seg.departureDate;
      }
    }

    return { valid: true };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Invalid travel date.' };
  }
}
