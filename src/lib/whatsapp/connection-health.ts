import type {
  PhoneWebhookConfigInfo,
  SubscribedApp,
  TokenAppMetadata,
} from './meta-api';
import { isCanonicalWebhookUri } from './canonical-domain';
import { appSubscriptionState } from './waba-pairing';

export type ConnectionHealthStatus =
  | 'healthy'
  | 'partially_connected'
  | 'incoming_messages_not_verified'
  | 'outgoing_messages_not_verified'
  | 'subscription_missing'
  | 'token_expired'
  | 'webhook_routing_error'
  | 'database_mapping_error'
  | 'unknown'
  | 'action_required';

export type OnboardingStage =
  | 'not_connected'
  | 'account_connected'
  | 'outgoing_messaging_ready'
  | 'incoming_messaging_verified'
  | 'fully_operational';

export interface ConnectionHealthInput {
  expectedAppId: string | null;
  expectedWebhookHost: string;
  configPresent: boolean;
  tokenDecryptable: boolean;
  databaseHealthy: boolean;
  phoneNumberId: string | null;
  wabaId: string | null;
  registeredAt: string | null;
  subscribedAppsAt: string | null;
  lastRegistrationError: string | null;
  phoneMetadataOk: boolean;
  phoneMetadataError?: string | null;
  phoneWebhookConfig: PhoneWebhookConfigInfo | null;
  subscribedApps: SubscribedApp[];
  wabaSubError?: string | null;
  tokenMetadata: TokenAppMetadata | null;
  lastInboundAt: string | null;
  lastOutboundAt: string | null;
  lastStatusAt: string | null;
  lastFailedReason: string | null;
  /** True when the number runs in WhatsApp Business App Coexistence mode. */
  isOnBizApp?: boolean;
  /** Optional clock override for deterministic unit tests. */
  now?: Date;
  /** Maximum age in days for lastInboundAt to prove active inbound traffic (default 7). */
  inboundRecencyDays?: number;
}

export interface ConnectionHealthEvaluation {
  status: ConnectionHealthStatus;
  onboardingStage: OnboardingStage;
  effectiveCallbackUrl: string;
  appIdMatch: boolean | null;
  phoneOverrideConflict: string | null;
  wabaOverrideConflict: string | null;
  tokenAppMismatch: boolean;
  tokenExpired: boolean;
  inboundTrafficStale: boolean;
  missingPermissions: string[];
  issues: string[];
  checks: {
    databaseMapping: boolean;
    tokenValid: boolean;
    outgoingReady: boolean;
    phoneNumberRegistered: boolean;
    wabaSubscribedToApp: boolean;
    webhookRoutingClean: boolean;
    inboundTrafficObserved: boolean;
  };
}

const REQUIRED_SCOPES = [
  'whatsapp_business_messaging',
  'whatsapp_business_management',
];

function callbackMatchesExpectedHost(
  uri: string | null | undefined,
  expectedHost: string,
): boolean {
  if (!uri || !uri.trim()) return true;
  return isCanonicalWebhookUri(uri, expectedHost);
}

const DEFAULT_INBOUND_RECENCY_DAYS = 7;

function parseValidTimeMs(ts: string | null | undefined): number | null {
  if (!ts) return null;
  const ms = Date.parse(ts);
  return Number.isFinite(ms) ? ms : null;
}

function evaluateInboundFreshness(args: {
  lastInboundAt: string | null;
  registeredAt: string | null;
  subscribedAppsAt: string | null;
  nowMs: number;
  recencyWindowMs: number;
}): { observed: boolean; stale: boolean; reason: string | null } {
  const inboundMs = parseValidTimeMs(args.lastInboundAt);
  if (inboundMs === null) {
    return { observed: false, stale: false, reason: null };
  }

  const regMs = parseValidTimeMs(args.registeredAt);
  if (regMs !== null && inboundMs < regMs) {
    return {
      observed: false,
      stale: true,
      reason: `Historical inbound message (${args.lastInboundAt}) predates current registration (${args.registeredAt}) and does not prove active inbound routing.`,
    };
  }

  const subMs = parseValidTimeMs(args.subscribedAppsAt);
  if (subMs !== null && inboundMs < subMs) {
    return {
      observed: false,
      stale: true,
      reason: `Historical inbound message (${args.lastInboundAt}) predates current WABA subscription (${args.subscribedAppsAt}) and does not prove active inbound routing.`,
    };
  }

  if (args.nowMs - inboundMs > args.recencyWindowMs) {
    return {
      observed: false,
      stale: true,
      reason: `Latest recorded inbound message (${args.lastInboundAt}) is older than ${Math.round(args.recencyWindowMs / 86_400_000)} days; send a live test message to verify active inbound delivery.`,
    };
  }

  return { observed: true, stale: false, reason: null };
}

export function evaluateWhatsAppConnectionHealth(
  input: ConnectionHealthInput,
): ConnectionHealthEvaluation {
  const issues: string[] = [];

  if (!input.databaseHealthy) {
    return {
      status: 'database_mapping_error',
      onboardingStage: 'not_connected',
      effectiveCallbackUrl: `https://${input.expectedWebhookHost}/api/whatsapp/webhook`,
      appIdMatch: null,
      phoneOverrideConflict: null,
      wabaOverrideConflict: null,
      tokenAppMismatch: false,
      tokenExpired: false,
      inboundTrafficStale: false,
      missingPermissions: [],
      issues: ['Database connectivity or whatsapp_config mapping query failed.'],
      checks: {
        databaseMapping: false,
        tokenValid: false,
        outgoingReady: false,
        phoneNumberRegistered: false,
        wabaSubscribedToApp: false,
        webhookRoutingClean: false,
        inboundTrafficObserved: false,
      },
    };
  }

  if (!input.configPresent) {
    return {
      status: 'action_required',
      onboardingStage: 'not_connected',
      effectiveCallbackUrl: `https://${input.expectedWebhookHost}/api/whatsapp/webhook`,
      appIdMatch: null,
      phoneOverrideConflict: null,
      wabaOverrideConflict: null,
      tokenAppMismatch: false,
      tokenExpired: false,
      inboundTrafficStale: false,
      missingPermissions: [],
      issues: ['No WhatsApp configuration saved for this workspace.'],
      checks: {
        databaseMapping: true,
        tokenValid: false,
        outgoingReady: false,
        phoneNumberRegistered: false,
        wabaSubscribedToApp: false,
        webhookRoutingClean: false,
        inboundTrafficObserved: false,
      },
    };
  }

  if (!input.tokenDecryptable) {
    return {
      status: 'token_expired',
      onboardingStage: 'account_connected',
      effectiveCallbackUrl: `https://${input.expectedWebhookHost}/api/whatsapp/webhook`,
      appIdMatch: null,
      phoneOverrideConflict: null,
      wabaOverrideConflict: null,
      tokenAppMismatch: false,
      tokenExpired: true,
      inboundTrafficStale: false,
      missingPermissions: [],
      issues: [
        'Stored access token could not be decrypted with ENCRYPTION_KEY. Re-enter token.',
      ],
      checks: {
        databaseMapping: true,
        tokenValid: false,
        outgoingReady: false,
        phoneNumberRegistered: Boolean(input.registeredAt),
        wabaSubscribedToApp: false,
        webhookRoutingClean: false,
        inboundTrafficObserved: false,
      },
    };
  }

  const tokenExpired = input.tokenMetadata?.isValid === false;
  if (tokenExpired) {
    issues.push('Meta access token is expired or revoked (/debug_token invalid).');
  }

  const expectedApp = input.expectedAppId?.trim() || null;
  const tokenAppMismatch = Boolean(
    expectedApp &&
      input.tokenMetadata?.appId &&
      input.tokenMetadata.appId !== expectedApp,
  );
  if (tokenAppMismatch) {
    issues.push(
      `Access token belongs to Meta App ${input.tokenMetadata?.application ?? input.tokenMetadata?.appId} (${input.tokenMetadata?.appId}), not expected App ${expectedApp}.`,
    );
  }

  const missingPermissions =
    input.tokenMetadata && input.tokenMetadata.scopes.length > 0
      ? REQUIRED_SCOPES.filter((s) => !input.tokenMetadata!.scopes.includes(s))
      : [];
  if (missingPermissions.length > 0) {
    issues.push(`Missing Meta permissions: ${missingPermissions.join(', ')}`);
  }

  if (!input.phoneMetadataOk) {
    issues.push(
      input.phoneMetadataError ??
        'Could not verify Phone Number ID metadata with Meta Graph API.',
    );
  }

  // Level 1 precedence: Phone-number webhook_configuration override
  const phoneOverride = input.phoneWebhookConfig?.overrideCallbackUri ?? null;
  const phoneOverrideConflict =
    phoneOverride && !callbackMatchesExpectedHost(phoneOverride, input.expectedWebhookHost)
      ? phoneOverride
      : null;
  if (phoneOverrideConflict) {
    issues.push(
      `Level 1 Phone Number webhook_configuration override routes events to "${phoneOverrideConflict}" instead of ${input.expectedWebhookHost}.`,
    );
  }

  // Level 2 precedence: WABA subscribed_apps & override_callback_uri
  const subState = appSubscriptionState(input.subscribedApps, expectedApp);
  const matchedSub = expectedApp
    ? input.subscribedApps.find(
        (s) => s.whatsapp_business_api_data?.id === expectedApp,
      )
    : input.subscribedApps[0];
  const wabaOverride = matchedSub?.override_callback_uri ?? null;
  const wabaOverrideConflict =
    wabaOverride && !callbackMatchesExpectedHost(wabaOverride, input.expectedWebhookHost)
      ? wabaOverride
      : null;
  if (wabaOverrideConflict) {
    issues.push(
      `Level 2 WABA override_callback_uri routes events to "${wabaOverrideConflict}" instead of ${input.expectedWebhookHost}.`,
    );
  }

  if (input.wabaSubError) {
    issues.push(`WABA subscription query failed: ${input.wabaSubError}`);
  } else if (!input.wabaId) {
    issues.push('Missing WABA ID on whatsapp_config row.');
  } else if (!subState.subscribed) {
    issues.push('WABA has 0 subscribed Meta apps.');
  } else if (subState.appIdMatch === false) {
    const otherApps = input.subscribedApps
      .map(
        (s) =>
          `${s.whatsapp_business_api_data?.name ?? 'App'} (${s.whatsapp_business_api_data?.id ?? '?'})`,
      )
      .join(', ');
    issues.push(
      `WABA is subscribed to [${otherApps}], NOT expected Meta App ${expectedApp}.`,
    );
  }

  if (input.lastRegistrationError) {
    issues.push(`Last registration error: ${input.lastRegistrationError}`);
  }

  const effectiveCallbackUrl =
    phoneOverride ??
    wabaOverride ??
    `https://${input.expectedWebhookHost}/api/whatsapp/webhook`;

  const wabaSubscribedToApp =
    subState.subscribed && subState.appIdMatch !== false && !input.wabaSubError;
  const webhookRoutingClean = !phoneOverrideConflict && !wabaOverrideConflict;
  const outgoingReady = input.phoneMetadataOk && !tokenExpired;
  const recencyDays = input.inboundRecencyDays ?? DEFAULT_INBOUND_RECENCY_DAYS;
  const nowMs = (input.now ?? new Date()).getTime();
  const inboundCheck = evaluateInboundFreshness({
    lastInboundAt: input.lastInboundAt,
    registeredAt: input.registeredAt,
    subscribedAppsAt: input.subscribedAppsAt,
    nowMs,
    recencyWindowMs: recencyDays * 86_400_000,
  });
  const inboundTrafficObserved = inboundCheck.observed;
  const inboundTrafficStale = inboundCheck.stale;
  if (inboundCheck.reason) {
    issues.push(inboundCheck.reason);
  }
  const isCoexistence = Boolean(
    input.isOnBizApp ?? input.phoneWebhookConfig?.isOnBizApp,
  );
  const phoneNumberRegistered =
    Boolean(input.registeredAt) ||
    (isCoexistence && input.phoneWebhookConfig?.platformType === 'CLOUD_API');

  // Determine overall granular status (never mark healthy solely because outgoing works!)
  let status: ConnectionHealthStatus;
  if (tokenExpired) {
    status = 'token_expired';
  } else if (phoneOverrideConflict || wabaOverrideConflict) {
    status = 'webhook_routing_error';
  } else if (!wabaSubscribedToApp || tokenAppMismatch) {
    status = 'subscription_missing';
  } else if (!outgoingReady) {
    status = 'outgoing_messages_not_verified';
  } else if (!phoneNumberRegistered || !inboundTrafficObserved) {
    status = 'incoming_messages_not_verified';
  } else if (issues.length > 0) {
    status = 'partially_connected';
  } else {
    status = 'healthy';
  }

  let onboardingStage: OnboardingStage;
  if (status === 'healthy') {
    onboardingStage = 'fully_operational';
  } else if (
    outgoingReady &&
    wabaSubscribedToApp &&
    webhookRoutingClean &&
    phoneNumberRegistered &&
    inboundTrafficObserved
  ) {
    onboardingStage = 'incoming_messaging_verified';
  } else if (outgoingReady) {
    onboardingStage = 'outgoing_messaging_ready';
  } else {
    onboardingStage = 'account_connected';
  }

  return {
    status,
    onboardingStage,
    effectiveCallbackUrl,
    appIdMatch: subState.appIdMatch,
    phoneOverrideConflict,
    wabaOverrideConflict,
    tokenAppMismatch,
    tokenExpired,
    inboundTrafficStale,
    missingPermissions,
    issues,
    checks: {
      databaseMapping: true,
      tokenValid: !tokenExpired && missingPermissions.length === 0,
      outgoingReady,
      phoneNumberRegistered,
      wabaSubscribedToApp,
      webhookRoutingClean,
      inboundTrafficObserved,
    },
  };
}
