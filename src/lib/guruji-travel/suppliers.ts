import type {
  BookingConfirmation,
  SupplierOffer,
  TravelCollectedSlots,
  TravelServiceId,
} from './types';
import { formatCad } from './i18n';

export type SupplierDomain =
  | 'flight_gds'
  | 'accommodation'
  | 'car_rental'
  | 'insurance'
  | 'holiday_package'
  | 'activities';

export interface SupplierHealthStatus {
  domain: SupplierDomain;
  adapterName: string;
  mode: 'demo_sandbox' | 'live_verified' | 'live_disabled';
  healthy: boolean;
  latencyMs: number;
  lastCheckedAt: string;
  note: string;
}

export interface SupplierSearchInput {
  serviceType: TravelServiceId;
  slots: TravelCollectedSlots;
  demoMode: boolean;
  liveBookingEnabled: boolean;
  simulateTimeout?: boolean;
  simulateFailure?: boolean;
}

export interface SupplierAdapter {
  readonly domain: SupplierDomain;
  readonly adapterName: string;
  search(input: SupplierSearchInput): Promise<SupplierOffer[]>;
  availability(offerId: string, demoMode: boolean): Promise<{ available: boolean; seatsOrUnits: number }>;
  quote(offer: SupplierOffer): Promise<SupplierOffer>;
  revalidate(offer: SupplierOffer, now?: Date): Promise<{ valid: boolean; reason?: string; offer: SupplierOffer }>;
  createBooking(args: {
    offer: SupplierOffer;
    slots: TravelCollectedSlots;
    simulatePartialFailure?: boolean;
    simulateSupplierFailure?: boolean;
  }): Promise<BookingConfirmation>;
  retrieveBooking(bookingReference: string, existing?: BookingConfirmation | null): Promise<BookingConfirmation | null>;
  amendBooking(bookingReference: string, patch: Partial<TravelCollectedSlots>, existing: BookingConfirmation): Promise<BookingConfirmation>;
  cancelBooking(bookingReference: string, existing: BookingConfirmation): Promise<{ booking: BookingConfirmation; refundCents: number }>;
  refundBooking(bookingReference: string, amountCents: number): Promise<{ refunded: boolean; refundId: string; amountCents: number }>;
}

const DEMO_BOOKING_STORE = new Map<string, BookingConfirmation>();

export function seedDemoBookingRecord(record: BookingConfirmation): void {
  DEMO_BOOKING_STORE.set(record.bookingReference.toUpperCase(), record);
}

// Seed realistic sample bookings so Manage Booking / Flight Change / Cancel / Refund
// can be demonstrated immediately without touching any external database.
seedDemoBookingRecord({
  bookingReference: 'GJT-1001',
  supplierCode: 'DEMO-AMADEUS-GDS',
  supplierPnr: 'DEMO-PNR-8K2M',
  ticketNumber: 'DEMO-014-99881122',
  isDemo: true,
  state: 'confirmed',
  summary: '[DEMO] Air Canada Round-Trip Toronto (YYZ) -> Delhi (DEL), 2027-03-15 to 2027-04-05',
  totalCents: 164500,
  currency: 'CAD',
  details: {
    lastName: 'Sharma',
    dateOfBirth: '1965-08-12',
    origin: 'YYZ',
    destination: 'DEL',
    departureDate: '2027-03-15',
    returnDate: '2027-04-05',
    baggageIncluded: '1 x 23kg',
    seat: '24A',
    checkInUrl: 'https://www.aircanada.com/checkin',
  },
});

seedDemoBookingRecord({
  bookingReference: 'GJT-2040',
  supplierCode: 'DEMO-SUPERVISA-INS',
  supplierPnr: 'DEMO-POL-SV991',
  ticketNumber: 'DEMO-INS-365-2040',
  isDemo: true,
  state: 'confirmed',
  summary: '[DEMO] Super Visa $100,000 Medical Insurance (365 Days)',
  totalCents: 189000,
  currency: 'CAD',
  details: {
    lastName: 'Gill',
    dateOfBirth: '1958-11-03',
    coverageAmountCad: 100000,
    applicationStatus: 'Policy Issued (Demo)',
  },
});

export function domainForService(serviceType: TravelServiceId): SupplierDomain {
  if (serviceType.includes('insurance')) return 'insurance';
  if (serviceType === 'car_rental') return 'car_rental';
  if (serviceType === 'hotel_reservation') return 'accommodation';
  if (serviceType === 'holiday_package' || serviceType === 'all_inclusive_resort' || serviceType === 'destination_wedding') {
    return 'holiday_package';
  }
  return 'flight_gds';
}

function buildOfferPricing(
  baseFareCents: number,
  feesCents: number,
  taxRate: number,
): { baseFareCents: number; feesCents: number; taxesCents: number; totalCents: number } {
  const taxesCents = Math.round((baseFareCents + feesCents) * taxRate);
  return {
    baseFareCents,
    feesCents,
    taxesCents,
    totalCents: baseFareCents + feesCents + taxesCents,
  };
}

function buildDemoOffers(input: SupplierSearchInput): SupplierOffer[] {
  const pax = Math.max(1, input.slots.passengers ?? 1);
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  const origin = (input.slots.origin || 'Toronto YYZ').toUpperCase();
  const destination = (input.slots.destination || 'Delhi DEL').toUpperCase();

  switch (input.serviceType) {
    case 'one_way_flight':
    case 'round_trip_flight':
    case 'multi_city_flight':
    case 'corporate_booking':
    case 'group_booking':
    case 'travel_deals': {
      const multiplier = input.serviceType === 'round_trip_flight' ? 1.72 : input.serviceType === 'multi_city_flight' ? 1.95 : 1;
      const p1 = buildOfferPricing(Math.round(89000 * multiplier * pax), 4500 * pax, 0.13);
      const p2 = buildOfferPricing(Math.round(78000 * multiplier * pax), 4500 * pax, 0.13);
      return [
        {
          offerId: `demo-${input.serviceType}-ac-${pax}`,
          supplierCode: 'DEMO-GDS-AC',
          serviceType: input.serviceType,
          title: `[DEMO] Air Canada / Star Alliance — ${origin} → ${destination}`,
          subtitle: `${input.slots.departureDate || 'Flexible'}${input.slots.returnDate ? ` to ${input.slots.returnDate}` : ''} • ${pax} pax • ${formatCad(p1.totalCents)}`,
          isDemo: true,
          currency: 'CAD',
          ...p1,
          cancellationTerms: '24h free void; $200 CAD airline change fee + fare difference after ticketing (Demo terms).',
          expiresAt,
          metadata: { carrier: 'Air Canada', segments: input.slots.multiCitySegments ?? [] },
        },
        {
          offerId: `demo-${input.serviceType}-ai-${pax}`,
          supplierCode: 'DEMO-GDS-AI',
          serviceType: input.serviceType,
          title: `[DEMO] Air India Non-Stop / Direct — ${origin} → ${destination}`,
          subtitle: `${input.slots.departureDate || 'Flexible'}${input.slots.returnDate ? ` to ${input.slots.returnDate}` : ''} • 2x23kg bags • ${formatCad(p2.totalCents)}`,
          isDemo: true,
          currency: 'CAD',
          ...p2,
          cancellationTerms: 'Refundable minus $250 CAD cancellation fee before departure (Demo terms).',
          expiresAt,
          metadata: { carrier: 'Air India', baggage: '2x23kg' },
        },
      ];
    }

    case 'hotel_reservation':
    case 'holiday_package':
    case 'all_inclusive_resort':
    case 'destination_wedding': {
      const base = input.serviceType === 'hotel_reservation' ? 42000 : 149000;
      const p = buildOfferPricing(base * pax, 3500, 0.13);
      return [
        {
          offerId: `demo-${input.serviceType}-res-1`,
          supplierCode: 'DEMO-BEDBANK-SUN',
          serviceType: input.serviceType,
          title: `[DEMO] ${input.serviceType === 'all_inclusive_resort' ? 'Riu / Hyatt Ziva All-Inclusive' : '4-Star Central Hotel & Stay'} — ${destination}`,
          subtitle: `${input.slots.checkInDate || input.slots.departureDate || 'Dates TBD'} to ${input.slots.checkOutDate || input.slots.returnDate || 'TBD'} • ${formatCad(p.totalCents)}`,
          isDemo: true,
          currency: 'CAD',
          ...p,
          cancellationTerms: 'Free cancellation up to 7 days prior to check-in; 1 night penalty inside 7 days (Demo terms).',
          expiresAt,
          metadata: { board: input.serviceType === 'all_inclusive_resort' ? 'All-Inclusive' : 'Breakfast Included' },
        },
      ];
    }

    case 'car_rental': {
      const p = buildOfferPricing(24000, 2500, 0.13);
      return [
        {
          offerId: 'demo-car-suv-1',
          supplierCode: 'DEMO-CAR-ENTERPRISE',
          serviceType: 'car_rental',
          title: `[DEMO] Midsize SUV Unlimited KM — ${destination}`,
          subtitle: `${input.slots.pickupDate || 'TBD'} to ${input.slots.dropOffDate || 'TBD'} • ${formatCad(p.totalCents)}`,
          isDemo: true,
          currency: 'CAD',
          ...p,
          cancellationTerms: 'Free cancellation up to 24 hours before pickup (Demo terms).',
          expiresAt,
          metadata: { vehicleClass: 'IFAR Midsize SUV' },
        },
      ];
    }

    case 'super_visa_insurance':
    case 'travel_medical_insurance':
    case 'trip_cancellation_insurance':
    case 'visitor_visa_insurance': {
      const base = input.serviceType === 'super_visa_insurance' ? 175000 : 28500;
      const p = buildOfferPricing(base, 0, 0);
      return [
        {
          offerId: `demo-${input.serviceType}-manulife`,
          supplierCode: 'DEMO-INS-CAN',
          serviceType: input.serviceType,
          title: `[DEMO] Canadian ${input.serviceType.replace(/_/g, ' ')} ($100,000 CAD)`,
          subtitle: `${input.slots.coverageStartDate || 'TBD'} to ${input.slots.coverageEndDate || 'TBD'} • Zero Deductible • ${formatCad(p.totalCents)}`,
          isDemo: true,
          currency: 'CAD',
          ...p,
          cancellationTerms: '100% refundable prior to effective date if visa is refused (proof required, Demo terms).',
          expiresAt,
          metadata: { coverageCad: 100000, dob: input.slots.dateOfBirth },
        },
      ];
    }

    default: {
      const p = buildOfferPricing(5000, 0, 0.13);
      return [
        {
          offerId: `demo-${input.serviceType}-service`,
          supplierCode: 'DEMO-GURUJI-DESK',
          serviceType: input.serviceType,
          title: `[DEMO] Guruji Travel Assisted Service — ${input.serviceType.replace(/_/g, ' ')}`,
          subtitle: `Transparent CAD service fee quote: ${formatCad(p.totalCents)}`,
          isDemo: true,
          currency: 'CAD',
          ...p,
          cancellationTerms: 'Service fee refundable if cancelled before submission/ticketing (Demo terms).',
          expiresAt,
          metadata: {},
        },
      ];
    }
  }
}

export class SandboxTravelSupplierAdapter implements SupplierAdapter {
  readonly domain: SupplierDomain;
  readonly adapterName: string;

  constructor(domain: SupplierDomain) {
    this.domain = domain;
    this.adapterName = `GurujiDemoAdapter(${domain})`;
  }

  async search(input: SupplierSearchInput): Promise<SupplierOffer[]> {
    if (input.simulateTimeout) {
      throw new Error(`SUPPLIER_TIMEOUT: ${this.adapterName} timed out after 8000ms.`);
    }
    if (input.simulateFailure) {
      throw new Error(`SUPPLIER_ERROR: ${this.adapterName} returned HTTP 503.`);
    }
    // Never invent live inventory: reject non-demo search unless live supplier adapter verified.
    if (!input.demoMode && !input.liveBookingEnabled) {
      throw new Error(
        `LIVE_SUPPLIER_NOT_VERIFIED: Real supplier credentials, permissions, and commercial agreements are not verified for ${input.serviceType}.`,
      );
    }
    return buildDemoOffers(input);
  }

  async availability(offerId: string, demoMode: boolean) {
    if (!demoMode) return { available: false, seatsOrUnits: 0 };
    return { available: offerId.startsWith('demo-'), seatsOrUnits: 6 };
  }

  async quote(offer: SupplierOffer): Promise<SupplierOffer> {
    return offer;
  }

  async revalidate(offer: SupplierOffer, now: Date = new Date()) {
    const expired = new Date(offer.expiresAt).getTime() <= now.getTime();
    if (expired) {
      return { valid: false, reason: 'Quote has expired. Please refresh fares before payment.', offer };
    }
    return { valid: true, offer };
  }

  async createBooking(args: {
    offer: SupplierOffer;
    slots: TravelCollectedSlots;
    simulatePartialFailure?: boolean;
    simulateSupplierFailure?: boolean;
  }): Promise<BookingConfirmation> {
    if (args.simulateSupplierFailure) {
      throw new Error('SUPPLIER_BOOKING_FAILED: Airline GDS could not issue ticket.');
    }
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const bookingReference = `GJT-${suffix}`;
    if (args.simulatePartialFailure) {
      const partial: BookingConfirmation = {
        bookingReference,
        supplierCode: args.offer.supplierCode,
        supplierPnr: `DEMO-PARTIAL-${suffix}`,
        ticketNumber: '',
        isDemo: true,
        state: 'partial_failure',
        summary: `[DEMO PARTIAL FAILURE] Flight segment held but hotel/insurance confirmation failed for ${args.offer.title}.`,
        totalCents: args.offer.totalCents,
        currency: 'CAD',
        details: { slots: args.slots, requiresManualReconcile: true },
      };
      DEMO_BOOKING_STORE.set(bookingReference, partial);
      return partial;
    }

    const record: BookingConfirmation = {
      bookingReference,
      supplierCode: args.offer.supplierCode,
      supplierPnr: `DEMO-PNR-${suffix}`,
      ticketNumber: `DEMO-TKT-${Date.now().toString().slice(-6)}-${suffix}`,
      isDemo: args.offer.isDemo,
      state: 'confirmed',
      summary: `[DEMO - NOT A VALID TRAVEL DOCUMENT] ${args.offer.title}`,
      totalCents: args.offer.totalCents,
      currency: 'CAD',
      details: {
        lastName: args.slots.lastName || 'Traveller',
        dateOfBirth: args.slots.dateOfBirth || null,
        slots: args.slots,
      },
    };
    DEMO_BOOKING_STORE.set(bookingReference, record);
    return record;
  }

  async retrieveBooking(bookingReference: string, existing?: BookingConfirmation | null): Promise<BookingConfirmation | null> {
    if (existing) return existing;
    return DEMO_BOOKING_STORE.get(bookingReference.trim().toUpperCase()) ?? null;
  }

  async amendBooking(
    bookingReference: string,
    patch: Partial<TravelCollectedSlots>,
    existing: BookingConfirmation,
  ): Promise<BookingConfirmation> {
    const updated: BookingConfirmation = {
      ...existing,
      state: 'amended',
      details: {
        ...existing.details,
        amendedAt: new Date().toISOString(),
        patch,
      },
    };
    DEMO_BOOKING_STORE.set(bookingReference.trim().toUpperCase(), updated);
    return updated;
  }

  async cancelBooking(
    bookingReference: string,
    existing: BookingConfirmation,
  ): Promise<{ booking: BookingConfirmation; refundCents: number }> {
    const penaltyCents = Math.min(existing.totalCents, 20000);
    const refundCents = Math.max(0, existing.totalCents - penaltyCents);
    const updated: BookingConfirmation = {
      ...existing,
      state: 'cancelled',
      details: { ...existing.details, cancelledAt: new Date().toISOString(), penaltyCents, refundCents },
    };
    DEMO_BOOKING_STORE.set(bookingReference.trim().toUpperCase(), updated);
    return { booking: updated, refundCents };
  }

  async refundBooking(bookingReference: string, amountCents: number) {
    return {
      refunded: true,
      refundId: `DEMO-REF-${bookingReference}-${Date.now().toString().slice(-4)}`,
      amountCents,
    };
  }
}

export function getSupplierAdapter(serviceType: TravelServiceId): SupplierAdapter {
  return new SandboxTravelSupplierAdapter(domainForService(serviceType));
}

export function getSupplierHealthSnapshot(demoMode: boolean): SupplierHealthStatus[] {
  const now = new Date().toISOString();
  const domains: SupplierDomain[] = [
    'flight_gds',
    'accommodation',
    'car_rental',
    'insurance',
    'holiday_package',
    'activities',
  ];
  return domains.map((domain) => ({
    domain,
    adapterName: `GurujiAdapter(${domain})`,
    mode: demoMode ? 'demo_sandbox' : 'live_disabled',
    healthy: true,
    latencyMs: demoMode ? 42 : 0,
    lastCheckedAt: now,
    note: demoMode
      ? 'Sandbox inventory active — all quotes & tickets labeled [DEMO].'
      : 'Live supplier credentials not yet verified; real booking disabled.',
  }));
}
