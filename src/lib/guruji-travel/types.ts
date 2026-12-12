/**
 * Core domain types for the isolated Guruji Travel WhatsApp booking platform.
 * Scoped strictly to accounts with an enabled `travel_workspaces` record
 * (provisioned for avadhbajaj02@gmail.com / +917282316090).
 */

export type TravelLanguage = 'en' | 'hi' | 'pa' | 'hinglish' | 'roman_pa';

export type TravelServiceId =
  | 'one_way_flight'
  | 'round_trip_flight'
  | 'multi_city_flight'
  | 'hotel_reservation'
  | 'holiday_package'
  | 'all_inclusive_resort'
  | 'canada_visitor_visa'
  | 'india_evisa'
  | 'oci_application'
  | 'canada_super_visa'
  | 'us_visa'
  | 'super_visa_insurance'
  | 'travel_medical_insurance'
  | 'trip_cancellation_insurance'
  | 'visitor_visa_insurance'
  | 'corporate_booking'
  | 'destination_wedding'
  | 'group_booking'
  | 'car_rental'
  | 'travel_deals'
  | 'manage_booking'
  | 'flight_change'
  | 'booking_cancellation'
  | 'refund_tracking'
  | 'extra_baggage'
  | 'seat_selection'
  | 'online_checkin'
  | 'application_status';

export type TravelCategory =
  | 'flights'
  | 'stays_packages'
  | 'visas'
  | 'insurance'
  | 'corporate_groups'
  | 'car_deals'
  | 'manage_support';

export interface TravelServiceModuleConfig {
  id: TravelServiceId;
  category: TravelCategory;
  label: string;
  shortLabel: string;
  description: string;
  enabled: boolean;
  demoEnabled: boolean;
  liveBookingEnabled: boolean;
  requiresIdentityVerification?: boolean;
  isGuidanceOnly?: boolean;
  requiredSlots: readonly string[];
  flowCategory: 'flight' | 'stay' | 'visa' | 'insurance' | 'support';
}

export interface TravelWorkspaceConfig {
  accountId: string;
  brandName: string;
  websiteUrl: string;
  ownerEmail: string;
  whatsappNumber: string;
  defaultCurrency: 'CAD';
  defaultTimezone: string;
  enabled: boolean;
  demoMode: boolean;
  leadCaptureOnly?: boolean;
  phase2QuotingEnabled?: boolean;
  voiceRepliesEnabled: boolean;
  supportedLanguages: readonly TravelLanguage[];
  serviceModules: Record<TravelServiceId, { enabled: boolean; demoEnabled: boolean; liveBookingEnabled: boolean }>;
  retentionDays: number;
  caslConsentRequired: boolean;
}

export type TravelLeadLifecycle =
  | 'NEW_CONVERSATION'
  | 'REQUIREMENT_RECEIVED'
  | 'QUALIFIED'
  | 'AWAITING_QUOTATION'
  | 'QUOTATION_SENT'
  | 'CUSTOMER_INTERESTED'
  | 'QUOTE_ACCEPTED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_RECEIVED'
  | 'BOOKING_CONFIRMED'
  | 'COMPLETED'
  | 'LOST'
  | 'CANCELLED';

export type TravelLeadPriority = 'URGENT' | 'HOT' | 'NORMAL' | 'GENERAL';

export type TravelReceivedVia = 'text' | 'voice' | 'flow' | 'button' | 'list';

export interface MetaReferralContext {
  sourceId?: string | null;
  sourceType?: string | null;
  sourceUrl?: string | null;
  headline?: string | null;
  body?: string | null;
  ctwaClid?: string | null;
  firstContactAt?: string | null;
  touchpoints?: Array<{
    sourceId?: string | null;
    sourceType?: string | null;
    headline?: string | null;
    ctwaClid?: string | null;
    timestamp: string;
  }>;
}

export interface TravelCampaignRoute {
  id?: string;
  sourceId?: string | null;
  campaignName: string;
  headlinePattern?: string | null;
  defaultService: string;
  defaultIntent: string;
  defaultRoute?: string | null;
  active: boolean;
}

export interface StructuredTravelRequirement {
  intent: string;
  service: string;
  origin: string | null;
  origin_airport_code?: string | null;
  destination: string | null;
  destination_airport_code?: string | null;
  travel_period: string | null;
  travel_date: string | null;
  travellers?: string | null;
  urgency: 'urgent' | 'hot' | 'normal' | 'general';
  customer_requirement: string;
  additional_information: string | null;
  language: TravelLanguage;
  existing_booking_reference: string | null;
  requires_owner_action: boolean;
  confidence: number;
}

export interface TravelFollowupRecord {
  id: string;
  account_id: string;
  lead_id: string;
  lead_code?: string | null;
  contact_id?: string | null;
  conversation_id?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  language: string;
  route_label?: string | null;
  followup_message: string;
  status: 'pending' | 'sent' | 'completed' | 'cancelled' | 'failed';
  scheduled_for: string;
  owner_notified: boolean;
  whatsapp_message_id?: string | null;
  error_message?: string | null;
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TravelOwnerNotificationSettings {
  ownerName: string;
  ownerWhatsappNumber: string;
  notificationSenderPhoneNumberId?: string | null;
  notificationLanguage: 'en' | 'hi' | 'pa';
  notificationTemplateName?: string | null;
  notifyUrgentOnly: boolean;
  batchNotifications: boolean;
  followupEnabled: boolean;
  followupDelayMinutes: number;
  sttProvider: 'sarvam' | 'deepgram' | 'meta_muse' | 'openai' | 'whisper_local';
  sttModel: string;
  sttFallbackProvider: 'deepgram' | 'meta_muse' | 'openai' | 'sarvam' | 'none';
  aiModel: string;
  privacyNoticeEnabled: boolean;
  maxAudioRetentionHours: number;
  enquiryFlowId?: string | null;
  enquiryFlowMode?: 'draft' | 'published';
}

export interface MultiCitySegment {
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
}

export interface TravelCollectedSlots {
  origin?: string;
  destination?: string;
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
  flexibleDays?: number;
  passengers?: number;
  adults?: number;
  children?: number;
  cabinClass?: 'economy' | 'premium_economy' | 'business' | 'first';
  multiCitySegments?: MultiCitySegment[];
  citizenshipCountry?: string;
  bookingReference?: string;
  lastName?: string;
  baggagePieces?: number;
  seatPreference?: 'window' | 'aisle' | 'extra_legroom';
  companyName?: string;
  notes?: string;
  pendingAmbiguousDate?: {
    field: keyof TravelCollectedSlots;
    rawInput: string;
    candidates: [string, string];
  };
}

export type ConversationStage =
  | 'greeting'
  | 'service_selected'
  | 'collecting_slots'
  | 'confirming_date'
  | 'quote_presented'
  | 'awaiting_payment_authorization'
  | 'payment_pending'
  | 'confirmed'
  | 'post_booking_support'
  | 'handed_off'
  | 'opted_out';

export interface TravelSessionState {
  accountId: string;
  contactId: string;
  conversationId: string;
  leadId?: string;
  language: TravelLanguage;
  serviceType?: TravelServiceId;
  stage: ConversationStage;
  slots: TravelCollectedSlots;
  history: Array<{
    stage: ConversationStage;
    serviceType?: TravelServiceId;
    slots: TravelCollectedSlots;
  }>;
  activeQuoteId?: string;
  activeBookingRef?: string;
  verifiedBookingRef?: string;
  consentMarketing: boolean;
  optedOut: boolean;
  sourceChannel: 'whatsapp' | 'ctwa_ad' | 'meta_lead_ad' | 'website_form' | 'google_ad' | 'qr_code';
  adCampaignId?: string;
  leadCode?: string;
  lifecycleStage?: TravelLeadLifecycle;
  priority?: TravelLeadPriority;
  aiPaused?: boolean;
  receivedVia?: TravelReceivedVia;
  referral?: MetaReferralContext;
  latestRequirement?: StructuredTravelRequirement;
  welcomedAt?: string;
  clarificationAsked?: boolean;
  chatHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
  updatedAt: string;
}

export interface SupplierOffer {
  offerId: string;
  supplierCode: string;
  serviceType: TravelServiceId;
  title: string;
  subtitle: string;
  isDemo: boolean;
  currency: 'CAD';
  baseFareCents: number;
  feesCents: number;
  taxesCents: number;
  totalCents: number;
  cancellationTerms: string;
  expiresAt: string;
  metadata: Record<string, unknown>;
}

export interface BookingConfirmation {
  bookingReference: string;
  supplierCode: string;
  supplierPnr: string;
  ticketNumber: string;
  isDemo: boolean;
  state: 'confirmed' | 'amended' | 'cancelled' | 'refunded' | 'partial_failure' | 'failed';
  summary: string;
  totalCents: number;
  currency: 'CAD';
  details: Record<string, unknown>;
}

export interface GurujiTravelWebhookResult {
  handled: boolean;
  replyText?: string;
  audioReplyBase64?: string;
  interactiveButtons?: Array<{ id: string; title: string }>;
  interactiveList?: {
    buttonLabel: string;
    sections: Array<{
      title: string;
      rows: Array<{ id: string; title: string; description?: string }>;
    }>;
  };
  nativeFlowTrigger?: {
    flowCategory: TravelServiceModuleConfig['flowCategory'];
    screen: string;
    initialData: Record<string, unknown>;
  };
  state: TravelSessionState;
  latencyMs: number;
}
