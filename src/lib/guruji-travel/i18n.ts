import type { TravelLanguage, TravelServiceId } from './types';

export const SUPPORTED_TRAVEL_LANGUAGES: readonly TravelLanguage[] = [
  'en',
  'hi',
  'pa',
  'hinglish',
  'roman_pa',
];

export const LANGUAGE_LABELS: Record<TravelLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  pa: 'ਪੰਜਾਬੀ (Punjabi)',
  hinglish: 'Hinglish',
  roman_pa: 'Roman Punjabi',
};

const HINDI_ROMAN_MARKERS = [
  'chahiye', 'mujhe', 'karna', 'karni', 'batao', 'bhejo', 'kitne', 'jaana',
  'jana', 'ghar', 'aaj', 'kal', 'parso', 'kya', 'hai', 'hain',
  'mein', 'mera', 'meri', 'kripya', 'shukriya', 'namaste', 'madad', 'yatra',
  'bataiye', 'book kar', 'nikalna',
];

const PUNJABI_ROMAN_MARKERS = [
  'sat sri akal', 'satsriakal', 'tusi', 'tuhanu', 'chahida', 'chahidi',
  'chahide', 'bhalke', 'kiddan', 'kiven', 'paaji', 'veerji', 'bebe', 'bapu',
  'pind', 'kado', 'karna hai', 'karnai', 'mainu',
  'saanu', 'sanu', 'dasso', 'daso', 'theek hai ji', 'haanji', 'hanji',
  'viah', 'viyah', 'ticketan', 'bima', 'layi',
];

function hasWordToken(lower: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`).test(lower);
}

/**
 * Detect explicit language-change intent from a message in any supported language.
 */
export function detectExplicitLanguageSwitch(text: string): TravelLanguage | null {
  const lower = text.trim().toLowerCase();
  if (!lower) return null;

  const isSwitchCue =
    /\b(change|switch|speak|reply|talk|use|language|bhasha|boli|zubaan|in)\b/.test(lower) ||
    /^(english|hindi|punjabi|hinglish|roman punjabi)$/i.test(lower);

  if (!isSwitchCue) return null;

  if (/\b(roman punjabi|roman_pa|roman-punjabi)\b/.test(lower)) return 'roman_pa';
  if (/\b(hinglish)\b/.test(lower)) return 'hinglish';
  if (/\b(punjabi|ਪੰਜਾਬੀ|gurmukhi)\b/u.test(lower)) return 'pa';
  if (/\b(hindi|हिन्दी|हिंदी)\b/u.test(lower)) return 'hi';
  if (/\b(english|angrezi)\b/.test(lower)) return 'en';
  return null;
}

/**
 * Automatically detect customer language among English, Hindi, Punjabi,
 * Hinglish, and Roman Punjabi.
 */
export function detectTravelLanguage(
  text: string,
  fallback: TravelLanguage = 'en',
): TravelLanguage {
  const trimmed = text.trim();
  if (!trimmed) return fallback;

  const explicit = detectExplicitLanguageSwitch(trimmed);
  if (explicit) return explicit;

  // Gurmukhi script -> Punjabi
  if (/[\u0A00-\u0A7F]/u.test(trimmed)) {
    return 'pa';
  }
  // Devanagari script -> Hindi
  if (/[\u0900-\u097F]/u.test(trimmed)) {
    return 'hi';
  }

  const lower = trimmed.toLowerCase();
  let romanPaScore = 0;
  let hinglishScore = 0;

  for (const token of PUNJABI_ROMAN_MARKERS) {
    if (hasWordToken(lower, token)) romanPaScore += token.includes(' ') ? 2 : 1;
  }
  for (const token of HINDI_ROMAN_MARKERS) {
    if (hasWordToken(lower, token)) hinglishScore += 1;
  }

  if (romanPaScore > 0 && romanPaScore >= hinglishScore) {
    return 'roman_pa';
  }
  if (hinglishScore > 0) {
    return 'hinglish';
  }

  // If pure ASCII English or already known, keep English unless fallback is non-scripted
  if (/[a-zA-Z]/.test(trimmed)) {
    return fallback === 'hi' || fallback === 'pa' ? 'en' : fallback;
  }
  return fallback;
}

type PromptKey =
  | 'welcome'
  | 'choose_service'
  | 'language_switched'
  | 'ask_origin'
  | 'ask_destination'
  | 'ask_departureDate'
  | 'ask_returnDate'
  | 'ask_checkInDate'
  | 'ask_checkOutDate'
  | 'ask_pickupDate'
  | 'ask_dropOffDate'
  | 'ask_dateOfBirth'
  | 'ask_passportExpiryDate'
  | 'ask_coverageStartDate'
  | 'ask_coverageEndDate'
  | 'ask_passengers'
  | 'ask_citizenshipCountry'
  | 'ask_bookingReference'
  | 'ask_lastName'
  | 'ask_baggagePieces'
  | 'ask_seatPreference'
  | 'ask_companyName'
  | 'ask_multiCitySegments'
  | 'ask_payment_auth'
  | 'cancelled'
  | 'opted_out'
  | 'visa_disclaimer';

const MESSAGES: Record<PromptKey, Record<TravelLanguage, string>> = {
  welcome: {
    en: 'Welcome to Guruji Travel (Canada)! How can I help you today? You can type, send a voice note, or tap an option below.',
    hi: 'गुरुजी ट्रैवल (कनाडा) में आपका स्वागत है! आज मैं आपकी क्या मदद कर सकता हूँ? आप लिखकर, वॉइस नोट भेजकर या नीचे दिए गए विकल्प चुनकर बात कर सकते हैं।',
    pa: 'ਗੁਰੂਜੀ ਟ੍ਰੈਵਲ (ਕੈਨੇਡਾ) ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ! ਅੱਜ ਮੈਂ ਤੁਹਾਡੀ ਕੀ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ? ਤੁਸੀਂ ਲਿਖ ਕੇ, ਵੌਇਸ ਨੋਟ ਭੇਜ ਕੇ ਜਾਂ ਹੇਠਾਂ ਦਿੱਤੇ ਵਿਕਲਪ ਚੁਣ ਕੇ ਦੱਸ ਸਕਦੇ ਹੋ।',
    hinglish: 'Guruji Travel (Canada) mein aapka swagat hai! Aaj main aapki kya madad kar sakta hoon? Aap type karke, voice note bhejkar, ya neeche menu select karke bata sakte hain.',
    roman_pa: 'Sat Sri Akal ji! Guruji Travel (Canada) vich tuhada swagat hai. Tusi ajj ki book ya check karna chahunde ho? Voice note bhej sakde ho ya type kar sakde ho.',
  },
  choose_service: {
    en: 'Please pick a service from our menu or tell me in your own words what you need.',
    hi: 'कृपया नीचे मेनू से सेवा चुनें या अपने शब्दों में बताएं कि आपको क्या चाहिए।',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਹੇਠਾਂ ਮੀਨੂ ਵਿੱਚੋਂ ਸੇਵਾ ਚੁਣੋ ਜਾਂ ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਦੱਸੋ।',
    hinglish: 'Kripya neeche menu se service select karein ya apne words mein batayein aapko kya book karna hai.',
    roman_pa: 'Kirpa karke hethan menu vichon service chuno ya sanu apne lafzan vich dasso.',
  },
  language_switched: {
    en: 'Sure! I will continue in English. What would you like to do next?',
    hi: 'ज़रूर! अब मैं हिन्दी में बात करूँगा। कृपया बताएं आप आगे क्या करना चाहते हैं?',
    pa: 'ਜ਼ਰੂਰ ਜੀ! ਹੁਣ ਮੈਂ ਪੰਜਾਬੀ ਵਿੱਚ ਗੱਲ ਕਰਾਂਗਾ। ਦੱਸੋ ਅੱਗੇ ਕੀ ਮਦਦ ਕਰਾਂ?',
    hinglish: 'Bilkul! Ab hum Hinglish mein baat karenge. Batayein main kya madad karoon?',
    roman_pa: 'Haanji bilkul! Hun assi Roman Punjabi vich gall karange. Dasso ki seva karni hai ji?',
  },
  ask_origin: {
    en: 'Which city or airport are you departing from? (Example: Toronto YYZ or Vancouver YVR)',
    hi: 'आप किस शहर या एयरपोर्ट से यात्रा शुरू करेंगे? (जैसे: टोरंटो YYZ या वैंकूवर YVR)',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਸ਼ਹਿਰ ਜਾਂ ਏਅਰਪੋਰਟ ਤੋਂ ਉਡਾਣ ਭਰਨੀ ਹੈ? (ਜਿਵੇਂ: ਟੋਰਾਂਟੋ YYZ ਜਾਂ ਵੈਨਕੂਵਰ YVR)',
    hinglish: 'Aap kis city ya airport se nikal rahe hain? (Jaise Toronto YYZ ya Vancouver YVR)',
    roman_pa: 'Tusi kehde shehar ya airport ton jaana hai ji? (Jiven Toronto YYZ ya Vancouver YVR)',
  },
  ask_destination: {
    en: 'Where would you like to travel to? (Example: Delhi DEL, Amritsar ATQ, or Cancun)',
    hi: 'आप कहाँ जाना चाहते हैं? (जैसे: दिल्ली DEL, अमृतसर ATQ, या कैनकन)',
    pa: 'ਤੁਸੀਂ ਕਿੱਥੇ ਜਾਣਾ ਚਾਹੁੰਦੇ ਹੋ? (ਜਿਵੇਂ: ਦਿੱਲੀ DEL, ਅੰਮ੍ਰਿਤਸਰ ATQ, ਜਾਂ ਕੈਨਕੂਨ)',
    hinglish: 'Aap kahan jaana chahte hain? (Jaise Delhi DEL, Amritsar ATQ, ya Cancun)',
    roman_pa: 'Tusi kithe jaana chahunde ho ji? (Jiven Delhi DEL, Amritsar ATQ, ya Cancun)',
  },
  ask_departureDate: {
    en: 'What is your preferred departure date? (You can type a date like 2027-03-15, "next Friday", or "15 March")',
    hi: 'आप किस तारीख को जाना चाहते हैं? (जैसे 2027-03-15, "अगले शुक्रवार", या "15 मार्च")',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਤਰੀਕ ਨੂੰ ਜਾਣਾ ਚਾਹੁੰਦੇ ਹੋ? (ਜਿਵੇਂ 2027-03-15, "ਅਗਲੇ ਸ਼ੁੱਕਰਵਾਰ", ਜਾਂ "15 ਮਾਰਚ")',
    hinglish: 'Aap kis date ko jaana chahte hain? (Jaise 2027-03-15, "agle friday", ya "15 march")',
    roman_pa: 'Tusi kehdi tareekh nu jaana chahunde ho ji? (Jiven 2027-03-15, "bhalke", ya "15 march")',
  },
  ask_returnDate: {
    en: 'What is your return date?',
    hi: 'आपकी वापसी की तारीख क्या है?',
    pa: 'ਤੁਹਾਡੀ ਵਾਪਸੀ ਦੀ ਤਰੀਕ ਕੀ ਹੈ?',
    hinglish: 'Aapki wapsi (return) ki date kya hai?',
    roman_pa: 'Tuhadi wapsi di tareekh ki hai ji?',
  },
  ask_checkInDate: {
    en: 'What is your check-in date?',
    hi: 'चेक-इन की तारीख क्या है?',
    pa: 'ਚੈੱਕ-ਇਨ ਦੀ ਤਰੀਕ ਕੀ ਹੈ?',
    hinglish: 'Check-in date kya hai?',
    roman_pa: 'Check-in di tareekh ki hai ji?',
  },
  ask_checkOutDate: {
    en: 'What is your check-out date?',
    hi: 'चेक-आउट की तारीख क्या है?',
    pa: 'ਚੈੱਕ-ਆਊਟ ਦੀ ਤਰੀਕ ਕੀ ਹੈ?',
    hinglish: 'Check-out date kya hai?',
    roman_pa: 'Check-out di tareekh ki hai ji?',
  },
  ask_pickupDate: {
    en: 'When would you like to pick up the rental car?',
    hi: 'आप कार किस तारीख को पिकअप करना चाहते हैं?',
    pa: 'ਤੁਸੀਂ ਕਾਰ ਕਿਸ ਤਰੀਕ ਨੂੰ ਲੈਣੀ ਚਾਹੁੰਦੇ ਹੋ?',
    hinglish: 'Car pickup date kya rakhni hai?',
    roman_pa: 'Car pickup kehdi tareekh nu karna hai ji?',
  },
  ask_dropOffDate: {
    en: 'When will you drop off the rental car?',
    hi: 'आप कार किस तारीख को वापस करेंगे?',
    pa: 'ਤੁਸੀਂ ਕਾਰ ਕਿਸ ਤਰੀਕ ਨੂੰ ਵਾਪਸ ਕਰੋਗੇ?',
    hinglish: 'Car drop-off date kya hogi?',
    roman_pa: 'Car wapas kehdi tareekh nu karni hai ji?',
  },
  ask_dateOfBirth: {
    en: 'Please share the traveller’s date of birth (YYYY-MM-DD, e.g. 1962-05-14).',
    hi: 'कृपया यात्री की जन्मतिथि बताएं (उदाहरण: 1962-05-14)।',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਯਾਤਰੀ ਦੀ ਜਨਮ ਤਰੀਕ ਦੱਸੋ (ਜਿਵੇਂ: 1962-05-14)।',
    hinglish: 'Kripya traveller ki date of birth batayein (jaise 1962-05-14).',
    roman_pa: 'Kirpa karke musafir di janam tareekh dasso ji (jiven 1962-05-14).',
  },
  ask_passportExpiryDate: {
    en: 'What is the passport expiry date? (Must be valid at least 6 months beyond travel)',
    hi: 'पासपोर्ट की एक्सपायरी तारीख क्या है? (यात्रा से कम से कम 6 महीने बाद तक वैध होना चाहिए)',
    pa: 'ਪਾਸਪੋਰਟ ਦੀ ਮਿਆਦ ਪੁੱਗਣ ਦੀ ਤਰੀਕ ਕੀ ਹੈ?',
    hinglish: 'Passport expiry date kya hai? (Travel se kam se kam 6 months valid hona chahiye)',
    roman_pa: 'Passport expiry tareekh ki hai ji?',
  },
  ask_coverageStartDate: {
    en: 'When should the insurance coverage start?',
    hi: 'बीमा पॉलिसी किस तारीख से शुरू होनी चाहिए?',
    pa: 'ਬੀਮਾ ਪਾਲਿਸੀ ਕਿਸ ਤਰੀਕ ਤੋਂ ਸ਼ੁਰੂ ਕਰਨੀ ਹੈ?',
    hinglish: 'Insurance coverage kis date se start karni hai?',
    roman_pa: 'Bima policy kehdi tareekh ton shuru karni hai ji?',
  },
  ask_coverageEndDate: {
    en: 'What is the insurance coverage end date?',
    hi: 'बीमा पॉलिसी समाप्त होने की तारीख क्या है?',
    pa: 'ਬੀਮਾ ਪਾਲਿਸੀ ਖ਼ਤਮ ਹੋਣ ਦੀ ਤਰੀਕ ਕੀ ਹੈ?',
    hinglish: 'Insurance coverage end date kya hai?',
    roman_pa: 'Bima policy khatam hon di tareekh ki hai ji?',
  },
  ask_passengers: {
    en: 'How many travellers / guests are travelling? (Example: 2 adults)',
    hi: 'कुल कितने यात्री सफर कर रहे हैं? (उदाहरण: 2)',
    pa: 'ਕੁੱਲ ਕਿੰਨੇ ਯਾਤਰੀ ਸਫ਼ਰ ਕਰ ਰਹੇ ਹਨ? (ਜਿਵੇਂ: 2)',
    hinglish: 'Kitne log travel kar rahe hain? (Jaise 2)',
    roman_pa: 'Kinne jaane safar kar rahe ho ji? (Jiven 2)',
  },
  ask_citizenshipCountry: {
    en: 'Which passport / citizenship does the applicant hold? (Example: Canada or India)',
    hi: 'आवेदक के पास किस देश का पासपोर्ट है? (जैसे: कनाडा या भारत)',
    pa: 'ਬਿਨੈਕਾਰ ਕੋਲ ਕਿਸ ਦੇਸ਼ ਦਾ ਪਾਸਪੋਰਟ ਹੈ? (ਜਿਵੇਂ: ਕੈਨੇਡਾ ਜਾਂ ਭਾਰਤ)',
    hinglish: 'Applicant ke paas kis country ka passport hai? (Jaise Canada ya India)',
    roman_pa: 'Applicant kol kehde desh da passport hai ji? (Jiven Canada ya India)',
  },
  ask_bookingReference: {
    en: 'Please enter your Guruji Travel booking reference (Example: GJT-1001).',
    hi: 'कृपया अपना गुरुजी ट्रैवल बुकिंग रेफरेंस नंबर लिखें (जैसे: GJT-1001)।',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣਾ ਗੁਰੂਜੀ ਟ੍ਰੈਵਲ ਬੁਕਿੰਗ ਰੈਫਰੈਂਸ ਨੰਬਰ ਦੱਸੋ (ਜਿਵੇਂ: GJT-1001)।',
    hinglish: 'Kripya apna Guruji Travel booking reference batayein (jaise GJT-1001).',
    roman_pa: 'Kirpa karke apna booking reference dasso ji (jiven GJT-1001).',
  },
  ask_lastName: {
    en: 'To protect your privacy, please confirm the primary passenger’s last name (surname).',
    hi: 'सुरक्षा के लिए कृपया मुख्य यात्री का सरनेम (Last Name) बताएं।',
    pa: 'ਤੁਹਾਡੀ ਸੁਰੱਖਿਆ ਲਈ, ਕਿਰਪਾ ਕਰਕੇ ਮੁੱਖ ਯਾਤਰੀ ਦਾ ਆਖਰੀ ਨਾਮ (Last Name) ਦੱਸੋ।',
    hinglish: 'Verification ke liye primary passenger ka last name batayein.',
    roman_pa: 'Verification layi mukh yatri da last name dasso ji.',
  },
  ask_baggagePieces: {
    en: 'How many extra checked bags would you like to add? (Example: 1 or 2)',
    hi: 'आप कितने अतिरिक्त बैग जोड़ना चाहते हैं? (जैसे: 1 या 2)',
    pa: 'ਤੁਸੀਂ ਕਿੰਨੇ ਵਾਧੂ ਬੈਗ ਜੋੜਨਾ ਚਾਹੁੰਦੇ ਹੋ?',
    hinglish: 'Kitne extra bags add karne hain? (Jaise 1 ya 2)',
    roman_pa: 'Kinne extra bag add karne han ji? (Jiven 1 ya 2)',
  },
  ask_seatPreference: {
    en: 'Which seat type do you prefer: Window, Aisle, or Extra Legroom?',
    hi: 'आपको कौन सी सीट पसंद है: Window, Aisle, या Extra Legroom?',
    pa: 'ਤੁਸੀਂ ਕਿਹੜੀ ਸੀਟ ਪਸੰਦ ਕਰਦੇ ਹੋ: Window, Aisle, ਜਾਂ Extra Legroom?',
    hinglish: 'Kaunsi seat chahiye: Window, Aisle, ya Extra Legroom?',
    roman_pa: 'Kehdi seat pasand hai ji: Window, Aisle, ya Extra Legroom?',
  },
  ask_companyName: {
    en: 'What is your company name for the corporate travel booking?',
    hi: 'कॉर्पोरेट बुकिंग के लिए आपकी कंपनी का नाम क्या है?',
    pa: 'ਕਾਰਪੋਰੇਟ ਬੁਕਿੰਗ ਲਈ ਤੁਹਾਡੀ ਕੰਪਨੀ ਦਾ ਨਾਮ ਕੀ ਹੈ?',
    hinglish: 'Corporate booking ke liye company ka naam kya hai?',
    roman_pa: 'Corporate booking layi company da naam ki hai ji?',
  },
  ask_multiCitySegments: {
    en: 'Please share your multi-city legs like: "YYZ to DEL on 2027-03-10, DEL to ATQ on 2027-03-18".',
    hi: 'कृपया अपनी मल्टी-सिटी उड़ानें लिखें, जैसे: "YYZ to DEL on 2027-03-10, DEL to ATQ on 2027-03-18"।',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣੀਆਂ ਮਲਟੀ-ਸਿਟੀ ਉਡਾਣਾਂ ਲਿਖੋ, ਜਿਵੇਂ: "YYZ to DEL on 2027-03-10, DEL to ATQ on 2027-03-18"।',
    hinglish: 'Apne multi-city legs batayein, jaise: "YYZ to DEL on 2027-03-10, DEL to ATQ on 2027-03-18".',
    roman_pa: 'Apne multi-city legs likho ji, jiven: "YYZ to DEL on 2027-03-10, DEL to ATQ on 2027-03-18".',
  },
  ask_payment_auth: {
    en: 'Reply CONFIRM PAY to authorize this CAD total and open your secure checkout link, or CANCEL to go back.',
    hi: 'इस CAD राशि की पुष्टि करने और सुरक्षित पेमेंट लिंक खोलने के लिए CONFIRM PAY लिखें, या CANCEL लिखें।',
    pa: 'ਇਸ CAD ਰਕਮ ਦੀ ਮਨਜ਼ੂਰੀ ਲਈ CONFIRM PAY ਲਿਖੋ ਜਾਂ CANCEL ਲਿਖੋ।',
    hinglish: 'Is CAD total ko authorize karne ke liye CONFIRM PAY likhein, ya CANCEL likhein.',
    roman_pa: 'Eh CAD rakam manzoor karan layi CONFIRM PAY likho ya CANCEL likho ji.',
  },
  cancelled: {
    en: 'Your current request has been cancelled. Say "menu" or tell me anytime if you need help with another trip.',
    hi: 'आपका वर्तमान अनुरोध रद्द कर दिया गया है। नई सहायता के लिए कभी भी "menu" लिखें।',
    pa: 'ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਬੇਨਤੀ ਰੱਦ ਕਰ ਦਿੱਤੀ ਗਈ ਹੈ। ਕਿਸੇ ਵੀ ਸਮੇਂ "menu" ਲਿਖ ਕੇ ਦੁਬਾਰਾ ਸ਼ੁਰੂ ਕਰੋ।',
    hinglish: 'Aapki current request cancel kar di gayi hai. Nayi booking ke liye kabhi bhi "menu" likhein.',
    roman_pa: 'Tuhadi request cancel kar ditti gayi hai ji. Dubara shuru karan layi "menu" likho.',
  },
  opted_out: {
    en: 'You have been unsubscribed from promotional messages. Reply START anytime if you wish to talk to Guruji Travel again.',
    hi: 'आपको प्रचार संदेशों से हटा दिया गया है। दोबारा जुड़ने के लिए कभी भी START लिखें।',
    pa: 'ਤੁਹਾਨੂੰ ਪ੍ਰਚਾਰ ਸੁਨੇਹਿਆਂ ਤੋਂ ਹਟਾ ਦਿੱਤਾ ਗਿਆ ਹੈ। ਦੁਬਾਰਾ ਗੱਲ ਕਰਨ ਲਈ START ਲਿਖੋ।',
    hinglish: 'Aapko promotional messages se opt-out kar diya gaya hai. Wapas judne ke liye START likhein.',
    roman_pa: 'Tuhanu promotional messages ton hata ditta gaya hai. Wapas shuru karan layi START likho.',
  },
  visa_disclaimer: {
    en: 'Note: Guruji Travel provides general travel & document preparation assistance only, not regulated legal or immigration advice. Final decisions rest with IRCC / the respective embassy.',
    hi: 'नोट: गुरुजी ट्रैवल केवल सामान्य दस्तावेज़ तैयारी सहायता प्रदान करता है, यह कानूनी या इमिग्रेशन सलाह नहीं है।',
    pa: 'ਨੋਟ: ਗੁਰੂਜੀ ਟ੍ਰੈਵਲ ਸਿਰਫ਼ ਆਮ ਦਸਤਾਵੇਜ਼ ਤਿਆਰੀ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹੈ, ਇਹ ਕਾਨੂੰਨੀ ਜਾਂ ਇਮੀਗ੍ਰੇਸ਼ਨ ਸਲਾਹ ਨਹੀਂ ਹੈ।',
    hinglish: 'Note: Guruji Travel sirf general document checklist help deta hai, regulated legal ya immigration advice nahi.',
    roman_pa: 'Note: Guruji Travel sirf general document checklist madad dinda hai, legal ya immigration advice nahi.',
  },
};

export function tTravel(key: PromptKey, language: TravelLanguage): string {
  return MESSAGES[key][language] ?? MESSAGES[key].en;
}

export function promptForSlot(slot: string, language: TravelLanguage): string {
  const key = `ask_${slot}` as PromptKey;
  if (key in MESSAGES) {
    return tTravel(key, language);
  }
  return tTravel('choose_service', language);
}

export function formatCad(cents: number): string {
  return `$${(cents / 100).toFixed(2)} CAD`;
}

export function getServiceNoticeHeader(serviceId: TravelServiceId, isDemo: boolean): string {
  if (!isDemo) return '';
  return `[DEMO MODE — ${serviceId.replace(/_/g, ' ').toUpperCase()} — NO REAL CHARGE OR TICKET]`;
}

/**
 * Exact Section 6 welcome copy for first-time customers who have not yet sent
 * an actionable travel requirement.
 */
export const INSTANT_WELCOME_MESSAGE = [
  'Sat Sri Akal Ji! 🙏 Welcome to Guruji Travel. ✈️',
  '',
  'Planning your next journey? Simply tell us where you would like to travel.',
  '',
  'You can type your message, send a voice note or complete our quick enquiry form.',
  '',
  'English | हिंदी | ਪੰਜਾਬੀ',
].join('\n');

export const WELCOME_ENTRY_BUTTONS: ReadonlyArray<{ id: string; title: string }> = [
  { id: 'gt_entry_enquiry', title: 'Quick Travel Enquiry' },
  { id: 'gt_entry_services', title: 'Explore Services' },
  { id: 'gt_entry_existing', title: 'Existing Booking' },
];

/**
 * Exact Section 13 customer acknowledgements once an actionable lead is saved.
 * Optional route/service summary is appended strictly from verified customer input
 * without fabricating prices or promising unconfigured SLAs.
 */
export function buildLeadAcknowledgement(args: {
  language: TravelLanguage;
  routeLabel?: string | null;
  travelPeriod?: string | null;
}): string {
  const base: Record<TravelLanguage, string> = {
    en: 'Thank you! 🙏 We have received your travel requirements. Our team will check the best available options and get back to you shortly.',
    hi: 'धन्यवाद! 🙏 आपकी यात्रा की जानकारी हमें मिल गई है। हमारी टीम आपके लिए सबसे अच्छे उपलब्ध विकल्प चेक करके आपको जानकारी देगी।',
    pa: 'ਧੰਨਵਾਦ ਜੀ! 🙏 ਤੁਹਾਡੀ ਯਾਤਰਾ ਦੀ ਜਾਣਕਾਰੀ ਸਾਨੂੰ ਮਿਲ ਗਈ ਹੈ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਲਈ ਵਧੀਆ ਉਪਲਬਧ ਵਿਕਲਪ ਚੈੱਕ करके ਤੁਹਾਨੂੰ ਜਾਣਕਾਰੀ ਦੇਵੇਗੀ।',
    hinglish: 'Dhanyawad! 🙏 Aapki travel requirement humein mil gayi hai. Hamari team best available options check karke aapse jald sampark karegi.',
    roman_pa: 'Dhanvaad ji! 🙏 Tuhadi yatra di jaankari saanu mil gayi hai. Saadi team tuhade layi vadhiya available options check karke jaldi rabta karegi.',
  };

  // Fix clean Punjabi Gurmukhi orthography (avoid Devanagari word "करके" in pa)
  base.pa =
    'ਧੰਨਵਾਦ ਜੀ! 🙏 ਤੁਹਾਡੀ ਯਾਤਰਾ ਦੀ ਜਾਣਕਾਰੀ ਸਾਨੂੰ ਮਿਲ ਗਈ ਹੈ। ਸਾਡੀ ਟੀਮ ਤੁਹਾਡੇ ਲਈ ਵਧੀਆ ਉਪਲਬਧ ਵਿਕਲਪ ਚੈੱਕ ਕਰਕੇ ਤੁਹਾਨੂੰ ਜਾਣਕਾਰੀ ਦੇਵੇਗੀ।';

  const details: string[] = [];
  if (args.routeLabel) details.push(args.routeLabel);
  if (args.travelPeriod) details.push(args.travelPeriod);
  const summarySuffix = details.length > 0 ? `\n\n📌 ${details.join(' • ')}` : '';
  return `${base[args.language] ?? base.en}${summarySuffix}`;
}

export function buildSingleClarificationPrompt(language: TravelLanguage): string {
  const prompts: Record<TravelLanguage, string> = {
    en: 'Sure, we can help! Could you briefly share what you need (for example: flight route, destination package, visa help, or an existing booking)?',
    hi: 'ज़रूर, हम मदद कर सकते हैं! कृपया संक्षेप में बताएं कि आपको किस यात्रा सेवा की जानकारी चाहिए (जैसे फ्लाइट रूट, टूर पैकेज, वीज़ा या मौजूदा बुकिंग)?',
    pa: 'ਜ਼ਰੂਰ ਜੀ! ਕਿਰਪਾ ਕਰਕੇ ਸੰਖੇਪ ਵਿੱਚ ਦੱਸੋ ਤੁਹਾਨੂੰ ਕਿਸ ਚੀਜ਼ ਦੀ ਲੋੜ ਹੈ (ਜਿਵੇਂ ਫਲਾਈਟ, ਟੂਰ ਪੈਕੇਜ, ਵੀਜ਼ਾ ਜਾਂ ਮੌਜੂਦਾ ਬੁਕਿੰਗ)?',
    hinglish: 'Bilkul! Bas short me batayein aapko kya chahiye (jaise flight route, holiday package, visa help, ya existing booking)?',
    roman_pa: 'Haanji bilkul! Bas chhota jeha dasso tuhanu ki chahida hai (jiven flight route, package, visa help, ya purani booking)?',
  };
  return prompts[language] ?? prompts.en;
}

export function buildVoiceManualReviewReply(language: TravelLanguage): string {
  const msgs: Record<TravelLanguage, string> = {
    en: 'Thank you! 🙏 We received your voice note. Our Guruji Travel specialist is reviewing it and will get back to you shortly.',
    hi: 'धन्यवाद! 🙏 आपका वॉइस नोट हमें मिल गया है। हमारे ट्रैवल विशेषज्ञ इसे सुनकर आपसे शीघ्र संपर्क करेंगे।',
    pa: 'ਧੰਨਵਾਦ ਜੀ! 🙏 ਤੁਹਾਡਾ ਵੌਇਸ ਨੋਟ ਸਾਨੂੰ ਮਿਲ ਗਿਆ ਹੈ। ਸਾਡੀ ਟੀਮ ਇਸਨੂੰ ਸੁਣ ਕੇ ਜਲਦੀ ਹੀ ਤੁਹਾਡੇ ਨਾਲ ਸੰਪਰਕ ਕਰੇਗੀ।',
    hinglish: 'Dhanyawad! 🙏 Aapka voice note mil gaya hai. Hamari team ise sun kar jald aapse contact karegi.',
    roman_pa: 'Dhanvaad ji! 🙏 Tuhada voice note mil gaya hai. Saadi team is nu sun ke jaldi rabta karegi.',
  };
  return msgs[language] ?? msgs.en;
}

