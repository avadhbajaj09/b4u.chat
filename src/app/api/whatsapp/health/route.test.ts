import { describe, expect, it, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  subscribeWabaToApp: vi.fn(),
  clearPhoneWebhookOverride: vi.fn(),
  getSubscribedApps: vi.fn(),
  getPhoneWebhookConfiguration: vi.fn(),
  verifyPhoneNumber: vi.fn(),
  debugMetaAccessToken: vi.fn(),
  updateCalls: [] as Record<string, unknown>[],
  state: {
    configRow: {
      account_id: 'acc-1',
      phone_number_id: '1379464058575093',
      waba_id: '2200919450474685',
      access_token: 'enc-token',
      verify_token: 'enc-verify',
      registered_at: '2026-12-10T03:00:00Z',
      subscribed_apps_at: '2026-12-10T03:00:00Z',
      last_registration_error: null as string | null,
    },
    lastInboundAt: '2026-11-17T11:13:02Z' as string | null,
    lastOutboundAt: '2026-12-10T03:11:24Z' as string | null,
  },
}));

vi.mock('@/lib/auth/account', () => ({
  requireRole: mocks.requireRole,
  toErrorResponse: (e: unknown) =>
    new Response(JSON.stringify({ error: String(e) }), { status: 403 }),
}));

vi.mock('@/lib/whatsapp/encryption', () => ({
  decrypt: (v: string) => `dec:${v}`,
}));

vi.mock('@/lib/whatsapp/meta-api', () => ({
  subscribeWabaToApp: mocks.subscribeWabaToApp,
  clearPhoneWebhookOverride: mocks.clearPhoneWebhookOverride,
  getSubscribedApps: mocks.getSubscribedApps,
  getPhoneWebhookConfiguration: mocks.getPhoneWebhookConfiguration,
  verifyPhoneNumber: mocks.verifyPhoneNumber,
  debugMetaAccessToken: mocks.debugMetaAccessToken,
  sendTemplateMessage: vi.fn(),
  sendTextMessage: vi.fn(),
}));

vi.mock('@/lib/flows/admin-client', () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      if (table === 'whatsapp_config') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: mocks.state.configRow, error: null }),
            }),
          }),
          update: (patch: Record<string, unknown>) => {
            mocks.updateCalls.push(patch);
            return {
              eq: async () => ({ error: null }),
            };
          },
        };
      }
      if (table === 'messages') {
        return {
          select: () => ({
            eq: (_col: string, _val: string) => ({
              eq: (_col2: string, val2: string) => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => {
                      if (val2 === 'customer') {
                        return {
                          data: mocks.state.lastInboundAt
                            ? { created_at: mocks.state.lastInboundAt }
                            : null,
                        };
                      }
                      return { data: null };
                    },
                  }),
                }),
              }),
              in: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => ({
                      data: mocks.state.lastOutboundAt
                        ? { created_at: mocks.state.lastOutboundAt, status: 'sent' }
                        : null,
                    }),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    },
  }),
}));

describe('/api/whatsapp/health Repair Subscription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateCalls.length = 0;
    vi.stubEnv('META_APP_ID', '1543169234022851');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://b4u.chat');
    mocks.requireRole.mockResolvedValue({ accountId: 'acc-1', userId: 'user-1' });
    mocks.verifyPhoneNumber.mockResolvedValue({});
    mocks.debugMetaAccessToken.mockResolvedValue({
      appId: '1543169234022851',
      application: 'b4u.chat',
      isValid: true,
      expiresAt: 0,
      dataAccessExpiresAt: 0,
      scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
    });
  });

  it('rejects foreign non-canonical override URIs, strips stale www mirror back to App Default, and clears Level 1 overrides without removing unrelated apps', async () => {
    const { POST } = await import('./route');

    const badReq = new Request('https://b4u.chat/api/whatsapp/health', {
      method: 'POST',
      body: JSON.stringify({
        action: 'repair_subscription',
        confirm: true,
        overrideCallbackUri: 'https://shikhabajaj.online/api/whatsapp/webhook',
      }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);
    expect(mocks.subscribeWabaToApp).not.toHaveBeenCalled();

    // Level 1 override present initially, then cleared; Business Agent preserved in Level 2
    mocks.getPhoneWebhookConfiguration
      .mockResolvedValueOnce({
        id: '1379464058575093',
        displayPhoneNumber: '+91 72823 16090',
        verifiedName: 'Maruti Cab',
        qualityRating: 'GREEN',
        platformType: 'CLOUD_API',
        phoneStatus: 'CONNECTED',
        overrideCallbackUri: 'https://shikhabajaj.online/api/whatsapp/webhook',
        application: null,
      })
      .mockResolvedValue({
        id: '1379464058575093',
        displayPhoneNumber: '+91 72823 16090',
        verifiedName: 'Maruti Cab',
        qualityRating: 'GREEN',
        platformType: 'CLOUD_API',
        phoneStatus: 'CONNECTED',
        overrideCallbackUri: null,
        application: null,
      });

    mocks.getSubscribedApps.mockResolvedValue([
      { whatsapp_business_api_data: { id: '1543169234022851', name: 'b4u.chat' } },
      { whatsapp_business_api_data: { id: '1143680903703881', name: 'Business Agent' } },
    ]);

    const repairReq = new Request('https://b4u.chat/api/whatsapp/health', {
      method: 'POST',
      body: JSON.stringify({
        action: 'repair_subscription',
        confirm: true,
        overrideCallbackUri: 'https://www.b4u.chat/api/whatsapp/webhook',
      }),
    });
    const repairRes = await POST(repairReq);
    const json = await repairRes.json();

    expect(repairRes.status).toBe(200);
    expect(mocks.clearPhoneWebhookOverride).toHaveBeenCalledTimes(1);
    // Clears WABA override (no overrideCallbackUri forwarded to Meta)
    expect(mocks.subscribeWabaToApp).toHaveBeenCalledWith({
      wabaId: '2200919450474685',
      accessToken: 'dec:enc-token',
    });
    expect(json.repaired).toBe(true);
    expect(json.evaluation.checks.webhookRoutingClean).toBe(true);
    expect(json.evaluation.checks.wabaSubscribedToApp).toBe(true);
    // Historical Nov 17 inbound MUST NOT mark inboundTrafficObserved true!
    expect(json.evaluation.checks.inboundTrafficObserved).toBe(false);
    expect(json.evaluation.inboundTrafficStale).toBe(true);
    expect(json.evaluation.status).toBe('incoming_messages_not_verified');
  });
});
