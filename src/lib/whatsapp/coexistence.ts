/**
 * Official Meta WhatsApp Cloud API Coexistence helpers.
 *
 * Pure module (no DB / network I/O) covering:
 * - Version-aware Embedded Signup `extras` configuration (v4 and v5)
 * - Session info `postMessage` parsing (v4 & v5 payload shapes)
 * - Coexistence error explanations (#3441107, #3441003, 2593109, 131000)
 * - Strict `messages.content_type` mapping for mobile app echoes & history
 * - `smb_app_state_sync` and `history` webhook payload extraction
 * - 24-hour `smb_app_data` sync window tracking
 *
 * Official reference:
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users
 */

export type EmbeddedSignupVersion = 'v4' | 'v5';
export type WhatsAppOnboardingMode = 'standard' | 'coexistence';
export type SmbAppDataSyncType = 'smb_app_state_sync' | 'history';

/** Graph API version used consistently across FB SDK, OAuth, and Cloud API calls. */
export const COEXISTENCE_DEFAULT_ES_VERSION: EmbeddedSignupVersion = 'v4';
export const SMB_SYNC_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Valid `messages.content_type` values enforced by Postgres CHECK constraint
 * (`messages_content_type_check` in migrations 001 and 010).
 */
export type DbMessageContentType =
  | 'text'
  | 'image'
  | 'document'
  | 'audio'
  | 'video'
  | 'location'
  | 'template'
  | 'interactive';

export function resolveEmbeddedSignupVersion(
  raw?: string | null,
): EmbeddedSignupVersion {
  const normalized = String(raw ?? '').trim().toLowerCase();
  if (normalized === 'v5' || normalized === '5') return 'v5';
  // Meta deprecated ES v2 and v3 (auto-falling back to v4 as of Oct 15, 2026).
  return COEXISTENCE_DEFAULT_ES_VERSION;
}

/**
 * Builds the official `FB.login(..., { extras })` payload for Embedded Signup
 * v4 or v5 without undocumented fields (such as legacy `coex: true`).
 *
 * - v4 coexistence: requires explicit `featureType: "whatsapp_business_app_onboarding"`
 *   and `sessionInfoVersion: "3"`.
 * - v4 standard: omits `featureType` so standard Cloud API registration runs.
 * - v5 coexistence: enabled by default; `sessionInfoVersion` is ignored by Meta in v5.
 * - v5 standard: explicitly disables `whatsapp_business_app_onboarding` via `features`.
 */
export function buildEmbeddedSignupExtras(args: {
  mode: WhatsAppOnboardingMode;
  version?: string | null;
}): Record<string, unknown> {
  const version = resolveEmbeddedSignupVersion(args.version);

  if (version === 'v5') {
    if (args.mode === 'coexistence') {
      return {
        version: 'v5',
        setup: {},
      };
    }
    return {
      version: 'v5',
      setup: {},
      features: [
        {
          name: 'whatsapp_business_app_onboarding',
          enabled: false,
        },
      ],
    };
  }

  // Embedded Signup v4 (official fallback for v2/v3 as well)
  if (args.mode === 'coexistence') {
    return {
      setup: {},
      featureType: 'whatsapp_business_app_onboarding',
      sessionInfoVersion: '3',
    };
  }

  return {
    setup: {},
    sessionInfoVersion: '3',
  };
}

export interface ParsedEmbeddedSignupEvent {
  kind: 'finish' | 'cancel' | 'error' | 'ignore';
  eventName?: string;
  isOnBizApp: boolean;
  wabaId?: string;
  phoneNumberId?: string;
  businessPortfolioId?: string;
  messagingAccountIds: string[];
  errorCode?: string | number | null;
  errorMessage?: string | null;
  currentStep?: string | null;
}

/**
 * Parses `WA_EMBEDDED_SIGNUP` postMessage payloads from both ES v4 and ES v5.
 */
export function parseEmbeddedSignupMessage(raw: unknown): ParsedEmbeddedSignupEvent {
  let payload: unknown = raw;
  if (typeof raw === 'string') {
    try {
      payload = JSON.parse(raw);
    } catch {
      return { kind: 'ignore', isOnBizApp: false, messagingAccountIds: [] };
    }
  }

  if (!payload || typeof payload !== 'object') {
    return { kind: 'ignore', isOnBizApp: false, messagingAccountIds: [] };
  }

  const record = payload as Record<string, unknown>;
  if (record.type !== 'WA_EMBEDDED_SIGNUP') {
    return { kind: 'ignore', isOnBizApp: false, messagingAccountIds: [] };
  }

  const eventName = typeof record.event === 'string' ? record.event : '';
  const data =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : {};

  if (
    eventName === 'FINISH' ||
    eventName === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' ||
    eventName === 'FINISH_ONLY_WABA'
  ) {
    const messagingAccountIds = Array.isArray(data.messaging_account_ids)
      ? data.messaging_account_ids.map(String).filter(Boolean)
      : [];

    const wabaId =
      (typeof data.waba_id === 'string' && data.waba_id.trim()) ||
      messagingAccountIds[0] ||
      undefined;

    const phoneNumberId =
      typeof data.phone_number_id === 'string' && data.phone_number_id.trim()
        ? data.phone_number_id.trim()
        : undefined;

    const businessPortfolioId =
      typeof data.business_id === 'string' && data.business_id.trim()
        ? data.business_id.trim()
        : undefined;

    const isOnBizApp =
      eventName === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' ||
      data.is_on_biz_app === true;

    return {
      kind: 'finish',
      eventName,
      isOnBizApp,
      wabaId,
      phoneNumberId,
      businessPortfolioId,
      messagingAccountIds,
    };
  }

  if (eventName === 'CANCEL') {
    return {
      kind: 'cancel',
      eventName,
      isOnBizApp: false,
      messagingAccountIds: [],
      currentStep:
        typeof data.current_step === 'string' ? data.current_step : null,
    };
  }

  if (eventName === 'ERROR') {
    return {
      kind: 'error',
      eventName,
      isOnBizApp: false,
      messagingAccountIds: [],
      errorCode:
        typeof data.error_code === 'number' || typeof data.error_code === 'string'
          ? data.error_code
          : null,
      errorMessage:
        typeof data.error_message === 'string'
          ? data.error_message
          : 'WhatsApp onboarding error returned by Meta.',
    };
  }

  return { kind: 'ignore', eventName, isOnBizApp: false, messagingAccountIds: [] };
}

export interface CoexistenceErrorGuide {
  code: string;
  title: string;
  causeSide: 'meta_dashboard' | 'code_config' | 'user_action';
  summary: string;
  steps: string[];
}

/**
 * Actionable troubleshooting guide distinguishing Meta-side eligibility errors
 * (e.g. #3441107) from code/configuration or user-side issues.
 */
export function explainCoexistenceError(
  rawCode?: string | number | null,
  rawMessage?: string | null,
): CoexistenceErrorGuide | null {
  const code = String(rawCode ?? '').replace('#', '').trim();
  const message = String(rawMessage ?? '').toLowerCase();

  if (
    code === '3441107' ||
    message.includes('3441107') ||
    message.includes("isn't set up yet to connect whatsapp business app")
  ) {
    return {
      code: '3441107',
      title: 'Meta Partner App Not Yet Enabled for WhatsApp Business App Onboarding',
      causeSide: 'meta_dashboard',
      summary:
        'Frontend code changes alone cannot clear #3441107. Meta requires partner eligibility, approved Advanced Access permissions, and Embedded Signup Coexistence configuration on your Meta App.',
      steps: [
        'Confirm Business Verification is Approved on the owning Meta Business Portfolio.',
        'Complete Tech Provider / Solution Partner onboarding under WhatsApp Quickstart.',
        'Verify Advanced Access is APPROVED for both whatsapp_business_management and whatsapp_business_messaging in App Review.',
        'Switch the Meta App from Development to Live Mode.',
        'Confirm your Facebook Login for Business Configuration ID uses WhatsApp Embedded Signup (v4 or v5) with Business App onboarding enabled.',
        'Subscribe webhooks for messages, smb_message_echoes, smb_app_state_sync, history, and account_update.',
      ],
    };
  }

  if (code === '3441003' || message.includes('3441003')) {
    return {
      code: '3441003',
      title: 'Embedded Signup Configuration or Domain Error',
      causeSide: 'code_config',
      summary:
        'Meta rejected the Embedded Signup launch configuration. Check Allowed Domains, Valid OAuth Redirect URIs, and NEXT_PUBLIC_META_CONFIGURATION_ID.',
      steps: [
        'Add https://b4u.chat to Meta App Settings → Basic → App Domains.',
        'Add https://b4u.chat/api/whatsapp/oauth/callback to Facebook Login for Business → Valid OAuth Redirect URIs.',
        'Confirm NEXT_PUBLIC_META_APP_ID and NEXT_PUBLIC_META_CONFIGURATION_ID match your Live Meta App.',
      ],
    };
  }

  if (code === '2593109' || message.includes('history sync is turned off')) {
    return {
      code: '2593109',
      title: 'Chat History Sharing Declined on Phone',
      causeSide: 'user_action',
      summary:
        'The business user declined chat history sharing in the WhatsApp Business mobile app. Live messaging and echoes continue working normally.',
      steps: [
        'No action is required if you only want live incoming/outgoing messages and mobile app echoes.',
        'To share past 180-day chat history, re-run Coexistence onboarding and approve history sharing on the mobile device.',
      ],
    };
  }

  if (
    code === '131000' ||
    message.includes('only available to whatsapp business app phone numbers')
  ) {
    return {
      code: '131000',
      title: 'Coexistence Sync Window Expired or Onboarding Incomplete',
      causeSide: 'user_action',
      summary:
        'Meta only permits one-time smb_app_data contact and history sync calls within 24 hours of a completed Coexistence onboarding.',
      steps: [
        'Verify the phone number shows is_on_biz_app = true and platform_type = CLOUD_API in Connection Health.',
        'If more than 24 hours have passed since onboarding, offboard and reconnect via Coexistence to reset the sync window.',
      ],
    };
  }

  return null;
}

/**
 * Strictly maps Meta message/echo types onto allowed Postgres `messages.content_type`
 * values so non-text mobile app echoes never fail the CHECK constraint.
 */
export function mapEchoContentType(metaType?: string | null): DbMessageContentType {
  switch ((metaType ?? '').toLowerCase()) {
    case 'image':
    case 'sticker':
      return 'image';
    case 'video':
      return 'video';
    case 'audio':
    case 'voice':
      return 'audio';
    case 'document':
      return 'document';
    case 'location':
      return 'location';
    case 'template':
      return 'template';
    case 'interactive':
    case 'button':
      return 'interactive';
    default:
      return 'text';
  }
}

export function buildSmbSyncDeadline(connectedAtIso: string): string {
  const baseMs = Date.parse(connectedAtIso);
  const effectiveMs = Number.isFinite(baseMs) ? baseMs : Date.now();
  return new Date(effectiveMs + SMB_SYNC_WINDOW_MS).toISOString();
}

export function isWithinSmbSyncWindow(
  deadlineOrConnectedAtIso?: string | null,
  options?: { isDeadline?: boolean; nowMs?: number },
): boolean {
  if (!deadlineOrConnectedAtIso) return false;
  const parsed = Date.parse(deadlineOrConnectedAtIso);
  if (!Number.isFinite(parsed)) return false;
  const deadlineMs = options?.isDeadline ? parsed : parsed + SMB_SYNC_WINDOW_MS;
  const nowMs = options?.nowMs ?? Date.now();
  return nowMs < deadlineMs;
}

export interface SmbSyncedContact {
  action: 'add' | 'remove' | 'edit' | string;
  phoneNumber: string;
  fullName?: string;
  firstName?: string;
}

/**
 * Extracts contact sync entries from a `smb_app_state_sync` webhook change value.
 */
export function extractSmbSyncContacts(value: unknown): SmbSyncedContact[] {
  if (!value || typeof value !== 'object') return [];
  const stateSync = (value as Record<string, unknown>).state_sync;
  if (!Array.isArray(stateSync)) return [];

  const contacts: SmbSyncedContact[] = [];
  for (const item of stateSync) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    if (entry.type !== 'contact') continue;
    const contact =
      entry.contact && typeof entry.contact === 'object'
        ? (entry.contact as Record<string, unknown>)
        : {};
    const phone =
      typeof contact.phone_number === 'string'
        ? contact.phone_number.replace(/\D/g, '')
        : '';
    if (!phone) continue;
    contacts.push({
      action: typeof entry.action === 'string' ? entry.action.toLowerCase() : 'add',
      phoneNumber: phone,
      fullName:
        typeof contact.full_name === 'string' && contact.full_name.trim()
          ? contact.full_name.trim()
          : undefined,
      firstName:
        typeof contact.first_name === 'string' && contact.first_name.trim()
          ? contact.first_name.trim()
          : undefined,
    });
  }
  return contacts;
}

export interface HistorySyncMessage {
  id: string;
  from?: string;
  to?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  image?: { id?: string; caption?: string; mime_type?: string };
  video?: { id?: string; caption?: string; mime_type?: string };
  document?: { id?: string; filename?: string; caption?: string; mime_type?: string };
  audio?: { id?: string; mime_type?: string };
  history_context?: { status?: string };
}

export interface HistorySyncThread {
  id: string; // customer phone number / WA ID
  messages: HistorySyncMessage[];
}

export interface HistorySyncChunk {
  phase?: string | number;
  chunkOrder?: number;
  progress?: number;
  threads: HistorySyncThread[];
  declined: boolean;
  errorCode?: number | null;
  errorMessage?: string | null;
}

/**
 * Extracts `history` sync chunks from Meta's webhook `value` payload.
 * Handles both thread batches and user-declined history error `2593109`.
 */
export function extractHistorySyncChunks(value: unknown): HistorySyncChunk[] {
  if (!value || typeof value !== 'object') return [];
  const history = (value as Record<string, unknown>).history;
  if (!Array.isArray(history)) return [];

  const chunks: HistorySyncChunk[] = [];
  for (const rawChunk of history) {
    if (!rawChunk || typeof rawChunk !== 'object') continue;
    const chunk = rawChunk as Record<string, unknown>;

    const errors = Array.isArray(chunk.errors) ? chunk.errors : [];
    if (errors.length > 0) {
      const firstErr = (errors[0] ?? {}) as Record<string, unknown>;
      const errCode = typeof firstErr.code === 'number' ? firstErr.code : null;
      const errMsg =
        typeof firstErr.message === 'string'
          ? firstErr.message
          : typeof firstErr.title === 'string'
            ? firstErr.title
            : 'History sync error';
      chunks.push({
        threads: [],
        declined: errCode === 2593109,
        errorCode: errCode,
        errorMessage: errMsg,
      });
      continue;
    }

    const meta =
      chunk.metadata && typeof chunk.metadata === 'object'
        ? (chunk.metadata as Record<string, unknown>)
        : {};
    const rawThreads = Array.isArray(chunk.threads) ? chunk.threads : [];
    const threads: HistorySyncThread[] = [];
    for (const rawThread of rawThreads) {
      if (!rawThread || typeof rawThread !== 'object') continue;
      const t = rawThread as Record<string, unknown>;
      const threadId = typeof t.id === 'string' ? t.id.replace(/\D/g, '') : '';
      const messages = Array.isArray(t.messages)
        ? (t.messages as HistorySyncMessage[]).filter(
            (m) => m && typeof m.id === 'string' && m.id.length > 0,
          )
        : [];
      if (threadId && messages.length > 0) {
        threads.push({ id: threadId, messages });
      }
    }

    const rawProgress = Number(meta.progress);
    const rawChunkOrder = Number(meta.chunk_order);
    chunks.push({
      phase:
        typeof meta.phase === 'string' || typeof meta.phase === 'number'
          ? meta.phase
          : undefined,
      chunkOrder: Number.isFinite(rawChunkOrder) ? rawChunkOrder : undefined,
      progress: Number.isFinite(rawProgress)
        ? Math.min(100, Math.max(0, Math.round(rawProgress)))
        : undefined,
      threads,
      declined: false,
    });
  }
  return chunks;
}

/**
 * Normalizes a Meta message status (including `history_context.status`) into
 * our DB `messages.status` enum.
 */
export function normalizeHistoryMessageStatus(
  status?: string | null,
): 'sent' | 'delivered' | 'read' | 'failed' {
  switch ((status ?? '').toUpperCase()) {
    case 'READ':
    case 'PLAYED':
      return 'read';
    case 'DELIVERED':
      return 'delivered';
    case 'ERROR':
    case 'FAILED':
      return 'failed';
    default:
      return 'sent';
  }
}
