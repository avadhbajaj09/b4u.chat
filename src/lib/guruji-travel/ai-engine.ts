import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import { getServiceModule } from './catalog';
import {
  formatHumanDate,
  parseNaturalTravelDate,
  resolveLocationTimezone,
  validateTravelSchedule,
} from './dates';
import {
  detectExplicitLanguageSwitch,
  detectTravelLanguage,
  formatCad,
  promptForSlot,
  tTravel,
} from './i18n';
import {
  buildCategorySubmenu,
  buildInteractiveMainMenu,
} from './meta-flows';
import {
  buildPrePaymentSummary,
  initiateTravelCheckout,
} from './payments';
import {
  buildComplianceResponseIfRestrictedQuestion,
  containsSensitiveCardDetails,
  createShortLivedToken,
  verifyBookingOwnership,
} from './security';
import { getSupplierAdapter } from './suppliers';
import type {
  GurujiTravelWebhookResult,
  MultiCitySegment,
  TravelCategory,
  TravelCollectedSlots,
  TravelLanguage,
  TravelServiceId,
  TravelSessionState,
  TravelWorkspaceConfig,
} from './types';

export interface StructuredExtractionOutput {
  intent:
    | 'greeting'
    | 'book_or_inquire'
    | 'manage_booking'
    | 'language_switch'
    | 'back'
    | 'restart'
    | 'cancel'
    | 'resume'
    | 'opt_out'
    | 'authorize_payment'
    | 'provide_details';
  serviceType?: TravelServiceId;
  category?: TravelCategory;
  detectedLanguage: TravelLanguage;
  editField?: keyof TravelCollectedSlots;
  slots: TravelCollectedSlots;
  ambiguousDate?: { field: keyof TravelCollectedSlots; raw: string; candidates: [string, string] };
  invalidDateError?: string;
}

const CITY_OR_IATA_PATTERN =
  /\b(YYZ|YVR|YUL|YYC|YEG|YOW|DEL|ATQ|BOM|IXC|BLR|AMD|LHR|JFK|DXB|CUN|PUJ|Toronto|Vancouver|Montreal|Calgary|Brampton|Mississauga|Surrey|Delhi|New Delhi|Amritsar|Chandigarh|Mumbai|Ludhiana|Jalandhar|London|New York|Dubai|Cancun|Punta Cana)\b/gi;

const FAST_FAQ_RESPONSES: Array<{ pattern: RegExp; answers: Record<TravelLanguage, string> }> = [
  {
    pattern: /\b(office|address|website|hours|timing|guruji travel|phone number)\b/i,
    answers: {
      en: 'Guruji Travel (https://www.gurujitravel.ca/) serves customers across Canada & India 24/7 via WhatsApp for flights, hotels, holidays, visas, and Super Visa insurance.',
      hi: 'गुरुजी ट्रैवल (https://www.gurujitravel.ca/) कनाडा और भारत के ग्राहकों को फ्लाइट्स, होटल, वीज़ा सहायता और सुपर वीज़ा बीमा के लिए 24/7 WhatsApp सेवा देता है।',
      pa: 'ਗੁਰੂਜੀ ਟ੍ਰੈਵਲ (https://www.gurujitravel.ca/) ਕੈਨੇਡਾ ਅਤੇ ਭਾਰਤ ਦੇ ਗਾਹਕਾਂ ਨੂੰ ਫਲਾਈਟਾਂ, ਹੋਟਲ, ਵੀਜ਼ਾ ਸਹਾਇਤਾ ਅਤੇ ਸੁਪਰ ਵੀਜ਼ਾ ਬੀਮੇ ਲਈ 24/7 WhatsApp ਸੇਵਾ ਦਿੰਦਾ ਹੈ।',
      hinglish: 'Guruji Travel (https://www.gurujitravel.ca/) Canada aur India ke travellers ke liye 24/7 WhatsApp par flights, hotels, visas aur insurance help deta hai.',
      roman_pa: 'Guruji Travel (https://www.gurujitravel.ca/) Canada te India de musafiran layi 24/7 WhatsApp te flights, hotels, visa te insurance seva dinda hai ji.',
    },
  },
];

function inferServiceFromText(text: string): TravelServiceId | undefined {
  const lower = text.toLowerCase();
  if (lower.startsWith('svc:')) return lower.slice(4) as TravelServiceId;
  if (/\b(super ?visa insurance|parent insurance|grandparent insurance)\b/i.test(lower)) return 'super_visa_insurance';
  if (/\b(trip cancellation|interruption insurance)\b/i.test(lower)) return 'trip_cancellation_insurance';
  if (/\b(visitor visa insurance|visitor insurance)\b/i.test(lower)) return 'visitor_visa_insurance';
  if (/\b(travel medical insurance|medical insurance|insurance|bima|ਬੀਮਾ)\b/i.test(lower)) return 'travel_medical_insurance';
  if (/\b(super ?visa)\b/i.test(lower)) return 'canada_super_visa';
  if (/\b(india e-?visa|indian e-?visa|evisa india)\b/i.test(lower)) return 'india_evisa';
  if (/\b(oci|overseas citizen of india)\b/i.test(lower)) return 'oci_application';
  if (/\b(us visa|usa visa|b1\/b2|american visa)\b/i.test(lower)) return 'us_visa';
  if (/\b(canada visitor visa|visitor visa|tourist visa|visa)\b/i.test(lower)) return 'canada_visitor_visa';
  if (/\b(multi[- ]?city|multiple cities)\b/i.test(lower)) return 'multi_city_flight';
  if (/\b(one[- ]?way|ek taraf|ik taraf)\b/i.test(lower)) return 'one_way_flight';
  if (/\b(round[- ]?trip|return flight|wapsi|aana jaana)\b/i.test(lower)) return 'round_trip_flight';
  if (/\b(all[- ]?inclusive|cancun|punta cana|resort)\b/i.test(lower)) return 'all_inclusive_resort';
  if (/\b(holiday package|vacation package|tour package)\b/i.test(lower)) return 'holiday_package';
  if (/\b(hotel|room|stay)\b/i.test(lower)) return 'hotel_reservation';
  if (/\b(car rental|rent a car|car hire|gaadi|car)\b/i.test(lower)) return 'car_rental';
  if (/\b(wedding|shaadi|viah)\b/i.test(lower)) return 'destination_wedding';
  if (/\b(corporate|company travel|business account)\b/i.test(lower)) return 'corporate_booking';
  if (/\b(group booking|group fare|10\+ passengers)\b/i.test(lower)) return 'group_booking';
  if (/\b(deals?|cheap fares?|offers?)\b/i.test(lower)) return 'travel_deals';
  if (/\b(change flight|reschedule|flight change)\b/i.test(lower)) return 'flight_change';
  if (/\b(cancel booking|cancel ticket|booking cancel)\b/i.test(lower)) return 'booking_cancellation';
  if (/\b(refund|paise wapas)\b/i.test(lower)) return 'refund_tracking';
  if (/\b(extra baggage|luggage|baggage)\b/i.test(lower)) return 'extra_baggage';
  if (/\b(seat selection|window seat|aisle seat|seat)\b/i.test(lower)) return 'seat_selection';
  if (/\b(check[- ]?in|boarding pass)\b/i.test(lower)) return 'online_checkin';
  if (/\b(application status|visa status|track application)\b/i.test(lower)) return 'application_status';
  if (/\b(manage booking|my booking|pnr|itinerary)\b/i.test(lower)) return 'manage_booking';
  if (/\b(flight|fly|ticket|udana|हवाई|ਫਲਾਈਟ)\b/iu.test(lower)) return 'round_trip_flight';
  return undefined;
}

function parseMultiCityLegs(text: string, tz: string, now?: Date): MultiCitySegment[] {
  const matches = [...text.matchAll(/\b([A-Za-z]{3})\s*(?:to|->|-)\s*([A-Za-z]{3})\s*(?:on)?\s*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}\s+[a-z]{3,9}(?:\s+\d{4})?)/gi)];
  const legs: MultiCitySegment[] = [];
  for (const m of matches) {
    const parsed = parseNaturalTravelDate(m[3], { timeZone: tz, now });
    if (parsed.status === 'valid' && parsed.isoDate) {
      legs.push({
        origin: m[1].toUpperCase(),
        destination: m[2].toUpperCase(),
        departureDate: parsed.isoDate,
      });
    }
  }
  return legs;
}

/**
 * Deterministic structured JSON extractor supporting single-turn multi-entity
 * messages and voice note transcripts across all 5 languages.
 */
export function extractStructuredTravelTurn(
  rawText: string,
  session: TravelSessionState,
  now: Date = new Date(),
): StructuredExtractionOutput {
  const text = rawText.trim();
  const detectedLanguage = detectTravelLanguage(text, session.language);
  const lower = text.toLowerCase();
  const slots: TravelCollectedSlots = {};

  if (/^(stop|unsubscribe|opt out|stop all)$/i.test(lower)) {
    return { intent: 'opt_out', detectedLanguage, slots };
  }
  if (/^(restart|menu|start over|main menu)$/i.test(lower)) {
    return { intent: 'restart', detectedLanguage, slots };
  }
  if (/^(back|go back|piche|pichhe)$/i.test(lower)) {
    return { intent: 'back', detectedLanguage, slots };
  }
  if (/^(cancel|abort|band karo|radd)$/i.test(lower) && session.stage !== 'service_selected') {
    return { intent: 'cancel', detectedLanguage, slots };
  }
  if (/^(resume|continue|aage)$/i.test(lower)) {
    return { intent: 'resume', detectedLanguage, slots };
  }
  if (/^(confirm pay|yes pay|pay now|authorize)$/i.test(lower)) {
    return { intent: 'authorize_payment', detectedLanguage, slots };
  }

  const switchedLang = detectExplicitLanguageSwitch(text);
  if (switchedLang && text.split(/\s+/).length <= 5) {
    return { intent: 'language_switch', detectedLanguage: switchedLang, slots };
  }

  if (lower.startsWith('cat:')) {
    return {
      intent: 'book_or_inquire',
      category: lower.slice(4) as TravelCategory,
      detectedLanguage,
      slots,
    };
  }

  const editMatch = /^edit\s+(origin|destination|departure|return|passengers|dob|reference)$/i.exec(lower);
  if (editMatch) {
    const map: Record<string, keyof TravelCollectedSlots> = {
      origin: 'origin',
      destination: 'destination',
      departure: 'departureDate',
      return: 'returnDate',
      passengers: 'passengers',
      dob: 'dateOfBirth',
      reference: 'bookingReference',
    };
    return {
      intent: 'provide_details',
      editField: map[editMatch[1].toLowerCase()],
      detectedLanguage,
      slots,
    };
  }

  const inferredService = inferServiceFromText(text);

  // Extract cities / airport codes ("Toronto to Delhi", "from Toronto YYZ to Delhi DEL", "from YYZ to ATQ")
  const fromToMatch = /\b(?:from|se|ton)\s+([A-Za-z]{3,20}(?:\s+[A-Za-z]{3})?)\s+(?:to|tak|layi|nu)\s+([A-Za-z]{3,20}(?:\s+[A-Za-z]{3})?)\b/i.exec(text)
    || /\b([A-Za-z]{3,16}(?:\s+[A-Za-z]{3})?)\s+(?:to|->)\s+([A-Za-z]{3,16}(?:\s+[A-Za-z]{3})?)\b/i.exec(text);
  if (fromToMatch) {
    slots.origin = fromToMatch[1].trim();
    slots.destination = fromToMatch[2].trim();
  } else {
    const cityHits = text.match(CITY_OR_IATA_PATTERN);
    if (cityHits && cityHits.length >= 2) {
      slots.origin = cityHits[0];
      slots.destination = cityHits[1];
    } else if (cityHits && cityHits.length === 1) {
      if (!session.slots.origin && session.serviceType !== 'hotel_reservation' && session.serviceType !== 'car_rental') {
        slots.origin = cityHits[0];
      } else {
        slots.destination = cityHits[0];
      }
    }
  }

  const tz = resolveLocationTimezone(slots.origin ?? session.slots.origin);

  // Multi-city segments
  const legs = parseMultiCityLegs(text, tz, now);
  if (legs.length >= 2) {
    slots.multiCitySegments = legs;
  }

  // Booking reference (GJT-1001)
  const refMatch = /\b(GJT-\d{3,8})\b/i.exec(text);
  if (refMatch) {
    slots.bookingReference = refMatch[1].toUpperCase();
  }

  // Last name if asked or formatted as "last name: Sharma" / single word during verification
  const lastNameCue = /(?:last name|surname)\s*(?:is|:)?\s*([A-Za-z-]{2,30})/i.exec(text);
  if (lastNameCue) {
    slots.lastName = lastNameCue[1].trim();
  } else if (
    session.serviceType &&
    getServiceModule(session.serviceType).requiresIdentityVerification &&
    session.slots.bookingReference &&
    !session.slots.lastName &&
    /^[A-Za-z-]{2,30}$/.test(text)
  ) {
    slots.lastName = text;
  }

  // Passengers count
  const paxMatch = /\b(\d{1,2})\s*(?:pax|passengers?|adults?|travellers?|travelers?|log|jaane|people|guests?)\b/i.exec(text)
    || /\bfor\s+(\d{1,2})\b/i.exec(text)
    || (session.stage === 'collecting_slots' && !session.slots.pendingAmbiguousDate && /^\d{1,2}$/.test(text) ? [text, text] : null);
  if (paxMatch) {
    const n = Number(paxMatch[1]);
    if (n >= 1 && n <= 99) {
      if (session.serviceType === 'extra_baggage' && !session.slots.baggagePieces) {
        slots.baggagePieces = n;
      } else {
        slots.passengers = n;
      }
    }
  }

  // Seat preference
  if (/\bwindow\b/i.test(lower)) slots.seatPreference = 'window';
  if (/\baisle\b/i.test(lower)) slots.seatPreference = 'aisle';
  if (/\bextra legroom\b/i.test(lower)) slots.seatPreference = 'extra_legroom';

  // Citizenship country for visa flows
  if (/\b(canada|canadian|india|indian|usa|us|uk)\b/i.test(lower) && session.serviceType?.includes('visa') || session.serviceType === 'oci_application') {
    const c = /\b(canadian|canada|indian|india|american|usa|british|uk)\b/i.exec(lower);
    if (c) slots.citizenshipCountry = c[1];
  }

  // Date extraction (explicit tokens, ISO, slash, named months, natural language)
  const dateCandidates = [
    ...(text.match(/\b\d{4}-\d{1,2}-\d{1,2}\b/g) ?? []),
    ...(text.match(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g) ?? []),
    ...(text.match(/\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:[,\s]+\d{4})?\b/gi) ?? []),
  ];

  // Fallback to natural date words when no explicit date token exists
  const naturalCue = /\b(today|tomorrow|tmrw|kal|bhalke|parso|parson|aaj|next week|next month|next friday|agle friday|agle shukarwar|कल|ਕੱਲ੍ਹ|ਭਲਕੇ|परसों)\b/i.exec(text);
  if (dateCandidates.length === 0 && naturalCue) {
    dateCandidates.push(naturalCue[0]);
  }

  let ambiguousDate: StructuredExtractionOutput['ambiguousDate'];
  let invalidDateError: string | undefined;

  const missingSlot = findNextMissingSlot(inferredService ?? session.serviceType, {
    ...session.slots,
    ...slots,
  });

  if (dateCandidates.length > 0 && !slots.multiCitySegments) {
    const targetFieldForFirstDate: keyof TravelCollectedSlots =
      missingSlot === 'returnDate'
        ? 'returnDate'
        : missingSlot === 'checkInDate'
          ? 'checkInDate'
          : missingSlot === 'checkOutDate'
            ? 'checkOutDate'
            : missingSlot === 'pickupDate'
              ? 'pickupDate'
              : missingSlot === 'dropOffDate'
                ? 'dropOffDate'
                : missingSlot === 'dateOfBirth'
                  ? 'dateOfBirth'
                  : missingSlot === 'passportExpiryDate'
                    ? 'passportExpiryDate'
                    : missingSlot === 'coverageStartDate'
                      ? 'coverageStartDate'
                      : missingSlot === 'coverageEndDate'
                        ? 'coverageEndDate'
                        : 'departureDate';

    const allowPast = targetFieldForFirstDate === 'dateOfBirth';
    const firstParsed = parseNaturalTravelDate(dateCandidates[0], { timeZone: tz, now, allowPast });
    if (firstParsed.status === 'invalid') {
      invalidDateError = firstParsed.error;
    } else if (firstParsed.status === 'ambiguous' && firstParsed.candidates) {
      ambiguousDate = {
        field: targetFieldForFirstDate,
        raw: dateCandidates[0],
        candidates: firstParsed.candidates,
      };
    } else if (firstParsed.status === 'valid' && firstParsed.isoDate) {
      (slots as Record<string, unknown>)[targetFieldForFirstDate] = firstParsed.isoDate;
      if (firstParsed.flexibleDays) slots.flexibleDays = firstParsed.flexibleDays;
    }

    if (dateCandidates.length > 1) {
      const secondField: keyof TravelCollectedSlots =
        targetFieldForFirstDate === 'checkInDate'
          ? 'checkOutDate'
          : targetFieldForFirstDate === 'pickupDate'
            ? 'dropOffDate'
            : targetFieldForFirstDate === 'coverageStartDate'
              ? 'coverageEndDate'
              : 'returnDate';
      const secondParsed = parseNaturalTravelDate(dateCandidates[1], { timeZone: tz, now });
      if (secondParsed.status === 'valid' && secondParsed.isoDate) {
        (slots as Record<string, unknown>)[secondField] = secondParsed.isoDate;
      } else if (secondParsed.status === 'invalid') {
        invalidDateError = secondParsed.error;
      }
    }
  }

  const isGreeting = /^(hi|hello|hey|namaste|sat sri akal|satsriakal|haanji|hanji)$/i.test(lower);
  const intent: StructuredExtractionOutput['intent'] = isGreeting && !inferredService
    ? 'greeting'
    : inferredService
      ? inferredService === 'manage_booking' || inferredService === 'flight_change' || inferredService === 'booking_cancellation' || inferredService === 'refund_tracking'
        ? 'manage_booking'
        : 'book_or_inquire'
      : 'provide_details';

  return {
    intent,
    serviceType: inferredService,
    detectedLanguage,
    slots,
    ambiguousDate,
    invalidDateError,
  };
}

export function findNextMissingSlot(
  serviceType: TravelServiceId | undefined,
  slots: TravelCollectedSlots,
): string | null {
  if (!serviceType) return null;
  const mod = getServiceModule(serviceType);
  for (const req of mod.requiredSlots) {
    const val = (slots as Record<string, unknown>)[req];
    if (req === 'multiCitySegments') {
      if (!Array.isArray(val) || val.length < 2) return req;
    } else if (val === undefined || val === null || val === '') {
      return req;
    }
  }
  return null;
}

export function createInitialTravelSession(args: {
  accountId: string;
  contactId: string;
  conversationId: string;
  language?: TravelLanguage;
  sourceChannel?: TravelSessionState['sourceChannel'];
  adCampaignId?: string;
}): TravelSessionState {
  return {
    accountId: args.accountId,
    contactId: args.contactId,
    conversationId: args.conversationId,
    language: args.language ?? 'en',
    stage: 'greeting',
    slots: {},
    history: [],
    consentMarketing: true,
    optedOut: false,
    sourceChannel: args.sourceChannel ?? 'whatsapp',
    adCampaignId: args.adCampaignId,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Process one inbound travel conversation turn deterministically.
 */
export async function processGurujiTravelTurn(args: {
  workspace: TravelWorkspaceConfig;
  session: TravelSessionState;
  inboundText: string;
  now?: Date;
  simulateSupplierFailure?: boolean;
  simulateSupplierTimeout?: boolean;
}): Promise<GurujiTravelWebhookResult> {
  const startedAt = Date.now();
  const { workspace, inboundText } = args;
  const state: TravelSessionState = {
    ...args.session,
    slots: { ...args.session.slots },
    history: [...args.session.history],
  };

  if (!workspace.enabled) {
    return { handled: false, state, latencyMs: Date.now() - startedAt };
  }

  const trimmed = inboundText.trim();

  // Security guardrail: never allow raw credit/debit card details in chat
  if (containsSensitiveCardDetails(trimmed)) {
    return {
      handled: true,
      replyText:
        'Security Notice: Please never type credit or debit card numbers inside WhatsApp chat. Only complete payments using our official encrypted checkout link.',
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  const extracted = extractStructuredTravelTurn(trimmed, state, args.now);
  state.language = extracted.detectedLanguage;

  // Handle ambiguous date resolution ("1" or "2") if pending
  if (state.slots.pendingAmbiguousDate) {
    const pending = state.slots.pendingAmbiguousDate;
    if (trimmed === '1' || trimmed === '2' || trimmed === pending.candidates[0] || trimmed === pending.candidates[1]) {
      const chosen =
        trimmed === '2' || trimmed === pending.candidates[1]
          ? pending.candidates[1]
          : pending.candidates[0];
      state.slots = {
        ...state.slots,
        [pending.field]: chosen,
        pendingAmbiguousDate: undefined,
      };
      state.stage = 'collecting_slots';
    }
  }

  // Legal/compliance guardrail on visa/insurance advice
  const complianceNotice = buildComplianceResponseIfRestrictedQuestion(trimmed, state.language);
  if (complianceNotice) {
    return {
      handled: true,
      replyText: complianceNotice,
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Fast-path cached FAQ
  for (const faq of FAST_FAQ_RESPONSES) {
    if (faq.pattern.test(trimmed) && !extracted.serviceType) {
      return {
        handled: true,
        replyText: faq.answers[state.language] ?? faq.answers.en,
        state,
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  // Control commands: opt-out, restart, cancel, back, resume, language switch
  if (extracted.intent === 'opt_out') {
    state.optedOut = true;
    state.consentMarketing = false;
    state.stage = 'opted_out';
    return {
      handled: true,
      replyText: tTravel('opted_out', state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.intent === 'restart') {
    state.serviceType = undefined;
    state.slots = {};
    state.activeQuoteId = undefined;
    state.stage = 'greeting';
    return {
      handled: true,
      replyText: tTravel('welcome', state.language),
      interactiveList: buildInteractiveMainMenu(state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.intent === 'cancel') {
    state.stage = 'greeting';
    state.serviceType = undefined;
    state.slots = {};
    return {
      handled: true,
      replyText: tTravel('cancelled', state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.intent === 'back') {
    const prev = state.history.pop();
    if (prev) {
      state.stage = prev.stage;
      state.serviceType = prev.serviceType;
      state.slots = prev.slots;
    } else {
      state.stage = 'greeting';
      state.serviceType = undefined;
    }
    return {
      handled: true,
      replyText: state.serviceType
        ? promptForSlot(findNextMissingSlot(state.serviceType, state.slots) ?? 'origin', state.language)
        : tTravel('welcome', state.language),
      interactiveList: state.serviceType ? undefined : buildInteractiveMainMenu(state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.intent === 'language_switch') {
    return {
      handled: true,
      replyText: tTravel('language_switched', state.language),
      interactiveList: state.serviceType ? undefined : buildInteractiveMainMenu(state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.category) {
    return {
      handled: true,
      replyText: tTravel('choose_service', state.language),
      interactiveList: buildCategorySubmenu(extracted.category),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.editField) {
    state.slots = { ...state.slots, [extracted.editField]: undefined };
    state.stage = 'collecting_slots';
    return {
      handled: true,
      replyText: promptForSlot(extracted.editField, state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Save snapshot before mutation for deterministic `back`
  state.history.push({
    stage: state.stage,
    serviceType: state.serviceType,
    slots: { ...state.slots },
  });
  if (state.history.length > 10) state.history.shift();

  if (extracted.serviceType) {
    state.serviceType = extracted.serviceType;
  }

  // Merge newly extracted entities without overwriting existing unless re-supplied
  for (const [k, v] of Object.entries(extracted.slots)) {
    if (v !== undefined) {
      (state.slots as Record<string, unknown>)[k] = v;
    }
  }

  // Handle explicit date errors or ambiguous dates
  if (extracted.invalidDateError) {
    return {
      handled: true,
      replyText: `${extracted.invalidDateError} Please enter a valid date (for example YYYY-MM-DD like 2027-03-15).`,
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  if (extracted.ambiguousDate) {
    const [d1, d2] = extracted.ambiguousDate.candidates;
    state.slots.pendingAmbiguousDate = {
      field: extracted.ambiguousDate.field,
      rawInput: extracted.ambiguousDate.raw,
      candidates: [d1, d2],
    };
    state.stage = 'confirming_date';
    return {
      handled: true,
      replyText: `Please confirm "${extracted.ambiguousDate.raw}":\n1) ${formatHumanDate(d1, state.language)} (${d1})\n2) ${formatHumanDate(d2, state.language)} (${d2})\nReply 1 or 2.`,
      interactiveButtons: [
        { id: d1, title: d1 },
        { id: d2, title: d2 },
      ],
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Explicit payment authorization when quote is active
  if (extracted.intent === 'authorize_payment' && state.stage === 'awaiting_payment_authorization' && state.serviceType) {
    const adapter = getSupplierAdapter(state.serviceType);
    const mod = getServiceModule(state.serviceType);
    const modFlags = workspace.serviceModules[state.serviceType] ?? {
      demoEnabled: true,
      liveBookingEnabled: false,
    };
    const offers = await adapter.search({
      serviceType: state.serviceType,
      slots: state.slots,
      demoMode: workspace.demoMode,
      liveBookingEnabled: modFlags.liveBookingEnabled,
    });
    const offer = offers[0];
    const checkout = await initiateTravelCheckout({
      accountId: state.accountId,
      contactId: state.contactId,
      offer,
      customerAuthorized: true,
      idempotencyKey: `chk-${state.conversationId}-${Date.now()}`,
      now: args.now,
    });
    state.stage = 'payment_pending';
    return {
      handled: true,
      replyText: `${checkout.summaryText}\n\nSecure Checkout Link (${mod.shortLabel}): ${checkout.checkoutUrl}`,
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Greeting without service yet
  if (!state.serviceType) {
    state.stage = 'greeting';
    return {
      handled: true,
      replyText: tTravel('welcome', state.language),
      interactiveList: buildInteractiveMainMenu(state.language),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Validate date relationships once dates are provided
  const tz = resolveLocationTimezone(state.slots.origin ?? state.slots.destination, workspace.defaultTimezone);
  const dateCheck = validateTravelSchedule({
    departureDate: state.slots.departureDate,
    returnDate: state.slots.returnDate,
    checkInDate: state.slots.checkInDate,
    checkOutDate: state.slots.checkOutDate,
    pickupDate: state.slots.pickupDate,
    dropOffDate: state.slots.dropOffDate,
    dateOfBirth: state.slots.dateOfBirth,
    passportExpiryDate: state.slots.passportExpiryDate,
    coverageStartDate: state.slots.coverageStartDate,
    coverageEndDate: state.slots.coverageEndDate,
    requireOneYearCoverage: state.serviceType === 'super_visa_insurance',
    multiCitySegments: state.slots.multiCitySegments,
    timeZone: tz,
    now: args.now,
  });
  if (!dateCheck.valid) {
    return {
      handled: true,
      replyText: `${dateCheck.error} Please share a corrected date.`,
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Check if any required slot is still missing (never ask twice for collected slots!)
  const missing = findNextMissingSlot(state.serviceType, state.slots);
  if (missing) {
    state.stage = 'collecting_slots';
    const mod = getServiceModule(state.serviceType);
    return {
      handled: true,
      replyText: promptForSlot(missing, state.language),
      nativeFlowTrigger: {
        flowCategory: mod.flowCategory,
        screen: mod.flowCategory === 'flight' ? 'TRIP_SETUP' : 'SERVICE_INPUT',
        initialData: state.slots as Record<string, unknown>,
      },
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  const mod = getServiceModule(state.serviceType);

  // Visa guidance modules (with legal disclaimer + secure short-lived document upload link)
  if (mod.isGuidanceOnly) {
    const uploadToken = createShortLivedToken({
      accountId: state.accountId,
      contactId: state.contactId,
      scope: 'document_upload',
      ref: state.serviceType,
    });
    const baseUrl = getCanonicalProductionOrigin();
    const uploadUrl = `${baseUrl}/api/guruji-travel/documents?token=${encodeURIComponent(uploadToken)}`;
    state.stage = 'quote_presented';
    return {
      handled: true,
      replyText: [
        `${mod.label} Checklist (${state.slots.citizenshipCountry || 'Traveller'})`,
        '1. Valid passport (6+ months validity)',
        '2. Travel itinerary & accommodation details',
        '3. Financial proof / invitation letter (for Canada Visitor or Super Visa)',
        state.serviceType === 'canada_super_visa' ? '4. Proof of $100,000+ CAD Super Visa Medical Insurance (365 days)' : '',
        `\nSecure Document Upload Link (expires in 15 min): ${uploadUrl}`,
        `\n${tTravel('visa_disclaimer', state.language)}`,
      ]
        .filter(Boolean)
        .join('\n'),
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Existing booking verification & self-service actions
  if (mod.requiresIdentityVerification && state.slots.bookingReference) {
    const adapter = getSupplierAdapter(state.serviceType);
    const booking = await adapter.retrieveBooking(state.slots.bookingReference);
    if (!booking) {
      return {
        handled: true,
        replyText: `No booking found with reference ${state.slots.bookingReference}. Please verify the reference number and try again.`,
        state,
        latencyMs: Date.now() - startedAt,
      };
    }

    const ownership = verifyBookingOwnership({
      bookingReference: booking.bookingReference,
      providedLastName: state.slots.lastName,
      expectedLastName: (booking.details.lastName as string | undefined) ?? null,
      providedDob: state.slots.dateOfBirth,
      expectedDob: (booking.details.dateOfBirth as string | undefined) ?? null,
    });
    if (!ownership.verified) {
      return {
        handled: true,
        replyText: `Identity check failed: ${ownership.reason}`,
        state,
        latencyMs: Date.now() - startedAt,
      };
    }

    state.verifiedBookingRef = booking.bookingReference;
    state.stage = 'post_booking_support';

    if (state.serviceType === 'booking_cancellation') {
      const { booking: cancelled, refundCents } = await adapter.cancelBooking(booking.bookingReference, booking);
      return {
        handled: true,
        replyText: `${cancelled.summary}\nStatus: ${cancelled.state.toUpperCase()} • Estimated CAD Refund: ${formatCad(refundCents)}.`,
        state,
        latencyMs: Date.now() - startedAt,
      };
    }
    if (state.serviceType === 'flight_change' || state.serviceType === 'extra_baggage' || state.serviceType === 'seat_selection') {
      const amended = await adapter.amendBooking(booking.bookingReference, state.slots, booking);
      return {
        handled: true,
        replyText: `${amended.summary}\nUpdate recorded for ${booking.bookingReference} (State: ${amended.state.toUpperCase()}).`,
        state,
        latencyMs: Date.now() - startedAt,
      };
    }

    return {
      handled: true,
      replyText: `${booking.summary}\nPNR: ${booking.supplierPnr} • Status: ${booking.state.toUpperCase()} • Total: ${formatCad(booking.totalCents)}`,
      state,
      latencyMs: Date.now() - startedAt,
    };
  }

  // Quote generation via standardized supplier adapter
  const adapter = getSupplierAdapter(state.serviceType);
  const modFlags = workspace.serviceModules[state.serviceType] ?? {
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
  };

  try {
    const offers = await adapter.search({
      serviceType: state.serviceType,
      slots: state.slots,
      demoMode: workspace.demoMode,
      liveBookingEnabled: modFlags.liveBookingEnabled,
      simulateTimeout: args.simulateSupplierTimeout,
      simulateFailure: args.simulateSupplierFailure,
    });
    const topOffer = offers[0];
    state.activeQuoteId = topOffer.offerId;
    state.stage = 'awaiting_payment_authorization';

    return {
      handled: true,
      replyText: `${buildPrePaymentSummary(topOffer)}\n\n${tTravel('ask_payment_auth', state.language)}`,
      interactiveButtons: [
        { id: 'CONFIRM PAY', title: 'Confirm & Pay CAD' },
        { id: 'CANCEL', title: 'Cancel' },
      ],
      state,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      handled: true,
      replyText: `Unable to fetch live quote right now (${err instanceof Error ? err.message : 'supplier unavailable'}). Your details are saved — reply RESUME to retry or talk to a Guruji Travel specialist.`,
      state,
      latencyMs: Date.now() - startedAt,
    };
  }
}
