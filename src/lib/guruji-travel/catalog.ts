import type {
  TravelCategory,
  TravelServiceId,
  TravelServiceModuleConfig,
  TravelWorkspaceConfig,
} from './types';

export const GURUJI_TRAVEL_ACCOUNT_TARGET = {
  brandName: 'Guruji Travel',
  websiteUrl: 'https://www.gurujitravel.ca/',
  ownerEmail: 'avadhbajaj02@gmail.com',
  whatsappNumber: '+917282316090',
  defaultCurrency: 'CAD' as const,
  defaultTimezone: 'America/Toronto',
};

export const TRAVEL_CATEGORIES: ReadonlyArray<{
  id: TravelCategory;
  title: string;
  description: string;
}> = [
  { id: 'flights', title: 'Flights', description: 'One-way, round-trip & multi-city' },
  { id: 'stays_packages', title: 'Hotels & Packages', description: 'Hotels, holidays & all-inclusive resorts' },
  { id: 'visas', title: 'Visa & OCI Guidance', description: 'Canada, India e-Visa, OCI & US Visa' },
  { id: 'insurance', title: 'Travel Insurance', description: 'Super Visa, medical & trip cancellation' },
  { id: 'corporate_groups', title: 'Groups & Corporate', description: 'Corporate travel, weddings & groups' },
  { id: 'car_deals', title: 'Cars & Deals', description: 'Car rentals & special seasonal offers' },
  { id: 'manage_support', title: 'Manage Booking', description: 'Changes, refunds, seats, baggage & check-in' },
];

export const TRAVEL_SERVICE_CATALOG: readonly TravelServiceModuleConfig[] = [
  // Flights
  {
    id: 'one_way_flight',
    category: 'flights',
    label: 'One-Way Flights',
    shortLabel: 'One-Way Flight',
    description: 'Search and quote single-direction flights with Canada & India routes.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['origin', 'destination', 'departureDate', 'passengers'],
    flowCategory: 'flight',
  },
  {
    id: 'round_trip_flight',
    category: 'flights',
    label: 'Round-Trip Flights',
    shortLabel: 'Round-Trip Flight',
    description: 'Return flight search with flexible dates and passport checks.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['origin', 'destination', 'departureDate', 'returnDate', 'passengers'],
    flowCategory: 'flight',
  },
  {
    id: 'multi_city_flight',
    category: 'flights',
    label: 'Multi-City Flights',
    shortLabel: 'Multi-City Flight',
    description: 'Repeatable multi-leg flight itinerary validation and quoting.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['multiCitySegments', 'passengers'],
    flowCategory: 'flight',
  },
  // Hotels & Packages
  {
    id: 'hotel_reservation',
    category: 'stays_packages',
    label: 'Hotel Reservations',
    shortLabel: 'Hotel Booking',
    description: 'City & airport hotels in CAD with check-in/out validation.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['destination', 'checkInDate', 'checkOutDate', 'passengers'],
    flowCategory: 'stay',
  },
  {
    id: 'holiday_package',
    category: 'stays_packages',
    label: 'Holiday Packages',
    shortLabel: 'Holiday Package',
    description: 'Bundled flight + hotel vacation packages in CAD.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['origin', 'destination', 'departureDate', 'returnDate', 'passengers'],
    flowCategory: 'stay',
  },
  {
    id: 'all_inclusive_resort',
    category: 'stays_packages',
    label: 'All-Inclusive Resorts',
    shortLabel: 'All-Inclusive Resort',
    description: 'Mexico, Caribbean & resort packages departing Canada.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['origin', 'destination', 'checkInDate', 'checkOutDate', 'passengers'],
    flowCategory: 'stay',
  },
  // Visa Guidance
  {
    id: 'canada_visitor_visa',
    category: 'visas',
    label: 'Canada Visitor Visa Guidance',
    shortLabel: 'Canada Visitor Visa',
    description: 'General document checklist & timeline guidance (not legal advice).',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    isGuidanceOnly: true,
    requiredSlots: ['citizenshipCountry', 'departureDate'],
    flowCategory: 'visa',
  },
  {
    id: 'india_evisa',
    category: 'visas',
    label: 'India e-Visa Guidance',
    shortLabel: 'India e-Visa',
    description: 'Checklist for Canadian citizens visiting India on e-Tourist/e-Medical Visa.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    isGuidanceOnly: true,
    requiredSlots: ['citizenshipCountry', 'departureDate', 'passportExpiryDate'],
    flowCategory: 'visa',
  },
  {
    id: 'oci_application',
    category: 'visas',
    label: 'OCI Application Guidance',
    shortLabel: 'OCI Guidance',
    description: 'Document preparation checklist & status links for OCI applications.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    isGuidanceOnly: true,
    requiredSlots: ['citizenshipCountry'],
    flowCategory: 'visa',
  },
  {
    id: 'canada_super_visa',
    category: 'visas',
    label: 'Canada Super Visa Guidance',
    shortLabel: 'Canada Super Visa',
    description: 'Parent & grandparent Super Visa checklist + $100k insurance reminder.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    isGuidanceOnly: true,
    requiredSlots: ['citizenshipCountry', 'departureDate'],
    flowCategory: 'visa',
  },
  {
    id: 'us_visa',
    category: 'visas',
    label: 'US Visa Guidance',
    shortLabel: 'US B1/B2 Visa',
    description: 'General US visitor visa preparation checklist and appointment steps.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    isGuidanceOnly: true,
    requiredSlots: ['citizenshipCountry', 'departureDate'],
    flowCategory: 'visa',
  },
  // Insurance
  {
    id: 'super_visa_insurance',
    category: 'insurance',
    label: 'Super Visa Insurance',
    shortLabel: 'Super Visa Insurance',
    description: '365-day $100,000+ CAD medical coverage quotes with DOB validation.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['dateOfBirth', 'coverageStartDate', 'coverageEndDate'],
    flowCategory: 'insurance',
  },
  {
    id: 'travel_medical_insurance',
    category: 'insurance',
    label: 'Travel Medical Insurance',
    shortLabel: 'Travel Medical Ins.',
    description: 'Emergency medical coverage for trips abroad or visiting Canada.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['dateOfBirth', 'coverageStartDate', 'coverageEndDate', 'destination'],
    flowCategory: 'insurance',
  },
  {
    id: 'trip_cancellation_insurance',
    category: 'insurance',
    label: 'Trip Cancellation & Interruption Insurance',
    shortLabel: 'Trip Cancellation',
    description: 'Non-refundable trip protection quotes in CAD.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['dateOfBirth', 'coverageStartDate', 'coverageEndDate'],
    flowCategory: 'insurance',
  },
  {
    id: 'visitor_visa_insurance',
    category: 'insurance',
    label: 'Visitor Visa Insurance',
    shortLabel: 'Visitor Insurance',
    description: 'Visitors to Canada medical insurance plans in CAD.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['dateOfBirth', 'coverageStartDate', 'coverageEndDate'],
    flowCategory: 'insurance',
  },
  // Corporate, Weddings, Groups
  {
    id: 'corporate_booking',
    category: 'corporate_groups',
    label: 'Corporate Bookings',
    shortLabel: 'Corporate Travel',
    description: 'Business travel invoicing, GST/HST receipts, and priority changes.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['companyName', 'origin', 'destination', 'departureDate'],
    flowCategory: 'flight',
  },
  {
    id: 'destination_wedding',
    category: 'corporate_groups',
    label: 'Destination Weddings',
    shortLabel: 'Destination Wedding',
    description: 'Group room blocks, resort buyouts & guest flight coordination.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['destination', 'checkInDate', 'checkOutDate', 'passengers'],
    flowCategory: 'stay',
  },
  {
    id: 'group_booking',
    category: 'corporate_groups',
    label: 'Group Bookings',
    shortLabel: 'Group Booking',
    description: '10+ passenger family, religious, or tour group fares.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['origin', 'destination', 'departureDate', 'passengers'],
    flowCategory: 'flight',
  },
  // Car & Deals
  {
    id: 'car_rental',
    category: 'car_deals',
    label: 'Car Rental',
    shortLabel: 'Car Rental',
    description: 'Airport and city car rentals with pickup/drop-off date checks.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['destination', 'pickupDate', 'dropOffDate'],
    flowCategory: 'stay',
  },
  {
    id: 'travel_deals',
    category: 'car_deals',
    label: 'Travel Deals',
    shortLabel: 'Travel Deals',
    description: 'Featured seasonal fares & resort deals curated in CAD.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiredSlots: ['origin'],
    flowCategory: 'flight',
  },
  // Existing Booking & Support
  {
    id: 'manage_booking',
    category: 'manage_support',
    label: 'Existing Booking Management',
    shortLabel: 'Manage Booking',
    description: 'View itinerary, PNR, and e-ticket after identity verification.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName'],
    flowCategory: 'support',
  },
  {
    id: 'flight_change',
    category: 'manage_support',
    label: 'Flight Changes',
    shortLabel: 'Flight Change',
    description: 'Request date/flight rebooking quote with fare difference.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName', 'departureDate'],
    flowCategory: 'support',
  },
  {
    id: 'booking_cancellation',
    category: 'manage_support',
    label: 'Booking Cancellation',
    shortLabel: 'Cancel Booking',
    description: 'Review refund penalty & explicitly authorize cancellation.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName'],
    flowCategory: 'support',
  },
  {
    id: 'refund_tracking',
    category: 'manage_support',
    label: 'Refund Tracking',
    shortLabel: 'Refund Status',
    description: 'Check CAD refund processing timeline & transaction reference.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName'],
    flowCategory: 'support',
  },
  {
    id: 'extra_baggage',
    category: 'manage_support',
    label: 'Extra Baggage',
    shortLabel: 'Extra Baggage',
    description: 'Add checked bags to an existing verified flight booking.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName', 'baggagePieces'],
    flowCategory: 'support',
  },
  {
    id: 'seat_selection',
    category: 'manage_support',
    label: 'Seat Selection',
    shortLabel: 'Seat Selection',
    description: 'Select window, aisle, or extra-legroom seats in CAD.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName', 'seatPreference'],
    flowCategory: 'support',
  },
  {
    id: 'online_checkin',
    category: 'manage_support',
    label: 'Online Check-in',
    shortLabel: 'Online Check-in',
    description: 'Boarding pass assistance & direct airline check-in link.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName'],
    flowCategory: 'support',
  },
  {
    id: 'application_status',
    category: 'manage_support',
    label: 'Application Status Tracking',
    shortLabel: 'App Status',
    description: 'Track visa checklist / insurance policy issuance status.',
    enabled: true,
    demoEnabled: true,
    liveBookingEnabled: false,
    requiresIdentityVerification: true,
    requiredSlots: ['bookingReference', 'lastName'],
    flowCategory: 'support',
  },
];

const SERVICE_MAP = new Map<TravelServiceId, TravelServiceModuleConfig>(
  TRAVEL_SERVICE_CATALOG.map((item) => [item.id, item]),
);

export function getServiceModule(serviceId: TravelServiceId): TravelServiceModuleConfig {
  const found = SERVICE_MAP.get(serviceId);
  if (!found) {
    throw new Error(`Unknown Guruji Travel service module: ${serviceId}`);
  }
  return found;
}

export function listServicesByCategory(category: TravelCategory): TravelServiceModuleConfig[] {
  return TRAVEL_SERVICE_CATALOG.filter((s) => s.category === category);
}

export function buildDefaultServiceModuleFlags(): TravelWorkspaceConfig['serviceModules'] {
  const entries = TRAVEL_SERVICE_CATALOG.map((svc) => [
    svc.id,
    {
      enabled: svc.enabled,
      demoEnabled: svc.demoEnabled,
      liveBookingEnabled: svc.liveBookingEnabled,
    },
  ]);
  return Object.fromEntries(entries) as TravelWorkspaceConfig['serviceModules'];
}

export function isServiceOperational(
  workspace: TravelWorkspaceConfig,
  serviceId: TravelServiceId,
): { allowed: boolean; mode: 'live' | 'demo' | 'disabled'; reason?: string } {
  if (!workspace.enabled) {
    return { allowed: false, mode: 'disabled', reason: 'Guruji Travel workspace is disabled.' };
  }
  const flag = workspace.serviceModules[serviceId];
  if (!flag || !flag.enabled) {
    return { allowed: false, mode: 'disabled', reason: `Module ${serviceId} is currently disabled.` };
  }
  if (workspace.demoMode) {
    return flag.demoEnabled
      ? { allowed: true, mode: 'demo' }
      : { allowed: false, mode: 'disabled', reason: `Demo mode disabled for ${serviceId}.` };
  }
  if (!flag.liveBookingEnabled) {
    return {
      allowed: false,
      mode: 'disabled',
      reason: `Production live sales for ${serviceId} require verified supplier credentials & commercial approval.`,
    };
  }
  return { allowed: true, mode: 'live' };
}

/**
 * Verified business details retrieved from https://www.gurujitravel.ca/.
 * Used strictly as ground-truth context; pricing and live availability are
 * never fabricated from static copy.
 */
export const VERIFIED_GURUJI_WEBSITE_PROFILE = {
  brandName: 'Guruji Travel',
  websiteUrl: 'https://www.gurujitravel.ca/',
  officeAddress: '#Unit 103, 9271 34 Avenue, Edmonton, Alberta, T6E 5T5, Canada',
  phone: '+1 (780) 263-2221',
  email: 'info@gurujitravel.ca',
  verifiedOfferings: [
    'Flight booking assistance (India–Canada and global airfares)',
    'Custom holiday and vacation tour packages',
    'Visa assistance and travel consultancy',
    'Worldwide hotel accommodations',
    'Corporate travel bookings',
    'Destination wedding & group travel coordination',
  ],
} as const;

export interface ServiceRegistrySeed {
  serviceKey: string;
  title: string;
  category: string;
  description: string;
  verified: boolean;
  provisional: boolean;
  enabled: boolean;
}

/**
 * Editable tenant service registry distinguishing website-verified offerings
 * from provisional aggregator categories awaiting explicit owner review.
 */
export const DEFAULT_SERVICE_REGISTRY: readonly ServiceRegistrySeed[] = [
  {
    serviceKey: 'flight_ticket',
    title: 'Flight Tickets',
    category: 'Flights',
    description: 'India–Canada and international airfare enquiries (custom quoted by our team).',
    verified: true,
    provisional: false,
    enabled: true,
  },
  {
    serviceKey: 'holiday_package',
    title: 'Holiday Packages',
    category: 'Packages',
    description: 'Custom holiday and vacation tour packages.',
    verified: true,
    provisional: false,
    enabled: true,
  },
  {
    serviceKey: 'hotel_enquiry',
    title: 'Hotel Enquiries',
    category: 'Stays',
    description: 'Worldwide hotel reservations and stay options.',
    verified: true,
    provisional: false,
    enabled: true,
  },
  {
    serviceKey: 'visa_assistance',
    title: 'Visa Assistance',
    category: 'Visas',
    description: 'General travel visa guidance and consultancy.',
    verified: true,
    provisional: false,
    enabled: true,
  },
  {
    serviceKey: 'corporate_wedding_travel',
    title: 'Corporate & Wedding Travel',
    category: 'Groups',
    description: 'Corporate bookings and destination wedding travel coordination.',
    verified: true,
    provisional: false,
    enabled: true,
  },
  {
    serviceKey: 'india_travel',
    title: 'India Travel',
    category: 'Regional (Provisional)',
    description: 'Dedicated India travel itineraries and family visit trips.',
    verified: false,
    provisional: true,
    enabled: true,
  },
  {
    serviceKey: 'international_travel',
    title: 'International Travel',
    category: 'Global (Provisional)',
    description: 'Global multi-country routes and vacation requests.',
    verified: false,
    provisional: true,
    enabled: true,
  },
  {
    serviceKey: 'customized_tour',
    title: 'Customized Tours',
    category: 'Tours (Provisional)',
    description: 'Tailor-made travel itineraries built on request.',
    verified: false,
    provisional: true,
    enabled: true,
  },
  {
    serviceKey: 'existing_booking_support',
    title: 'Existing Booking Support',
    category: 'Support (Provisional)',
    description: 'Date changes, cancellations, refunds, and itinerary help.',
    verified: false,
    provisional: true,
    enabled: true,
  },
  {
    serviceKey: 'general_travel_enquiry',
    title: 'General Travel Enquiries',
    category: 'General (Provisional)',
    description: 'Open-ended travel questions routed directly to the owner.',
    verified: false,
    provisional: true,
    enabled: true,
  },
];

