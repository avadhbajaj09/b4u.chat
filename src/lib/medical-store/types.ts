export type MedicalStoreLeadStatus =
  | 'New Enquiry'
  | 'Information Requested'
  | 'Website Interested'
  | 'Qualified'
  | 'Pricing Requested'
  | 'Documents Pending'
  | 'Documents Received — Pending Review'
  | 'Documents Received'
  | 'Support Requested'
  | 'Human Handover'
  | 'Converted'
  | 'Closed';

export type MedicalStoreFlowStage =
  | 'idle'
  | 'menu'
  | 'awaiting_store_name'
  | 'awaiting_store_location'
  | 'awaiting_documents'
  | 'awaiting_support_message'
  | 'human_handover';

export type MedicalStoreButtonPayload =
  | 'MS_INFO'
  | 'MS_DOCUMENTS'
  | 'MS_SUPPORT'
  | 'MS_CREATE'
  | 'MS_PRICE'
  | 'MS_MENU'
  | 'MS_UPLOAD'
  | 'MS_HUMAN'
  | 'MS_QUOTE'
  | 'MS_LATER'
  | 'MS_UPLOAD_DONE'
  | 'MS_RULES'
  | 'MS_TECH';

export interface MedicalStorePriceTier {
  name: string;
  price: string;
  description?: string;
}

export interface MedicalStorePriceConfig {
  currency: string;
  note?: string;
  tiers: MedicalStorePriceTier[];
}

export interface MedicalStoreWorkspaceConfig {
  id: string;
  accountId: string;
  automationIdentifier: string;
  automationName: string;
  ownerEmail: string;
  authorizedWhatsappNumber: string;
  resolvedUserId: string | null;
  resolvedWabaId: string | null;
  authorizedPhoneNumberId: string | null;
  resolvedMetaAppId: string | null;
  verifiedDisplayPhone: string | null;
  connectionVerifiedAt: string | null;
  enabled: boolean;
  timezone: string;
  language: string;
  templateName: string;
  templateId: string | null;
  metaTemplateId: string | null;
  templateStatus: string;
  priceConfig: MedicalStorePriceConfig | null;
  pipelineId: string | null;
  flowId: string | null;
  ownerNotificationEmail: string | null;
}

export interface MedicalStoreVerificationResult {
  authorized: boolean;
  reason?: string;
  userId?: string;
  accountId?: string;
  workspaceName?: string | null;
  ownerEmail?: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  metaAppId?: string | null;
  verifiedDisplayPhone?: string | null;
  accessTokenReference?: string;
}

export interface MedicalStoreLeadState {
  id?: string;
  accountId: string;
  contactId: string;
  conversationId: string | null;
  businessPhoneNumberId: string;
  customerWaId: string;
  customerProfileName: string | null;
  storeName: string | null;
  storeLocation: string | null;
  customerRequirement: string | null;
  leadSource: string;
  templateName: string | null;
  selectedButton: string | null;
  documentsReceived: number;
  documentStatus: string;
  conversationStatus: string;
  leadStatus: MedicalStoreLeadStatus;
  flowStage: MedicalStoreFlowStage;
  pendingAction: 'create_website' | 'pricing_quote' | null;
  automationPaused: boolean;
  assignedSupportAgent: string | null;
  lastInboundMessageId: string | null;
  lastInboundAt: string | null;
}

export interface MedicalStoreButtonSpec {
  id: MedicalStoreButtonPayload;
  title: string;
}

export interface MedicalStoreTurnInput {
  lead: MedicalStoreLeadState;
  messageId: string;
  messageType: string;
  inboundText: string;
  interactiveReplyId?: string | null;
  buttonPayload?: string | null;
  buttonText?: string | null;
  contextTemplateName?: string | null;
  priceConfig?: MedicalStorePriceConfig | null;
  verifiedKbSummaryHi?: string | null;
  documentSavedSuccessfully?: boolean;
  documentValidationErrorHi?: string | null;
  supportTicketSaved?: boolean;
  voiceTranscriptionStatus?: {
    configured: boolean;
    transcript?: string | null;
  };
  now?: Date;
}

export type MedicalStoreOwnerNotificationEvent =
  | 'website_development_requested'
  | 'quotation_requested'
  | 'documents_completed'
  | 'human_handover_requested'
  | 'support_ticket_created';

export interface MedicalStoreTurnOutcome {
  handled: boolean;
  reason?: string;
  nextLead: MedicalStoreLeadState;
  replyText?: string;
  interactiveButtons?: MedicalStoreButtonSpec[];
  ownerNotificationEvent?: MedicalStoreOwnerNotificationEvent | null;
  pauseConversationAutomation?: boolean;
  createSupportTicket?: boolean;
  cswBlocked?: boolean;
}
