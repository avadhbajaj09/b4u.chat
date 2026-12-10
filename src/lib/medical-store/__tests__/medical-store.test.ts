import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateTemplatePayload } from '@/lib/whatsapp/template-validators';
import {
  MEDICAL_BUTTON_LABELS,
  MEDICAL_STORE_MAX_FILE_BYTES,
  MEDICAL_STORE_TARGET,
  MEDICAL_WEBSITE_TEMPLATE_PAYLOAD,
} from '../constants';
import {
  buildPrivateDocumentPath,
  validateMedicalDocumentBinary,
} from '../documents';
import {
  buildMedicalOwnerNotificationKey,
  formatMedicalOwnerNotificationMessage,
} from '../notifications';
import {
  shouldSkipPublicMediaMirrorForMedicalStore,
  syncOrCreateMedicalWebsiteTemplate,
  verifyAuthorizedMedicalStoreAccount,
} from '../runtime';
import {
  isWithinCustomerServiceWindow,
  normalizeMedicalPayload,
  processMedicalStoreTurn,
} from '../state-machine';
import type { MedicalStoreLeadState } from '../types';

function makeLead(overrides: Partial<MedicalStoreLeadState> = {}): MedicalStoreLeadState {
  return {
    id: 'lead-ms-1',
    accountId: 'acc-ms-target',
    contactId: 'contact-1',
    conversationId: 'conv-1',
    businessPhoneNumberId: 'pn-999888777',
    customerWaId: '919800012345',
    customerProfileName: 'Ramesh Verma',
    storeName: null,
    storeLocation: null,
    customerRequirement: null,
    leadSource: 'whatsapp',
    templateName: null,
    selectedButton: null,
    documentsReceived: 0,
    documentStatus: 'Not Submitted',
    conversationStatus: 'Active',
    leadStatus: 'New Enquiry',
    flowStage: 'idle',
    pendingAction: null,
    automationPaused: false,
    assignedSupportAgent: null,
    lastInboundMessageId: null,
    lastInboundAt: null,
    ...overrides,
  };
}

describe('Medical Store Website Automation (medical_store_website_up_v1)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Template specification and all 13 Hindi button labels pass strict Meta Cloud API limits', () => {
    expect(() => validateTemplatePayload(MEDICAL_WEBSITE_TEMPLATE_PAYLOAD)).not.toThrow();
    expect(MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.name).toBe('medical_website_request_update');
    expect(MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.category).toBe('Utility');
    expect(MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.language).toBe('hi');
    expect(MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.footer_text).toBe('धन्यवाद।');
    expect(MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.buttons).toHaveLength(3);

    // Every interactive button label must fit inside Meta's 20-char interactive limit
    for (const [id, title] of Object.entries(MEDICAL_BUTTON_LABELS)) {
      expect(title.length, `Button ${id} too long`).toBeLessThanOrEqual(20);
    }
  });

  it('2. Strict account isolation blocks email mismatch, phone_number_id===mobile, and wrong WhatsApp display number', async () => {
    const fakeDb = (email: string, phoneNumberId: string) =>
      ({
        from(table: string) {
          return {
            select() {
              return {
                eq() {
                  return this;
                },
                ilike() {
                  return this;
                },
                maybeSingle: async () => {
                  if (table === 'accounts') {
                    return { data: { id: 'acc-1', owner_user_id: 'usr-1', name: 'Med Store' } };
                  }
                  if (table === 'profiles') {
                    return email ? { data: { user_id: 'usr-1', email } } : { data: null };
                  }
                  if (table === 'whatsapp_config') {
                    return {
                      data: {
                        phone_number_id: phoneNumberId,
                        waba_id: 'waba-1',
                        access_token: '__ENV__',
                      },
                    };
                  }
                  return { data: null };
                },
              };
            },
          };
        },
      }) as never;

    const wrongEmail = await verifyAuthorizedMedicalStoreAccount(
      fakeDb('other@example.com', 'pn-123'),
      { accountId: 'acc-1', userEmail: 'other@example.com', verifyMetaLive: false },
    );
    expect(wrongEmail.authorized).toBe(false);

    const mobileAsPn = await verifyAuthorizedMedicalStoreAccount(
      fakeDb(MEDICAL_STORE_TARGET.accountEmail, '+918878933778'),
      { accountId: 'acc-1', userEmail: MEDICAL_STORE_TARGET.accountEmail, verifyMetaLive: false },
    );
    expect(mobileAsPn.authorized).toBe(false);

    process.env.META_SYSTEM_USER_TOKEN = 'test-meta-token';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ display_phone_number: '+91 99999 00000' }),
      }),
    );
    const wrongMetaPhone = await verifyAuthorizedMedicalStoreAccount(
      fakeDb(MEDICAL_STORE_TARGET.accountEmail, '10499999999'),
      { accountId: 'acc-1', userEmail: MEDICAL_STORE_TARGET.accountEmail, verifyMetaLive: true },
    );
    expect(wrongMetaPhone.authorized).toBe(false);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ display_phone_number: '+91 88789 33778' }),
      }),
    );
    const valid = await verifyAuthorizedMedicalStoreAccount(
      fakeDb(MEDICAL_STORE_TARGET.accountEmail, '10499999999'),
      { accountId: 'acc-1', userEmail: MEDICAL_STORE_TARGET.accountEmail, verifyMetaLive: true },
    );
    expect(valid.authorized).toBe(true);
    expect(valid.wabaId).toBe('waba-1');
    expect(valid.phoneNumberId).toBe('10499999999');
  });

  it('3. Template creation checks WABA first to prevent duplicates and never fakes APPROVED when Meta reports PENDING', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 'meta-tpl-99',
              name: 'medical_website_request_update',
              status: 'PENDING',
              category: 'UTILITY',
              language: 'hi',
            },
          ],
        }),
      }),
    );

    const mockDb = {
      from() {
        return {
          select() {
            return {
              eq() {
                return this;
              },
              maybeSingle: async () => ({ data: { id: 'local-tpl-1' } }),
            };
          },
          update() {
            return {
              eq: async () => ({ error: null }),
            };
          },
        };
      },
    } as never;

    const res = await syncOrCreateMedicalWebsiteTemplate(mockDb, {
      accountId: 'acc-ms',
      userId: 'usr-1',
      wabaId: 'waba-1',
      accessToken: 'tok',
      createIfMissing: true,
    });
    expect(res.createdOnMeta).toBe(false);
    expect(res.status).toBe('PENDING');
    expect(res.metaTemplateId).toBe('meta-tpl-99');
  });

  it('4. Handles primary template payloads, mirrored Hindi button titles, and ignores unrelated chats', () => {
    // Unrelated chat must NOT trigger automation
    const unrelated = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'idle' }),
      messageId: 'wamid.unrel1',
      messageType: 'text',
      inboundText: 'Hello sir medicine parcel status?',
    });
    expect(unrelated.handled).toBe(false);

    // Mirrored Hindi label from template quick-reply triggers Flow A even when payload missing
    const infoFromTitle = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'idle' }),
      messageId: 'wamid.btn1',
      messageType: 'button',
      inboundText: 'जानकारी प्राप्त करें',
      buttonPayload: 'जानकारी प्राप्त करें',
      contextTemplateName: 'medical_website_request_update',
    });
    expect(infoFromTitle.handled).toBe(true);
    expect(infoFromTitle.nextLead.leadStatus).toBe('Information Requested');
    expect(infoFromTitle.interactiveButtons?.map((b) => b.id)).toEqual([
      'MS_CREATE',
      'MS_PRICE',
      'MS_MENU',
    ]);

    // Hindi/English text shortcuts work ONLY inside active context
    expect(
      normalizeMedicalPayload({ inboundText: 'Documents', hasActiveContext: false }),
    ).toBeNull();
    expect(
      normalizeMedicalPayload({ inboundText: 'Documents', hasActiveContext: true }),
    ).toBe('MS_DOCUMENTS');
    expect(
      normalizeMedicalPayload({ inboundText: 'मुख्य मेनू', hasActiveContext: true }),
    ).toBe('MS_MENU');
  });

  it('5. Flow A1 (Create Website) captures store_name + store_location, qualifies lead, notifies owner, and Flow A2 handles Pricing without inventing prices', () => {
    const startCreate = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'menu' }),
      messageId: 'm1',
      messageType: 'interactive',
      inboundText: 'वेबसाइट बनवाएं',
      interactiveReplyId: 'MS_CREATE',
    });
    expect(startCreate.nextLead.flowStage).toBe('awaiting_store_name');

    const gotName = processMedicalStoreTurn({
      lead: startCreate.nextLead,
      messageId: 'm2',
      messageType: 'text',
      inboundText: 'Janta Medical Hall',
    });
    expect(gotName.nextLead.storeName).toBe('Janta Medical Hall');
    expect(gotName.nextLead.flowStage).toBe('awaiting_store_location');

    const gotLoc = processMedicalStoreTurn({
      lead: gotName.nextLead,
      messageId: 'm3',
      messageType: 'text',
      inboundText: 'Lucknow, UP',
    });
    expect(gotLoc.nextLead.storeLocation).toBe('Lucknow, UP');
    expect(gotLoc.nextLead.leadStatus).toBe('Qualified');
    expect(gotLoc.ownerNotificationEvent).toBe('website_development_requested');
    expect(gotLoc.interactiveButtons?.map((b) => b.id)).toEqual([
      'MS_UPLOAD',
      'MS_DOCUMENTS',
      'MS_HUMAN',
    ]);

    // Flow A2: Price enquiry without configured prices never fabricates numbers
    const price = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'menu' }),
      messageId: 'm4',
      messageType: 'interactive',
      inboundText: 'कीमत जानें',
      interactiveReplyId: 'MS_PRICE',
    });
    expect(price.replyText).not.toMatch(/₹|Rs|\$/);
    expect(price.interactiveButtons?.map((b) => b.id)).toEqual([
      'MS_QUOTE',
      'MS_CREATE',
      'MS_MENU',
    ]);

    // Returning MS_QUOTE skips already-collected store name/city
    const quote = processMedicalStoreTurn({
      lead: gotLoc.nextLead,
      messageId: 'm5',
      messageType: 'interactive',
      inboundText: 'कीमत के लिए संपर्क',
      interactiveReplyId: 'MS_QUOTE',
    });
    expect(quote.nextLead.leadStatus).toBe('Pricing Requested');
    expect(quote.ownerNotificationEvent).toBe('quotation_requested');
  });

  it('6. Flow B validates JPG/PNG/PDF/CSV/XLS/XLSX magic bytes, rejects unsafe files, builds private tenant paths, and never auto-verifies docs', () => {
    const validPdf = validateMedicalDocumentBinary({
      buffer: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>', 'utf8'),
      mimeType: 'application/pdf',
      fileName: 'drug-license.pdf',
    });
    expect(validPdf.valid).toBe(true);

    const validJpg = validateMedicalDocumentBinary({
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
      mimeType: 'image/jpeg',
      fileName: 'pharmacist.jpg',
    });
    expect(validJpg.valid).toBe(true);

    const validXlsx = validateMedicalDocumentBinary({
      buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      fileName: 'stock.xlsx',
    });
    expect(validXlsx.valid).toBe(true);

    const unsafeExe = validateMedicalDocumentBinary({
      buffer: Buffer.from('MZ\x90\x00\x03\x00', 'binary'),
      mimeType: 'application/pdf',
      fileName: 'fake.pdf',
    });
    expect(unsafeExe.valid).toBe(false);

    const oversized = validateMedicalDocumentBinary({
      buffer: Buffer.alloc(MEDICAL_STORE_MAX_FILE_BYTES + 10),
      mimeType: 'application/pdf',
      fileName: 'huge.pdf',
    });
    expect(oversized.valid).toBe(false);

    const privatePath = buildPrivateDocumentPath({
      accountId: 'acc-ms',
      leadId: 'lead-1',
      whatsappMessageId: 'wamid.123',
      safeFileName: validPdf.safeFileName,
    });
    expect(privatePath).toBe('account-acc-ms/lead-lead-1/wamid123-drug-license.pdf');

    // Only acknowledges upload when saved=true
    const failedSave = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'awaiting_documents' }),
      messageId: 'm-doc-fail',
      messageType: 'document',
      inboundText: 'file',
      documentSavedSuccessfully: false,
      documentValidationErrorHi: unsafeExe.errorHi,
    });
    expect(failedSave.nextLead.documentsReceived).toBe(0);
    expect(failedSave.replyText).toBe(unsafeExe.errorHi);

    const okSave = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'awaiting_documents' }),
      messageId: 'm-doc-ok',
      messageType: 'document',
      inboundText: 'drug-license.pdf',
      documentSavedSuccessfully: true,
    });
    expect(okSave.nextLead.documentsReceived).toBe(1);
    expect(okSave.replyText).toContain('✅ आपका दस्तावेज प्राप्त हो गया है।');

    const done = processMedicalStoreTurn({
      lead: okSave.nextLead,
      messageId: 'm-done',
      messageType: 'interactive',
      inboundText: 'सभी भेज दिए',
      interactiveReplyId: 'MS_UPLOAD_DONE',
    });
    expect(done.nextLead.leadStatus).toBe('Documents Received — Pending Review');
    expect(done.ownerNotificationEvent).toBe('documents_completed');
  });

  it('7. Flow C handles FSDA rules cleanly, creates support tickets truthfully, pauses per-conversation on Human Handover, and preserves details across Main Menu', () => {
    const rules = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'menu' }),
      messageId: 'm-rules',
      messageType: 'interactive',
      inboundText: 'सरकारी नियम',
      interactiveReplyId: 'MS_RULES',
      verifiedKbSummaryHi: 'UP FSDA के अनुसार वेबसाइट पर लाइसेंस संख्या प्रदर्शित की जा सकती है।',
    });
    expect(rules.replyText).toContain('FSDA');
    expect(rules.replyText).toContain('UP FSDA के अनुसार');

    const techAsk = processMedicalStoreTurn({
      lead: makeLead({ flowStage: 'menu', storeName: 'Apna Medical', storeLocation: 'Kanpur' }),
      messageId: 'm-tech1',
      messageType: 'interactive',
      inboundText: 'तकनीकी सहायता',
      interactiveReplyId: 'MS_TECH',
    });
    expect(techAsk.nextLead.flowStage).toBe('awaiting_support_message');

    // Voice note without transcription does not falsely claim transcription worked
    const techAudio = processMedicalStoreTurn({
      lead: techAsk.nextLead,
      messageId: 'm-tech2',
      messageType: 'audio',
      inboundText: '[audio]',
      voiceTranscriptionStatus: { configured: false, transcript: null },
    });
    expect(techAudio.createSupportTicket).toBe(true);
    expect(techAudio.ownerNotificationEvent).toBe('support_ticket_created');
    expect(techAudio.replyText).toContain('सुरक्षित रूप से सेव कर लिया गया है');

    // Main menu preserves previously captured details
    const menu = processMedicalStoreTurn({
      lead: techAudio.nextLead,
      messageId: 'm-menu',
      messageType: 'interactive',
      inboundText: 'मुख्य मेनू',
      interactiveReplyId: 'MS_MENU',
    });
    expect(menu.nextLead.storeName).toBe('Apna Medical');
    expect(menu.nextLead.storeLocation).toBe('Kanpur');

    // Human Handover pauses this conversation only
    const handover = processMedicalStoreTurn({
      lead: menu.nextLead,
      messageId: 'm-human',
      messageType: 'interactive',
      inboundText: 'टीम से बात करें',
      interactiveReplyId: 'MS_HUMAN',
    });
    expect(handover.nextLead.automationPaused).toBe(true);
    expect(handover.nextLead.conversationStatus).toBe('Human Handover');
    expect(handover.pauseConversationAutomation).toBe(true);
    expect(handover.ownerNotificationEvent).toBe('human_handover_requested');

    // Further inbound messages stay paused until agent resumes in Inbox
    const whilePaused = processMedicalStoreTurn({
      lead: handover.nextLead,
      messageId: 'm-after-pause',
      messageType: 'text',
      inboundText: 'Hi again',
    });
    expect(whilePaused.handled).toBe(false);
    expect(whilePaused.reason).toBe('conversation_automation_paused');
  });

  it('8. Owner notification formatting, idempotency keys, CSW check, private mirror guard, and <10ms latency benchmark', async () => {
    const k1 = buildMedicalOwnerNotificationKey({
      accountId: 'acc-1',
      contactId: 'c-1',
      eventType: 'website_development_requested',
      inboundMessageId: 'wamid-1',
    });
    const k2 = buildMedicalOwnerNotificationKey({
      accountId: 'acc-1',
      contactId: 'c-1',
      eventType: 'website_development_requested',
      inboundMessageId: 'wamid-1',
    });
    expect(k1).toBe(k2);

    const formatted = formatMedicalOwnerNotificationMessage({
      lead: makeLead({
        storeName: 'Sharma Pharmacy',
        storeLocation: 'Varanasi',
        customerRequirement: 'Website Development',
        leadStatus: 'Qualified',
      }),
      eventType: 'website_development_requested',
      inboxUrl: 'https://b4u.chat/inbox?c=conv-1',
    });
    expect(formatted).toContain('🔔 नई मेडिकल स्टोर वेबसाइट Enquiry');
    expect(formatted).toContain('मेडिकल स्टोर: Sharma Pharmacy');
    expect(formatted).toContain('B4U.chat Inbox: https://b4u.chat/inbox?c=conv-1');

    // 24h CSW validation
    const now = new Date('2026-12-10T12:00:00Z');
    expect(isWithinCustomerServiceWindow('2026-12-10T10:00:00Z', now)).toBe(true);
    expect(isWithinCustomerServiceWindow('2026-12-08T10:00:00Z', now)).toBe(false);

    // Non-target accounts never skip normal media mirroring
    const otherDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null }),
          }),
        }),
      }),
    } as never;
    expect(
      await shouldSkipPublicMediaMirrorForMedicalStore(otherDb, {
        accountId: 'other-account',
        phoneNumberId: 'pn-other',
        contactId: 'c-other',
      }),
    ).toBe(false);

    // Deterministic routing performance benchmark (<100ms target, well under 10ms)
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      processMedicalStoreTurn({
        lead: makeLead({ flowStage: 'menu' }),
        messageId: `bench-${i}`,
        messageType: 'interactive',
        inboundText: 'जानकारी प्राप्त करें',
        interactiveReplyId: 'MS_INFO',
      });
    }
    const perTurnMs = (performance.now() - start) / 100;
    expect(perTurnMs).toBeLessThan(10);
  });
});
