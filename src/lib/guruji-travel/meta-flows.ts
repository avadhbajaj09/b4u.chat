import { TRAVEL_CATEGORIES, listServicesByCategory } from './catalog';
import { getTodayIsoInTimezone, validateTravelSchedule } from './dates';
import type {
  StructuredTravelRequirement,
  TravelCategory,
  TravelLanguage,
} from './types';

export type GurujiFlowKind = 'flight_booking' | 'hotel_car_stay' | 'visa_checklist' | 'insurance_quote' | 'manage_booking';

/**
 * Valid Meta WhatsApp Flows JSON definitions (Schema 6.0, Data API 3.0) using
 * native CalendarPicker/DatePicker, RadioButtonsGroup, Dropdown, CheckboxGroup,
 * TextInput, Footer, conditional Switch/If routing, and data_exchange actions.
 */
export function buildMetaWhatsAppFlowJson(kind: GurujiFlowKind) {
  const minDate = getTodayIsoInTimezone('America/Toronto');

  if (kind === 'flight_booking') {
    return {
      version: '6.0',
      data_api_version: '3.0',
      routing_model: {
        TRIP_SETUP: ['SEGMENT_DETAILS', 'MULTI_CITY_SEGMENTS'],
        SEGMENT_DETAILS: ['PASSENGER_VERIFY'],
        MULTI_CITY_SEGMENTS: ['PASSENGER_VERIFY'],
        PASSENGER_VERIFY: ['QUOTE_CONFIRM'],
        QUOTE_CONFIRM: [],
      },
      screens: [
        {
          id: 'TRIP_SETUP',
          title: 'Guruji Travel — Flights',
          data: {
            trip_types: {
              type: 'array',
              items: {
                type: 'object',
                properties: { id: { type: 'string' }, title: { type: 'string' } },
              },
              __example__: [
                { id: 'one_way_flight', title: 'One-Way Flight' },
                { id: 'round_trip_flight', title: 'Round-Trip Flight' },
                { id: 'multi_city_flight', title: 'Multi-City Flight' },
              ],
            },
            cabins: {
              type: 'array',
              items: {
                type: 'object',
                properties: { id: { type: 'string' }, title: { type: 'string' } },
              },
              __example__: [
                { id: 'economy', title: 'Economy' },
                { id: 'premium_economy', title: 'Premium Economy' },
                { id: 'business', title: 'Business Class' },
              ],
            },
          },
          layout: {
            type: 'SingleColumnLayout',
            children: [
              {
                type: 'RadioButtonsGroup',
                name: 'trip_type',
                label: 'Select trip type',
                required: true,
                'data-source': '${data.trip_types}',
              },
              {
                type: 'Dropdown',
                name: 'cabin_class',
                label: 'Cabin class',
                required: true,
                'data-source': '${data.cabins}',
              },
              {
                type: 'CheckboxGroup',
                name: 'options',
                label: 'Travel preferences',
                'data-source': [
                  { id: 'flexible_3d', title: 'Flexible dates (+/- 3 days)' },
                  { id: 'direct_only', title: 'Prefer direct/non-stop flights' },
                ],
              },
              {
                type: 'Footer',
                label: 'Continue',
                'on-click-action': {
                  name: 'data_exchange',
                  payload: {
                    action: 'select_trip_type',
                    trip_type: '${form.trip_type}',
                    cabin_class: '${form.cabin_class}',
                    options: '${form.options}',
                  },
                },
              },
            ],
          },
        },
        {
          id: 'SEGMENT_DETAILS',
          title: 'Route & Travel Dates',
          data: {
            min_date: { type: 'string', __example__: minDate },
            show_return: { type: 'boolean', __example__: true },
          },
          layout: {
            type: 'SingleColumnLayout',
            children: [
              { type: 'TextInput', name: 'origin', label: 'From City / Airport (e.g. Toronto YYZ)', required: true },
              { type: 'TextInput', name: 'destination', label: 'To City / Airport (e.g. Delhi DEL)', required: true },
              {
                type: 'DatePicker',
                name: 'departure_date',
                label: 'Departure date',
                'min-date': '${data.min_date}',
                required: true,
              },
              {
                type: 'If',
                condition: '${data.show_return}',
                then: [
                  {
                    type: 'CalendarPicker',
                    name: 'return_date',
                    label: 'Return date',
                    'min-date': '${data.min_date}',
                    required: true,
                  },
                ],
              },
              {
                type: 'Footer',
                label: 'Validate Dates',
                'on-click-action': {
                  name: 'data_exchange',
                  payload: {
                    action: 'validate_flight_dates',
                    origin: '${form.origin}',
                    destination: '${form.destination}',
                    departure_date: '${form.departure_date}',
                    return_date: '${form.return_date}',
                  },
                },
              },
            ],
          },
        },
        {
          id: 'MULTI_CITY_SEGMENTS',
          title: 'Multi-City Legs',
          data: {
            min_date: { type: 'string', __example__: minDate },
          },
          layout: {
            type: 'SingleColumnLayout',
            children: [
              { type: 'TextInput', name: 'leg1_route', label: 'Leg 1 (e.g. YYZ to LHR)', required: true },
              { type: 'DatePicker', name: 'leg1_date', label: 'Leg 1 Departure Date', 'min-date': '${data.min_date}', required: true },
              { type: 'TextInput', name: 'leg2_route', label: 'Leg 2 (e.g. LHR to DEL)', required: true },
              { type: 'DatePicker', name: 'leg2_date', label: 'Leg 2 Departure Date', 'min-date': '${data.min_date}', required: true },
              {
                type: 'Footer',
                label: 'Continue',
                'on-click-action': {
                  name: 'data_exchange',
                  payload: {
                    action: 'validate_multi_city',
                    leg1_route: '${form.leg1_route}',
                    leg1_date: '${form.leg1_date}',
                    leg2_route: '${form.leg2_route}',
                    leg2_date: '${form.leg2_date}',
                  },
                },
              },
            ],
          },
        },
        {
          id: 'PASSENGER_VERIFY',
          title: 'Traveller Details',
          data: {},
          layout: {
            type: 'SingleColumnLayout',
            children: [
              { type: 'TextInput', name: 'passengers', label: 'Total travellers', 'input-type': 'number', required: true },
              { type: 'DatePicker', name: 'dob', label: 'Primary traveller DOB', required: true },
              { type: 'DatePicker', name: 'passport_expiry', label: 'Passport expiry date', 'min-date': minDate, required: false },
              {
                type: 'Footer',
                label: 'Get CAD Quote',
                'on-click-action': {
                  name: 'data_exchange',
                  payload: {
                    action: 'quote_flight',
                    passengers: '${form.passengers}',
                    dob: '${form.dob}',
                    passport_expiry: '${form.passport_expiry}',
                  },
                },
              },
            ],
          },
        },
        {
          id: 'QUOTE_CONFIRM',
          title: 'Quote Ready (CAD)',
          terminal: true,
          data: {
            quote_summary: { type: 'string', __example__: '[DEMO] $1,645.00 CAD' },
          },
          layout: {
            type: 'SingleColumnLayout',
            children: [
              { type: 'TextBody', text: '${data.quote_summary}' },
              {
                type: 'Footer',
                label: 'Send Quote to Chat',
                'on-click-action': {
                  name: 'complete',
                  payload: { quote_summary: '${data.quote_summary}' },
                },
              },
            ],
          },
        },
      ],
    };
  }

  if (kind === 'insurance_quote') {
    return {
      version: '6.0',
      data_api_version: '3.0',
      routing_model: { INSURANCE_FORM: ['INSURANCE_QUOTE'], INSURANCE_QUOTE: [] },
      screens: [
        {
          id: 'INSURANCE_FORM',
          title: 'Guruji Travel — Insurance',
          data: { min_date: { type: 'string', __example__: minDate } },
          layout: {
            type: 'SingleColumnLayout',
            children: [
              {
                type: 'Dropdown',
                name: 'plan_type',
                label: 'Insurance Plan',
                required: true,
                'data-source': [
                  { id: 'super_visa_insurance', title: 'Super Visa ($100k / 365d)' },
                  { id: 'visitor_visa_insurance', title: 'Visitor Visa Insurance' },
                  { id: 'travel_medical_insurance', title: 'Travel Medical Insurance' },
                  { id: 'trip_cancellation_insurance', title: 'Trip Cancellation' },
                ],
              },
              { type: 'DatePicker', name: 'dob', label: 'Traveller Date of Birth', required: true },
              { type: 'DatePicker', name: 'coverage_start', label: 'Coverage Start Date', 'min-date': '${data.min_date}', required: true },
              { type: 'DatePicker', name: 'coverage_end', label: 'Coverage End Date', 'min-date': '${data.min_date}', required: true },
              {
                type: 'Footer',
                label: 'Calculate CAD Quote',
                'on-click-action': {
                  name: 'data_exchange',
                  payload: {
                    action: 'validate_insurance',
                    plan_type: '${form.plan_type}',
                    dob: '${form.dob}',
                    coverage_start: '${form.coverage_start}',
                    coverage_end: '${form.coverage_end}',
                  },
                },
              },
            ],
          },
        },
        {
          id: 'INSURANCE_QUOTE',
          title: 'CAD Insurance Quote',
          terminal: true,
          data: { quote_summary: { type: 'string', __example__: '[DEMO] $1,750.00 CAD' } },
          layout: {
            type: 'SingleColumnLayout',
            children: [
              { type: 'TextBody', text: '${data.quote_summary}' },
              {
                type: 'Footer',
                label: 'Done',
                'on-click-action': { name: 'complete', payload: { quote_summary: '${data.quote_summary}' } },
              },
            ],
          },
        },
      ],
    };
  }

  return {
    version: '6.0',
    data_api_version: '3.0',
    routing_model: { SERVICE_INPUT: [] },
    screens: [
      {
        id: 'SERVICE_INPUT',
        title: 'Guruji Travel Assistant',
        terminal: true,
        data: { min_date: { type: 'string', __example__: minDate } },
        layout: {
          type: 'SingleColumnLayout',
          children: [
            { type: 'TextInput', name: 'reference_or_city', label: 'Destination / Booking Ref', required: true },
            { type: 'DatePicker', name: 'travel_date', label: 'Relevant Date', 'min-date': '${data.min_date}', required: false },
            {
              type: 'Footer',
              label: 'Submit',
              'on-click-action': {
                name: 'complete',
                payload: {
                  reference_or_city: '${form.reference_or_city}',
                  travel_date: '${form.travel_date}',
                },
              },
            },
          ],
        },
      },
    ],
  };
}

/**
 * Process Meta Flow Data Exchange endpoint callbacks with server-side validation.
 */
export function handleFlowDataExchange(payload: {
  action?: string;
  screen?: string;
  data?: Record<string, unknown>;
}) {
  const data = payload.data ?? {};
  const action = String(payload.action || data.action || '');

  if (action === 'select_trip_type') {
    const tripType = String(data.trip_type || 'round_trip_flight');
    const nextScreen = tripType === 'multi_city_flight' ? 'MULTI_CITY_SEGMENTS' : 'SEGMENT_DETAILS';
    return {
      screen: nextScreen,
      data: {
        min_date: getTodayIsoInTimezone('America/Toronto'),
        show_return: tripType === 'round_trip_flight',
      },
    };
  }

  if (action === 'validate_flight_dates') {
    const check = validateTravelSchedule({
      departureDate: data.departure_date as string | undefined,
      returnDate: data.return_date as string | undefined,
      timeZone: 'America/Toronto',
    });
    if (!check.valid) {
      return {
        screen: 'SEGMENT_DETAILS',
        data: { error_message: check.error, min_date: getTodayIsoInTimezone('America/Toronto'), show_return: Boolean(data.return_date) },
      };
    }
    return { screen: 'PASSENGER_VERIFY', data: {} };
  }

  if (action === 'validate_insurance') {
    const planType = String(data.plan_type || '');
    const check = validateTravelSchedule({
      dateOfBirth: data.dob as string | undefined,
      coverageStartDate: data.coverage_start as string | undefined,
      coverageEndDate: data.coverage_end as string | undefined,
      requireOneYearCoverage: planType === 'super_visa_insurance',
      timeZone: 'America/Toronto',
    });
    if (!check.valid) {
      return {
        screen: 'INSURANCE_FORM',
        data: { error_message: check.error, min_date: getTodayIsoInTimezone('America/Toronto') },
      };
    }
    return {
      screen: 'INSURANCE_QUOTE',
      data: {
        quote_summary:
          planType === 'super_visa_insurance'
            ? '[DEMO] Super Visa $100,000 CAD (365 days) — $1,750.00 CAD total'
            : '[DEMO] Visitor / Medical Plan — $285.00 CAD total',
      },
    };
  }

  return { screen: payload.screen || 'QUOTE_CONFIRM', data: { ok: true } };
}

/**
 * Split the 28 services cleanly across WhatsApp Interactive List limits (<= 10 rows)
 * with category submenus.
 */
export function buildInteractiveMainMenu(language: TravelLanguage) {
  const buttonLabel =
    language === 'hi' ? 'सेवाएं चुनें' : language === 'pa' ? 'ਸੇਵਾ ਚੁਣੋ' : 'Browse Services';
  return {
    buttonLabel,
    sections: [
      {
        title: 'Guruji Travel Services',
        rows: TRAVEL_CATEGORIES.map((cat) => ({
          id: `cat:${cat.id}`,
          title: cat.title.slice(0, 24),
          description: cat.description.slice(0, 72),
        })),
      },
    ],
  };
}

export function buildCategorySubmenu(category: TravelCategory) {
  const items = listServicesByCategory(category).filter((s) => s.enabled);
  return {
    buttonLabel: 'Select Option',
    sections: [
      {
        title: category.replace(/_/g, ' ').toUpperCase().slice(0, 24),
        rows: items.slice(0, 10).map((svc) => ({
          id: `svc:${svc.id}`,
          title: svc.shortLabel.slice(0, 24),
          description: svc.description.slice(0, 72),
        })),
      },
    ],
  };
}

/**
 * Static, fast, localized native Meta WhatsApp Flow (v6.0) for Guruji Travel
 * Lead Capture (EN / HI / PA). Zero passenger count or budget fields; all
 * travel-detail fields are optional so leads submit in <10 seconds.
 */
export function buildGurujiEnquiryFlowJson(lang: 'en' | 'hi' | 'pa' = 'en') {
  const copy = {
    en: {
      screenTitle: 'Guruji Travel — Quick Enquiry',
      serviceLabel: 'What service do you need?',
      urgencyLabel: 'Travel timing / priority',
      originLabel: 'Departure city (optional)',
      destinationLabel: 'Destination city / country (optional)',
      dateLabel: 'Preferred date (optional)',
      periodLabel: 'Flexible timing / month (optional, e.g. January or Flexible)',
      notesLabel: 'Requirement or booking ref (optional)',
      cta: 'Submit Enquiry',
      services: [
        { id: 'flight_ticket', title: 'Flight Enquiry' },
        { id: 'holiday_package', title: 'Holiday Package Enquiry' },
        { id: 'india_travel', title: 'India Tour Enquiry' },
        { id: 'hotel_enquiry', title: 'Hotel Enquiry' },
        { id: 'visa_assistance', title: 'Visa Assistance' },
        { id: 'existing_booking_support', title: 'Existing Booking Support' },
        { id: 'general_travel_enquiry', title: 'General Travel Enquiry' },
      ],
      urgencies: [
        { id: 'normal', title: 'Planning ahead (Flexible)' },
        { id: 'urgent', title: 'Urgent / Immediate travel' },
        { id: 'hot', title: 'Ready to book soon' },
      ],
    },
    hi: {
      screenTitle: 'गुरुजी ट्रैवल — त्वरित पूछताछ',
      serviceLabel: 'आपको कौन-सी सेवा चाहिए?',
      urgencyLabel: 'यात्रा की प्राथमिकता',
      originLabel: 'प्रस्थान शहर (वैकल्पिक)',
      destinationLabel: 'गंतव्य शहर / देश (वैकल्पिक)',
      dateLabel: 'पसंदीदा तारीख (वैकल्पिक)',
      periodLabel: 'लचीला समय / महीना (वैकल्पिक, जैसे जनवरी)',
      notesLabel: 'अन्य विवरण या बुकिंग नंबर (वैकल्पिक)',
      cta: 'अनुरोध भेजें',
      services: [
        { id: 'flight_ticket', title: 'फ्लाइट पूछताछ' },
        { id: 'holiday_package', title: 'हॉलिडे पैकेज' },
        { id: 'india_travel', title: 'इंडिया टूर पूछताछ' },
        { id: 'hotel_enquiry', title: 'होटल पूछताछ' },
        { id: 'visa_assistance', title: 'वीज़ा सहायता' },
        { id: 'existing_booking_support', title: 'मौजूदा बुकिंग सहायता' },
        { id: 'general_travel_enquiry', title: 'सामान्य यात्रा पूछताछ' },
      ],
      urgencies: [
        { id: 'normal', title: 'सामान्य / लचीली तारीख' },
        { id: 'urgent', title: 'तुरंत यात्रा (Urgent)' },
        { id: 'hot', title: 'जल्द बुकिंग के लिए तैयार' },
      ],
    },
    pa: {
      screenTitle: 'ਗੁਰੂਜੀ ਟ੍ਰੈਵਲ — ਤੁਰੰਤ ਪੁੱਛਗਿੱਛ',
      serviceLabel: 'ਤੁਹਾਨੂੰ ਕਿਹੜੀ ਸੇਵਾ ਚਾਹੀਦੀ ਹੈ?',
      urgencyLabel: 'ਯਾਤਰਾ ਦੀ ਤਰਜੀਹ',
      originLabel: 'ਰਵਾਨਗੀ ਸ਼ਹਿਰ (ਵਿਕਲਪਿਕ)',
      destinationLabel: 'ਮੰਜ਼ਿਲ ਸ਼ਹਿਰ / ਦੇਸ਼ (ਵਿਕਲਪਿਕ)',
      dateLabel: 'ਪਸੰਦੀਦਾ ਤਾਰੀਖ਼ (ਵਿਕਲਪਿਕ)',
      periodLabel: 'ਲਚਕੀਲਾ ਸਮਾਂ / ਮਹੀਨਾ (ਵਿਕਲਪਿਕ, ਜਿਵੇਂ ਜਨਵਰੀ)',
      notesLabel: 'ਹੋਰ ਵੇਰਵਾ ਜਾਂ ਬੁਕਿੰਗ ਨੰਬਰ (ਵਿਕਲਪਿਕ)',
      cta: 'ਜਾਣਕਾਰੀ ਭੇਜੋ',
      services: [
        { id: 'flight_ticket', title: 'ਫਲਾਈਟ ਪੁੱਛਗਿੱਛ' },
        { id: 'holiday_package', title: 'ਹੌਲੀਡੇ ਪੈਕੇਜ' },
        { id: 'india_travel', title: 'ਇੰਡੀਆ ਟੂਰ ਪੁੱਛਗਿੱਛ' },
        { id: 'hotel_enquiry', title: 'ਹੋਟਲ ਪੁੱਛਗਿੱਛ' },
        { id: 'visa_assistance', title: 'ਵੀਜ਼ਾ ਸਹਾਇਤਾ' },
        { id: 'existing_booking_support', title: 'ਮੌਜੂਦਾ ਬੁਕਿੰਗ ਸਹਾਇਤਾ' },
        { id: 'general_travel_enquiry', title: 'ਆਮ ਯਾਤਰਾ ਪੁੱਛਗਿੱਛ' },
      ],
      urgencies: [
        { id: 'normal', title: 'ਆਮ / ਲਚਕੀਲੀ ਤਾਰੀਖ਼' },
        { id: 'urgent', title: 'ਤੁਰੰਤ ਯਾਤਰਾ (Urgent)' },
        { id: 'hot', title: 'ਜਲਦੀ ਬੁੱਕ ਕਰਨ ਲਈ ਤਿਆਰ' },
      ],
    },
  }[lang];

  return {
    version: '6.0',
    routing_model: {
      QUICK_ENQUIRY: [],
    },
    screens: [
      {
        id: 'QUICK_ENQUIRY',
        title: copy.screenTitle,
        terminal: true,
        layout: {
          type: 'SingleColumnLayout',
          children: [
            {
              type: 'RadioButtonsGroup',
              name: 'service_category',
              label: copy.serviceLabel,
              required: true,
              'data-source': copy.services,
            },
            {
              type: 'Dropdown',
              name: 'urgency',
              label: copy.urgencyLabel,
              required: false,
              'data-source': copy.urgencies,
            },
            {
              type: 'TextInput',
              name: 'origin',
              label: copy.originLabel,
              required: false,
            },
            {
              type: 'TextInput',
              name: 'destination',
              label: copy.destinationLabel,
              required: false,
            },
            {
              type: 'DatePicker',
              name: 'travel_date',
              label: copy.dateLabel,
              required: false,
            },
            {
              type: 'TextInput',
              name: 'travel_period',
              label: copy.periodLabel,
              required: false,
            },
            {
              type: 'TextArea',
              name: 'requirement_notes',
              label: copy.notesLabel,
              required: false,
            },
            {
              type: 'Footer',
              label: copy.cta,
              'on-click-action': {
                name: 'complete',
                payload: {
                  language: lang,
                  service_category: '${form.service_category}',
                  urgency: '${form.urgency}',
                  origin: '${form.origin}',
                  destination: '${form.destination}',
                  travel_date: '${form.travel_date}',
                  travel_period: '${form.travel_period}',
                  requirement_notes: '${form.requirement_notes}',
                },
              },
            },
          ],
        },
      },
    ],
  };
}

export function parseNativeEnquiryFlowSubmission(args: {
  responseJson: string;
  fallbackLanguage?: TravelLanguage;
}): {
  valid: boolean;
  flowToken: string | null;
  requirement: StructuredTravelRequirement;
} {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(args.responseJson) as Record<string, unknown>;
  } catch {
    parsed = {};
  }

  const service =
    typeof parsed.service_category === 'string' && parsed.service_category.trim()
      ? parsed.service_category.trim()
      : 'general_travel_enquiry';
  const origin =
    typeof parsed.origin === 'string' && parsed.origin.trim() ? parsed.origin.trim() : null;
  const destination =
    typeof parsed.destination === 'string' && parsed.destination.trim()
      ? parsed.destination.trim()
      : null;
  const travelDate =
    typeof parsed.travel_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.travel_date.trim())
      ? parsed.travel_date.trim()
      : null;
  const travelPeriod =
    typeof parsed.travel_period === 'string' && parsed.travel_period.trim()
      ? parsed.travel_period.trim()
      : travelDate;
  const notes =
    typeof parsed.requirement_notes === 'string' && parsed.requirement_notes.trim()
      ? parsed.requirement_notes.trim()
      : null;
  const urgencyRaw = typeof parsed.urgency === 'string' ? parsed.urgency : 'normal';
  const urgency: StructuredTravelRequirement['urgency'] =
    urgencyRaw === 'urgent' || urgencyRaw === 'hot' || urgencyRaw === 'general'
      ? urgencyRaw
      : 'normal';

  const langRaw = typeof parsed.language === 'string' ? parsed.language : '';
  const language: TravelLanguage =
    langRaw === 'hi' || langRaw === 'pa' || langRaw === 'en'
      ? langRaw
      : (args.fallbackLanguage ?? 'en');

  const intentMap: Record<string, string> = {
    flight_ticket: 'flight_enquiry',
    holiday_package: 'holiday_package_enquiry',
    india_travel: 'india_tour_enquiry',
    hotel_enquiry: 'hotel_enquiry',
    visa_assistance: 'visa_enquiry',
    existing_booking_support: 'existing_booking_support',
    general_travel_enquiry: 'general_enquiry',
  };

  const routeStr = [origin, destination].filter(Boolean).join(' → ');
  const summary =
    notes ||
    [service.replace(/_/g, ' '), routeStr, travelPeriod].filter(Boolean).join(' • ') ||
    'Submitted quick travel enquiry form';

  return {
    valid: Object.keys(parsed).length > 0,
    flowToken: typeof parsed.flow_token === 'string' ? parsed.flow_token : null,
    requirement: {
      intent: intentMap[service] ?? 'travel_enquiry',
      service,
      origin,
      destination,
      travel_period: travelPeriod,
      travel_date: travelDate,
      urgency,
      customer_requirement: summary,
      additional_information: notes,
      language,
      existing_booking_reference:
        notes && /\b(GJT-\d{3,8})\b/i.test(notes) ? notes.match(/\b(GJT-\d{3,8})\b/i)![1].toUpperCase() : null,
      requires_owner_action: true,
      confidence: 0.98,
    },
  };
}

/**
 * In-chat interactive list fallback when the native Meta WhatsApp Flow ID
 * is not yet created/published on the WABA. Ensures "Quick Travel Enquiry"
 * always delivers an interactive selection instead of a dead-end text reply.
 */
export function buildQuickEnquiryInteractiveList(language: TravelLanguage) {
  const buttonLabel =
    language === 'hi' ? 'सेवा चुनें' : language === 'pa' ? 'ਸੇਵਾ ਚੁਣੋ' : 'Select Service';
  return {
    buttonLabel,
    sections: [
      {
        title: 'Quick Travel Enquiry',
        rows: [
          { id: 'gt_flow_svc:flight_ticket', title: 'Flight Enquiry', description: 'Canada, India & worldwide flights' },
          { id: 'gt_flow_svc:holiday_package', title: 'Holiday Package', description: 'Vacations & customized tours' },
          { id: 'gt_flow_svc:india_travel', title: 'India Travel', description: 'Punjab, Delhi & India itineraries' },
          { id: 'gt_flow_svc:hotel_enquiry', title: 'Hotel Enquiry', description: 'Worldwide hotel stays' },
          { id: 'gt_flow_svc:visa_assistance', title: 'Visa Assistance', description: 'Visitor, Super Visa & e-Visa' },
          { id: 'gt_flow_svc:existing_booking_support', title: 'Existing Booking', description: 'Changes, refunds or support' },
          { id: 'gt_flow_svc:general_travel_enquiry', title: 'General Enquiry', description: 'Other travel requests' },
        ],
      },
    ],
  };
}
