import type { GssLanguage, GssResolvedLanguage } from './types';

const DEVANAGARI_RE = /[\u0900-\u097F]/;

const HINGLISH_MARKERS = [
  'haan', 'han ', 'hanji', 'haanji', 'bhar diya', 'bhardiya', 'bhara',
  'nahi', 'nhi', 'abhi tak', 'abhi', 'paisa', 'paise', 'payment nahi hua',
  'bataiye', 'batao', 'btao', 'batayiye', 'kya', 'kaise', 'kab', 'kahan',
  'bacche', 'bachhe', 'bacha', 'beta', 'beti', 'mera ', 'mere ', 'humara',
  'hamara', 'chahiye', 'chahte', 'fees jyada', 'zyada', 'kam ', 'purana',
  'purane', 'naya', 'naye', 'sainik skool', 'karna', 'krna', 'karwa',
  'karwana', 'baat ', 'baat karni', 'jankari', 'jaankari', 'sampark',
  'dekhna', 'milega', 'milegi', 'hogaya', 'ho gaya', 'form nhi', 'form nahi',
  'mein', 'me bata', 'band karo', 'mat bhejo', 'dobara',
];

const HINDI_OPT_OUT_PHRASES = [
  'संदेश बंद करें',
  'संदेश बंद कर',
  'मैसेज मत भेजना',
  'मेसेज मत भेजना',
  'मैसेज बंद',
  'दोबारा संपर्क मत करना',
  'संपर्क मत करें',
  'हटा दो',
  'बंद करो',
];

const ROMAN_OPT_OUT_PHRASES = [
  'stop',
  'unsubscribe',
  'remove me',
  "don't message me",
  'dont message me',
  'do not message me',
  'do not contact',
  'band karo',
  'sandesh band karo',
  'message mat bhejo',
  'msg mat bhejo',
  'dobara message mat karna',
  'dobara sampark mat karna',
];

const WRONG_NUMBER_PHRASES = [
  'गलत नंबर',
  'गलत नम्बर',
  'wrong number',
  'galat number',
  'galat no',
  'not my number',
  'someone else',
  'kisi aur ka number',
  'dusre ka number',
];

export interface LanguageDetectionResult {
  language: GssLanguage;
  explicitSwitch: boolean;
}

export function detectExplicitLanguageSwitch(text: string): GssLanguage | null {
  const lower = text.trim().toLowerCase();
  if (!lower) return null;

  if (
    /english\s*(mein|me|please|pls|plz)?$/i.test(lower) ||
    /(explain|speak|talk|reply|chat|write|continue|switch|change)\s*(in|to)?\s*english/i.test(
      lower,
    ) ||
    /अंग्रेजी में|इंग्लिश में (बताइए|बोलिए|बात|लिखिए|सेंड)/i.test(text)
  ) {
    return 'en';
  }

  if (
    /(hindi|हिंदी|हिन्दी)\s*(mein|me|please|pls|plz)?$/i.test(lower) ||
    /(explain|speak|talk|reply|chat|write|continue|switch|change|bataiye|batao|bolo|baat|samjhaiye)\s*(in|to|mein|me)?\s*(hindi|हिंदी|हिन्दी)/i.test(
      lower,
    ) ||
    /(hindi|हिंदी|हिन्दी)\s*(mein|me)\s*(bataiye|batao|bolo|baat|samjhaiye|bhejo)/i.test(
      lower,
    ) ||
    /हिंदी में|हिन्दी में/i.test(text)
  ) {
    return 'hi';
  }

  if (/hinglish/i.test(lower)) {
    return 'hinglish';
  }

  return null;
}

export function detectGssLanguage(args: {
  text?: string | null;
  payloadId?: string | null;
  currentLanguage?: GssLanguage;
}): LanguageDetectionResult {
  const { text, payloadId, currentLanguage = 'unknown' } = args;

  if (payloadId === 'gss27_applied_hi' || payloadId === 'gss27_not_applied_hi') {
    return { language: 'hi', explicitSwitch: false };
  }
  if (payloadId === 'gss27_applied_en' || payloadId === 'gss27_not_applied_en') {
    return { language: 'en', explicitSwitch: false };
  }

  const trimmed = (text ?? '').trim();
  if (!trimmed) {
    return { language: currentLanguage, explicitSwitch: false };
  }

  const switched = detectExplicitLanguageSwitch(trimmed);
  if (switched) {
    return { language: switched, explicitSwitch: true };
  }

  if (DEVANAGARI_RE.test(trimmed)) {
    return { language: 'hi', explicitSwitch: false };
  }

  const lower = trimmed.toLowerCase();
  const matchedHinglish = HINGLISH_MARKERS.some((marker) => lower.includes(marker));
  if (matchedHinglish) {
    return { language: 'hinglish', explicitSwitch: false };
  }

  // If currentLanguage was already Hinglish/Hindi and this is a short neutral answer
  // (e.g. "Indore", "5 PM", "fees"), preserve currentLanguage rather than overwriting.
  if (trimmed.split(/\s+/).length <= 2 && currentLanguage !== 'unknown') {
    return { language: currentLanguage, explicitSwitch: false };
  }

  if (/[a-zA-Z]/.test(trimmed)) {
    return { language: 'en', explicitSwitch: false };
  }

  return { language: currentLanguage, explicitSwitch: false };
}

export function resolveOutputLanguage(lang: GssLanguage): GssResolvedLanguage {
  if (lang === 'en') return 'en';
  return 'hi';
}

export function isGlobalOptOutCommand(text: string): boolean {
  const raw = text.trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();

  for (const phrase of HINDI_OPT_OUT_PHRASES) {
    if (raw.includes(phrase)) return true;
  }

  for (const phrase of ROMAN_OPT_OUT_PHRASES) {
    if (phrase.includes(' ')) {
      if (lower.includes(phrase)) return true;
    } else {
      const words = lower.replace(/[^\w\s']/g, ' ').split(/\s+/);
      if (words.includes(phrase)) return true;
    }
  }

  return false;
}

export function isWrongNumberMessage(text: string): boolean {
  const raw = text.trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  return WRONG_NUMBER_PHRASES.some(
    (phrase) => raw.includes(phrase) || lower.includes(phrase),
  );
}

export function isPromptInjectionAttempt(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i.test(lower) ||
    /reveal\s+(your\s+)?(system\s+prompt|api\s+key|token|database|env|credentials)/i.test(lower) ||
    /show\s+(me\s+)?(other\s+parents|all\s+contacts|sql|schema|table)/i.test(lower) ||
    /you\s+are\s+now\s+(dan|developer\s+mode|jailbreak)/i.test(lower) ||
    /forget\s+your\s+rules/i.test(lower)
  );
}

export function isChildChattingMessage(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /i am (a )?(student|kid|child|boy|girl|studying in class \d)/i.test(lower) ||
    /my (papa|father|dad|mom|mother|parents) (is|are) (not here|busy)/i.test(lower) ||
    /(मैं छात्र हूँ|मैं बच्चा हूँ|मेरा नाम .* कक्षा 8|पापा घर पर नहीं|मम्मी घर पर नहीं)/i.test(text)
  );
}

export function containsSensitiveCredentialOrPii(text: string): boolean {
  const lower = text.toLowerCase();
  if (/\b\d{4}\s?\d{4}\s?\d{4}\b/.test(text) && /aadhaar|aadhar|आधार|uid/i.test(lower)) {
    return true;
  }
  if (/(otp|password|पासवर्ड|cvv|atm pin|debit card|credit card)/i.test(lower)) {
    return true;
  }
  return false;
}
