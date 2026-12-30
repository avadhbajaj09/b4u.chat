import { describe, expect, it } from 'vitest';
import {
  extractRequestHostname,
  getCanonicalOAuthCallbackUrl,
  getCanonicalProductionHost,
  getCanonicalWebhookUrl,
  isCanonicalWebhookUri,
  isWwwCanonicalRedirectCandidate,
  isWwwMirrorWebhookUri,
} from './canonical-domain';
import {
  evaluateWhatsAppConnectionHealth,
  type ConnectionHealthInput,
} from './connection-health';

function healthyInput(
  overrides: Partial<ConnectionHealthInput> = {},
): ConnectionHealthInput {
  return {
    expectedAppId: '1543169234022851',
    expectedWebhookHost: 'b4u.chat',
    configPresent: true,
    tokenDecryptable: true,
    databaseHealthy: true,
    phoneNumberId: '1357191894147263',
    wabaId: '4280523502212475',
    registeredAt: '2026-12-10T03:00:00Z',
    subscribedAppsAt: '2026-12-10T03:00:00Z',
    lastRegistrationError: null,
    phoneMetadataOk: true,
    phoneWebhookConfig: {
      id: '1357191894147263',
      displayPhoneNumber: '+91 99931 97533',
      verifiedName: 'Gokuldas Public school',
      qualityRating: 'GREEN',
      platformType: 'CLOUD_API',
      phoneStatus: 'CONNECTED',
      overrideCallbackUri: null,
      application: null,
    },
    subscribedApps: [
      {
        whatsapp_business_api_data: {
          id: '1543169234022851',
          name: 'b4u.chat',
          link: 'https://b4u.chat',
        },
      },
    ],
    tokenMetadata: {
      appId: '1543169234022851',
      application: 'b4u.chat',
      isValid: true,
      expiresAt: 0,
      dataAccessExpiresAt: 0,
      scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
    },
    lastInboundAt: '2026-12-10T03:05:00Z',
    lastOutboundAt: '2026-12-10T03:04:00Z',
    lastStatusAt: '2026-12-10T03:04:05Z',
    lastFailedReason: null,
    now: new Date('2026-12-10T04:00:00Z'),
    ...overrides,
  };
}

describe('evaluateWhatsAppConnectionHealth', () => {
  it('marks fully verified accounts with inbound traffic as healthy / fully_operational', () => {
    const res = evaluateWhatsAppConnectionHealth(healthyInput());
    expect(res.status).toBe('healthy');
    expect(res.onboardingStage).toBe('fully_operational');
    expect(res.issues).toHaveLength(0);
    expect(res.checks.inboundTrafficObserved).toBe(true);
  });

  it('never marks an account healthy merely because outgoing templates succeed', () => {
    const res = evaluateWhatsAppConnectionHealth(
      healthyInput({
        registeredAt: null,
        lastInboundAt: null,
      }),
    );
    expect(res.status).toBe('incoming_messages_not_verified');
    expect(res.onboardingStage).toBe('outgoing_messaging_ready');
  });

  it('flags Level 1 Phone Number webhook_configuration override pointing to legacy domain', () => {
    const res = evaluateWhatsAppConnectionHealth(
      healthyInput({
        phoneWebhookConfig: {
          id: '1379464058575093',
          displayPhoneNumber: '+91 72823 16090',
          verifiedName: 'Maruti Cab',
          qualityRating: 'GREEN',
          platformType: 'CLOUD_API',
          phoneStatus: 'CONNECTED',
          overrideCallbackUri: 'https://shikhabajaj.online/api/whatsapp/webhook',
          application: null,
        },
      }),
    );
    expect(res.status).toBe('webhook_routing_error');
    expect(res.phoneOverrideConflict).toBe(
      'https://shikhabajaj.online/api/whatsapp/webhook',
    );
    expect(res.checks.webhookRoutingClean).toBe(false);
  });

  it('flags Level 2 WABA override_callback_uri pointing away from b4u.chat', () => {
    const res = evaluateWhatsAppConnectionHealth(
      healthyInput({
        subscribedApps: [
          {
            whatsapp_business_api_data: {
              id: '1543169234022851',
              name: 'b4u.chat',
            },
            override_callback_uri: 'https://old-n8n.example.com/webhook',
          },
        ],
      }),
    );
    expect(res.status).toBe('webhook_routing_error');
    expect(res.wabaOverrideConflict).toBe('https://old-n8n.example.com/webhook');
  });

  it('flags WABA subscribed to a different Meta App or missing subscription', () => {
    const wrongApp = evaluateWhatsAppConnectionHealth(
      healthyInput({
        subscribedApps: [
          {
            whatsapp_business_api_data: {
              id: '999999999999999',
              name: 'shikhabajaj.online',
            },
          },
        ],
      }),
    );
    expect(wrongApp.status).toBe('subscription_missing');
    expect(wrongApp.appIdMatch).toBe(false);

    const noSub = evaluateWhatsAppConnectionHealth(
      healthyInput({ subscribedApps: [] }),
    );
    expect(noSub.status).toBe('subscription_missing');
  });

  it('flags tokens issued by a wrong Meta App or expired/undecryptable tokens', () => {
    const wrongTokenApp = evaluateWhatsAppConnectionHealth(
      healthyInput({
        tokenMetadata: {
          appId: '888888888888888',
          application: 'Legacy App',
          isValid: true,
          expiresAt: 0,
          dataAccessExpiresAt: 0,
          scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
        },
      }),
    );
    expect(wrongTokenApp.status).toBe('subscription_missing');
    expect(wrongTokenApp.tokenAppMismatch).toBe(true);

    const expired = evaluateWhatsAppConnectionHealth(
      healthyInput({
        tokenMetadata: {
          appId: '1543169234022851',
          application: 'b4u.chat',
          isValid: false,
          expiresAt: 1,
          dataAccessExpiresAt: 1,
          scopes: [],
        },
      }),
    );
    expect(expired.status).toBe('token_expired');

    const corrupt = evaluateWhatsAppConnectionHealth(
      healthyInput({ tokenDecryptable: false }),
    );
    expect(corrupt.status).toBe('token_expired');
  });

  it('detects DB mapping errors and unconfigured accounts cleanly', () => {
    const dbErr = evaluateWhatsAppConnectionHealth(
      healthyInput({ databaseHealthy: false }),
    );
    expect(dbErr.status).toBe('database_mapping_error');

    const unconfigured = evaluateWhatsAppConnectionHealth(
      healthyInput({ configPresent: false }),
    );
    expect(unconfigured.status).toBe('action_required');
    expect(unconfigured.onboardingStage).toBe('not_connected');

    const wwwOverride = evaluateWhatsAppConnectionHealth(
      healthyInput({
        subscribedApps: [
          {
            whatsapp_business_api_data: {
              id: '1543169234022851',
              name: 'b4u.chat',
            },
            override_callback_uri: 'https://www.b4u.chat/api/whatsapp/webhook',
          },
        ],
      }),
    );
    expect(wwwOverride.status).toBe('webhook_routing_error');
    expect(wwwOverride.onboardingStage).toBe('outgoing_messaging_ready');
    expect(wwwOverride.checks.webhookRoutingClean).toBe(false);
    expect(wwwOverride.wabaOverrideConflict).toBe(
      'https://www.b4u.chat/api/whatsapp/webhook',
    );
  });

  it('rejects historical/stale inbound traffic as proof of current connectivity', () => {
    const preSub = evaluateWhatsAppConnectionHealth(
      healthyInput({
        subscribedAppsAt: '2026-12-10T03:00:00Z',
        lastInboundAt: '2026-11-17T11:13:02Z',
        lastOutboundAt: '2026-12-10T03:11:24Z',
      }),
    );
    expect(preSub.status).toBe('incoming_messages_not_verified');
    expect(preSub.onboardingStage).toBe('outgoing_messaging_ready');
    expect(preSub.checks.inboundTrafficObserved).toBe(false);
    expect(preSub.inboundTrafficStale).toBe(true);

    const aged = evaluateWhatsAppConnectionHealth(
      healthyInput({
        registeredAt: '2026-11-01T00:00:00Z',
        subscribedAppsAt: '2026-11-01T00:00:00Z',
        lastInboundAt: '2026-11-17T11:13:02Z',
        now: new Date('2026-12-10T04:00:00Z'),
      }),
    );
    expect(aged.status).toBe('incoming_messages_not_verified');
    expect(aged.checks.inboundTrafficObserved).toBe(false);
    expect(aged.inboundTrafficStale).toBe(true);
  });

  it('enforces canonical domain URL normalization, redirect rules, and strict webhook URI checks', () => {
    expect(getCanonicalProductionHost('https://www.b4u.chat')).toBe('b4u.chat');
    expect(getCanonicalWebhookUrl('https://www.b4u.chat')).toBe(
      'https://b4u.chat/api/whatsapp/webhook',
    );
    expect(getCanonicalOAuthCallbackUrl('https://www.b4u.chat/')).toBe(
      'https://b4u.chat/api/whatsapp/oauth/callback',
    );
    expect(isCanonicalWebhookUri('https://b4u.chat/api/whatsapp/webhook')).toBe(true);
    expect(isCanonicalWebhookUri('https://www.b4u.chat/api/whatsapp/webhook')).toBe(false);
    expect(isWwwMirrorWebhookUri('https://www.b4u.chat/api/whatsapp/webhook')).toBe(true);
    expect(isWwwMirrorWebhookUri('https://shikhabajaj.online/api/whatsapp/webhook')).toBe(false);
    expect(isCanonicalWebhookUri('https://b4u.chat/api/whatsapp/webhook/')).toBe(false);
    expect(isCanonicalWebhookUri('http://b4u.chat/api/whatsapp/webhook')).toBe(false);
    expect(isCanonicalWebhookUri('https://shikhabajaj.online/api/whatsapp/webhook')).toBe(false);

    expect(
      extractRequestHostname({
        headers: new Headers({ 'x-forwarded-host': 'www.b4u.chat:443, proxy.local', host: '0.0.0.0:3000' }),
        nextUrl: { hostname: '0.0.0.0' },
      }),
    ).toBe('www.b4u.chat');
    expect(
      isWwwCanonicalRedirectCandidate({
        hostname: 'www.b4u.chat',
        pathname: '/settings',
        method: 'GET',
      }),
    ).toBe(true);
    expect(
      isWwwCanonicalRedirectCandidate({
        hostname: 'www.b4u.chat',
        pathname: '/api/whatsapp/webhook',
        method: 'POST',
      }),
    ).toBe(false);
    expect(
      isWwwCanonicalRedirectCandidate({
        hostname: 'www.b4u.chat',
        pathname: '/api/whatsapp/webhook',
        method: 'GET',
      }),
    ).toBe(false);
  });

  it('treats Coexistence numbers (isOnBizApp=true, CLOUD_API) as registered without /register', () => {
    const result = evaluateWhatsAppConnectionHealth(
      healthyInput({
        registeredAt: null,
        isOnBizApp: true,
        phoneWebhookConfig: {
          id: '123456',
          displayPhoneNumber: '+91 94795 12228',
          verifiedName: 'Test Coexistence',
          qualityRating: 'GREEN',
          platformType: 'CLOUD_API',
          phoneStatus: 'CONNECTED',
          isOnBizApp: true,
          overrideCallbackUri: null,
          application: null,
        },
      }),
    );
    expect(result.checks.phoneNumberRegistered).toBe(true);
    expect(result.status).toBe('healthy');
    expect(result.onboardingStage).toBe('fully_operational');
  });
});
