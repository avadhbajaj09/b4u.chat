import { describe, it, expect } from 'vitest';
import {
  buildEmbeddedSignupExtras,
  buildSmbSyncDeadline,
  explainCoexistenceError,
  extractHistorySyncChunks,
  extractSmbSyncContacts,
  isWithinSmbSyncWindow,
  mapEchoContentType,
  normalizeHistoryMessageStatus,
  parseEmbeddedSignupMessage,
  resolveEmbeddedSignupVersion,
  SMB_SYNC_WINDOW_MS,
} from './coexistence';

describe('resolveEmbeddedSignupVersion', () => {
  it('defaults to v4 when unset or deprecated version is passed', () => {
    expect(resolveEmbeddedSignupVersion(undefined)).toBe('v4');
    expect(resolveEmbeddedSignupVersion('')).toBe('v4');
    expect(resolveEmbeddedSignupVersion('v2')).toBe('v4');
    expect(resolveEmbeddedSignupVersion('v3')).toBe('v4');
    expect(resolveEmbeddedSignupVersion('v4')).toBe('v4');
  });

  it('selects v5 when configured', () => {
    expect(resolveEmbeddedSignupVersion('v5')).toBe('v5');
    expect(resolveEmbeddedSignupVersion('5')).toBe('v5');
    expect(resolveEmbeddedSignupVersion('V5')).toBe('v5');
  });
});

describe('buildEmbeddedSignupExtras', () => {
  it('builds official v4 Coexistence extras without invalid coex flag', () => {
    const extras = buildEmbeddedSignupExtras({ mode: 'coexistence', version: 'v4' });
    expect(extras).toEqual({
      setup: {},
      featureType: 'whatsapp_business_app_onboarding',
      sessionInfoVersion: '3',
    });
    expect(extras).not.toHaveProperty('coex');
  });

  it('builds standard v4 extras without featureType', () => {
    const extras = buildEmbeddedSignupExtras({ mode: 'standard', version: 'v4' });
    expect(extras).toEqual({
      setup: {},
      sessionInfoVersion: '3',
    });
    expect(extras).not.toHaveProperty('featureType');
  });

  it('builds v5 Coexistence extras (enabled by default, no sessionInfoVersion)', () => {
    const extras = buildEmbeddedSignupExtras({ mode: 'coexistence', version: 'v5' });
    expect(extras).toEqual({
      version: 'v5',
      setup: {},
    });
    expect(extras).not.toHaveProperty('sessionInfoVersion');
  });

  it('explicitly disables Business App onboarding for v5 standard mode', () => {
    const extras = buildEmbeddedSignupExtras({ mode: 'standard', version: 'v5' });
    expect(extras).toEqual({
      version: 'v5',
      setup: {},
      features: [
        {
          name: 'whatsapp_business_app_onboarding',
          enabled: false,
        },
      ],
    });
  });
});

describe('parseEmbeddedSignupMessage', () => {
  it('parses v4 FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING payloads', () => {
    const parsed = parseEmbeddedSignupMessage(
      JSON.stringify({
        type: 'WA_EMBEDDED_SIGNUP',
        event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
        version: 3,
        data: {
          phone_number_id: '123456',
          waba_id: '987654',
          business_id: '624673799500422',
          is_on_biz_app: true,
        },
      }),
    );

    expect(parsed).toMatchObject({
      kind: 'finish',
      isOnBizApp: true,
      phoneNumberId: '123456',
      wabaId: '987654',
      businessPortfolioId: '624673799500422',
    });
  });

  it('parses v5 messaging_account_ids payloads', () => {
    const parsed = parseEmbeddedSignupMessage({
      type: 'WA_EMBEDDED_SIGNUP',
      event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
      data: {
        phone_number_id: '123456',
        is_on_biz_app: true,
        messaging_account_ids: ['1359587606253626'],
        business_id: '624673799500422',
      },
    });

    expect(parsed.kind).toBe('finish');
    expect(parsed.wabaId).toBe('1359587606253626');
    expect(parsed.messagingAccountIds).toEqual(['1359587606253626']);
    expect(parsed.isOnBizApp).toBe(true);
  });

  it('parses CANCEL and ERROR (#3441107) events safely', () => {
    expect(
      parseEmbeddedSignupMessage({
        type: 'WA_EMBEDDED_SIGNUP',
        event: 'CANCEL',
        data: { current_step: 'PHONE_NUMBER' },
      }),
    ).toMatchObject({ kind: 'cancel', currentStep: 'PHONE_NUMBER' });

    expect(
      parseEmbeddedSignupMessage({
        type: 'WA_EMBEDDED_SIGNUP',
        event: 'ERROR',
        data: {
          error_code: 3441107,
          error_message: "This partner's app isn't set up yet to connect WhatsApp Business app numbers.",
        },
      }),
    ).toMatchObject({ kind: 'error', errorCode: 3441107 });
  });
});

describe('explainCoexistenceError', () => {
  it('classifies #3441107 as a Meta dashboard / eligibility requirement', () => {
    const guide = explainCoexistenceError('#3441107');
    expect(guide).not.toBeNull();
    expect(guide?.causeSide).toBe('meta_dashboard');
    expect(guide?.code).toBe('3441107');
  });

  it('maps 2593109 history decline and 131000 sync window errors', () => {
    expect(explainCoexistenceError(2593109)?.causeSide).toBe('user_action');
    expect(explainCoexistenceError(131000)?.code).toBe('131000');
  });
});

describe('mapEchoContentType', () => {
  it('maps every Meta echo type strictly to a valid DB CHECK enum value', () => {
    const allowed = new Set([
      'text',
      'image',
      'document',
      'audio',
      'video',
      'location',
      'template',
      'interactive',
    ]);
    for (const type of [
      'text',
      'image',
      'sticker',
      'video',
      'audio',
      'voice',
      'document',
      'location',
      'template',
      'interactive',
      'button',
      'revoke',
      'edit',
      undefined,
    ]) {
      expect(allowed.has(mapEchoContentType(type))).toBe(true);
    }
    expect(mapEchoContentType('image')).toBe('image');
    expect(mapEchoContentType('document')).toBe('document');
  });
});

describe('extractSmbSyncContacts', () => {
  it('extracts valid contacts and skips malformed entries', () => {
    const contacts = extractSmbSyncContacts({
      state_sync: [
        {
          type: 'contact',
          action: 'add',
          contact: { full_name: 'Rahul Sharma', first_name: 'Rahul', phone_number: '+91 98765-43210' },
        },
        { type: 'contact', action: 'add', contact: { full_name: 'No Phone' } },
        { type: 'other', action: 'add' },
      ],
    });
    expect(contacts).toEqual([
      {
        action: 'add',
        phoneNumber: '919876543210',
        fullName: 'Rahul Sharma',
        firstName: 'Rahul',
      },
    ]);
  });
});

describe('extractHistorySyncChunks', () => {
  it('extracts threads, progress, and handles user decline error 2593109', () => {
    const chunks = extractHistorySyncChunks({
      history: [
        {
          metadata: { phase: 0, chunk_order: 1, progress: 50 },
          threads: [
            {
              id: '919876543210',
              messages: [
                {
                  id: 'wamid.HIST1',
                  from: '919876543210',
                  timestamp: '1700000000',
                  type: 'text',
                  text: { body: 'Namaste' },
                  history_context: { status: 'READ' },
                },
              ],
            },
          ],
        },
        {
          errors: [
            {
              code: 2593109,
              title: 'History sync is turned off by the business from the WhatsApp Business App',
            },
          ],
        },
      ],
    });

    expect(chunks).toHaveLength(2);
    expect(chunks[0].progress).toBe(50);
    expect(chunks[0].threads[0].messages[0].id).toBe('wamid.HIST1');
    expect(chunks[1].declined).toBe(true);
    expect(chunks[1].errorCode).toBe(2593109);
  });
});

describe('SMB 24-hour sync window & history status normalization', () => {
  it('evaluates deadline accurately', () => {
    const connectedAt = '2026-12-29T10:00:00.000Z';
    const deadline = buildSmbSyncDeadline(connectedAt);
    expect(Date.parse(deadline) - Date.parse(connectedAt)).toBe(SMB_SYNC_WINDOW_MS);
    expect(
      isWithinSmbSyncWindow(deadline, {
        isDeadline: true,
        nowMs: Date.parse('2026-12-30T09:59:00.000Z'),
      }),
    ).toBe(true);
    expect(
      isWithinSmbSyncWindow(deadline, {
        isDeadline: true,
        nowMs: Date.parse('2026-12-30T10:01:00.000Z'),
      }),
    ).toBe(false);
  });

  it('normalizes history_context.status', () => {
    expect(normalizeHistoryMessageStatus('READ')).toBe('read');
    expect(normalizeHistoryMessageStatus('DELIVERED')).toBe('delivered');
    expect(normalizeHistoryMessageStatus('ERROR')).toBe('failed');
    expect(normalizeHistoryMessageStatus('SENT')).toBe('sent');
  });
});
