export type GssLanguage = 'hi' | 'en' | 'hinglish' | 'unknown';

export type GssResolvedLanguage = 'hi' | 'en';

export type GssApplicationStatus =
  | 'submitted'
  | 'not_submitted'
  | 'incomplete'
  | 'payment_pending'
  | 'unknown';

export type GssExamAppearanceStatus =
  | 'confirmed_by_parent'
  | 'undecided'
  | 'not_appearing'
  | 'unknown';

export type GssRegistrationStatus =
  | 'open'
  | 'late_registration_open'
  | 'closed'
  | 'reopened'
  | 'verification_required';

export type GssSchoolAwareness =
  | 'aware'
  | 'partially_aware'
  | 'unaware'
  | 'unknown';

export type GssSchoolPreference =
  | 'new_sainik_considering'
  | 'old_sainik_only'
  | 'undecided'
  | 'unknown';

export type GssConsentValue = 'granted' | 'denied' | 'unknown';

export type GssLeadCategory =
  | 'hot'
  | 'warm'
  | 'potential'
  | 'not_applying'
  | 'unknown'
  | 'do_not_contact';

export type GssConversationMode =
  | 'bot'
  | 'human'
  | 'closed'
  | 'opted_out'
  | 'wrong_number';

export type GssIntent =
  | 'application_submitted'
  | 'application_not_submitted'
  | 'application_incomplete'
  | 'application_payment_pending'
  | 'exam_confirmed'
  | 'exam_not_appearing'
  | 'exam_undecided'
  | 'exam_schedule'
  | 'syllabus'
  | 'exam_pattern'
  | 'previous_papers'
  | 'admit_card'
  | 'eligibility'
  | 'counselling'
  | 'school_information'
  | 'traditional_school_preference'
  | 'new_school_objection'
  | 'fees_objection'
  | 'scholarship_request'
  | 'hostel_objection'
  | 'distance_objection'
  | 'academic_concern'
  | 'english_concern'
  | 'nda_interest'
  | 'prospectus_request'
  | 'callback_request'
  | 'human_request'
  | 'campus_visit'
  | 'language_change'
  | 'wrong_number'
  | 'stop'
  | 'child_chatting'
  | 'greeting'
  | 'unrelated'
  | 'unknown';

export type GssScoringAction =
  | 'application_submitted'
  | 'exam_confirmed'
  | 'requested_school_info'
  | 'considering_gss'
  | 'requested_prospectus'
  | 'requested_fees'
  | 'requested_scholarship'
  | 'requested_counselling'
  | 'requested_campus_visit';

export interface GssWorkspaceConfig {
  id: string;
  accountId: string;
  resolvedUserId: string | null;
  ownerEmail: string;
  authorizedWhatsappNumber: string;
  resolvedWabaId: string | null;
  resolvedPhoneNumberId: string | null;
  verifiedDisplayPhone: string | null;
  connectionVerifiedAt: string | null;
  organizationName: string;
  campaignBrand: string;
  campaignName: string;
  academicSession: string;
  timezone: string;
  botName: string;
  targetDatabaseSize: number;
  enabled: boolean;
  mode: 'draft' | 'test' | 'live';
  voiceNotesEnabled: boolean;
  testRecipients: string[];
  bulkApprovedBy: string | null;
  bulkApprovedAt: string | null;
  pipelineId: string | null;
  flowId: string | null;
  templateId: string | null;
}

export interface GssExamConfig {
  accountId: string;
  regularRegistrationDeadline: string;
  lateRegistrationDeadline: string;
  verifiedCutoffTime: string | null;
  lateFee: number;
  correctionStart: string;
  correctionEnd: string;
  cityIntimationDate: string | null;
  admitCardDate: string | null;
  examDate: string | null;
  resultDate: string | null;
  registrationStatus: GssRegistrationStatus;
  officialSourceUrl: string;
  extensionNotificationUrl: string;
  originalNotificationUrl: string;
  lastVerifiedAt: string | null;
  verifiedBy: string | null;
  manualStatusOverride: GssRegistrationStatus | null;
}

export interface GssKnowledgeEntry {
  id?: string;
  accountId: string;
  entryKey: string;
  title: string;
  category: string;
  contentHi: string;
  contentEn: string;
  sourceUrl: string | null;
  sourceDocument: string | null;
  approvalStatus: 'approved' | 'draft' | 'archived';
  verifiedAt: string | null;
  approvedBy: string | null;
  academicSession: string;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
}

export interface GssMediaAsset {
  assetId?: string;
  workspaceId: string;
  assetKey: string;
  titleHi: string;
  titleEn: string;
  assetType: 'video' | 'document' | 'image' | 'link';
  approvedUrl: string | null;
  mediaId: string | null;
  topic: string;
  approvalStatus: 'approved' | 'draft' | 'missing' | 'archived';
  lastUpdated?: string;
}

export interface GssHistoryTurn {
  role: 'parent' | 'assistant';
  text: string;
  intent?: GssIntent;
  node?: string;
  timestamp: string;
}

export interface GssConversationState {
  accountId: string;
  contactId: string;
  conversationId: string | null;
  preferredLanguage: GssLanguage;
  currentModule: string;
  currentFlowNode: string;
  mode: GssConversationMode;
  campaignMember: boolean;
  lastTemplateWamid: string | null;
  lastTemplateName: string | null;
  applicationStatus: GssApplicationStatus;
  examAppearanceStatus: GssExamAppearanceStatus;
  applicationPaymentStatus: string;
  missedDeadline: boolean | null;
  reasonNotAppearing: string | null;
  applicationAssistanceRequired: boolean;
  applicationConfirmedAt: string | null;
  parentName: string | null;
  parentCity: string | null;
  preferredSchoolType: string;
  shortlistedSchools: string[];
  schoolAwareness: GssSchoolAwareness;
  initialGssInterest: string;
  currentGssInterest: string;
  parentPriorities: string[];
  primaryObjection: string | null;
  secondaryObjection: string | null;
  effectiveSellingPoint: string | null;
  examUpdatesConsent: GssConsentValue;
  examUpdatesConsentAt: string | null;
  schoolUpdatesConsent: GssConsentValue;
  schoolUpdatesConsentAt: string | null;
  reopeningUpdatesConsent: GssConsentValue;
  callbackConsent: boolean;
  marketingOptInStatus: 'opted_in' | 'opted_out' | 'unknown';
  marketingOptInSource: string | null;
  marketingOptInAt: string | null;
  doNotContact: boolean;
  leadCategory: GssLeadCategory;
  leadScore: number;
  scoredActions: GssScoringAction[];
  admissionStage: string;
  callbackRequested: boolean;
  callbackDate: string | null;
  callbackTime: string | null;
  callbackStatus: string | null;
  assignedCounsellor: string | null;
  campusVisitRequested: boolean;
  campusVisitStatus: string | null;
  conversationSummary: string | null;
  unknownStreak: number;
  lastInboundWamid: string | null;
  historyJson: GssHistoryTurn[];
  lastConversationAt: string | null;
}

export interface GssOutboundMessage {
  kind: 'text' | 'buttons' | 'list' | 'media';
  body: string;
  header?: string;
  footer?: string;
  buttons?: Array<{ id: string; title: string }>;
  buttonLabel?: string;
  sections?: Array<{
    title: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  }>;
  mediaType?: 'video' | 'document' | 'image';
  mediaUrl?: string;
  filename?: string;
}

export interface GssTaskDraft {
  taskType:
    | 'callback'
    | 'campus_visit'
    | 'application_help'
    | 'content_request'
    | 'counsellor_handover';
  requestedDate?: string | null;
  requestedTime?: string | null;
  visitorsCount?: number | null;
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface GssTurnOutcome {
  handled: boolean;
  nextState: GssConversationState;
  outbound: GssOutboundMessage[];
  addedTags: string[];
  removedTags: string[];
  consentEvents: Array<{
    scope:
      | 'exam_updates'
      | 'school_updates'
      | 'reopening_updates'
      | 'callback'
      | 'global_opt_out';
    value: 'granted' | 'denied' | 'revoked';
  }>;
  taskToCreate?: GssTaskDraft;
  handoffToHuman?: {
    summary: string;
    pauseAi: boolean;
  };
  recordGlobalOptOut?: boolean;
  recordWrongNumber?: boolean;
  detectedIntent: GssIntent;
  usedLlm: boolean;
  providerTimedOut?: boolean;
  blockedReason?: string;
}
