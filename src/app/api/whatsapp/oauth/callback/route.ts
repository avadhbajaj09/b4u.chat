import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient, type SupabaseClient } from '@supabase/supabase-js';
import { encrypt } from '@/lib/whatsapp/encryption';
import {
  clearPhoneWebhookOverride,
  getPhoneWebhookConfiguration,
  getSubscribedApps,
  subscribeWabaToApp,
  triggerSmbAppDataSync,
} from '@/lib/whatsapp/meta-api';
import {
  buildSmbSyncDeadline,
  explainCoexistenceError,
  isWithinSmbSyncWindow,
  type WhatsAppOnboardingMode,
} from '@/lib/whatsapp/coexistence';
import { appSubscriptionState } from '@/lib/whatsapp/waba-pairing';
import {
  getCanonicalOAuthCallbackUrl,
  getCanonicalProductionHost,
  getCanonicalProductionOrigin,
  isCanonicalWebhookUri,
} from '@/lib/whatsapp/canonical-domain';
import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

const OAUTH_STATE_COOKIE = 'b4u_wa_oauth_state';

function getAdminClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

const META_APP_ID = process.env.META_APP_ID?.trim() || '';
const META_APP_SECRET = process.env.META_APP_SECRET?.split(',')[0]?.trim() || '';
const META_SYSTEM_USER_TOKEN = process.env.META_SYSTEM_USER_TOKEN?.trim() || '';
const SITE_URL = getCanonicalProductionOrigin();
const REDIRECT_URI = getCanonicalOAuthCallbackUrl();

interface TokenExchangeResponse {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  error?: {
    message: string;
    type: string;
    code: number;
    fbtrace_id?: string;
  };
}

interface DebugTokenResponse {
  data?: {
    app_id?: string;
    type?: string;
    is_valid?: boolean;
    granular_scopes?: Array<{
      scope: string;
      target_ids?: string[];
    }>;
  };
  error?: {
    message: string;
  };
}

interface PhoneNumbersResponse {
  data?: Array<{
    id: string;
    verified_name?: string;
    display_phone_number?: string;
    quality_rating?: string;
    is_on_biz_app?: boolean;
  }>;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statesMatch(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function renderAuthResultHtml(options: {
  success: boolean;
  message: string;
  error?: string;
  targetOrigin?: string;
}) {
  const { success, message, error } = options;
  const targetOrigin = options.targetOrigin || SITE_URL;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${success ? 'WhatsApp Connected' : 'Connection Incomplete'}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      background: #0f172a;
      color: #f8fafc;
      text-align: center;
      padding: 20px;
    }
    .card {
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 20px;
      padding: 32px 24px;
      max-width: 440px;
      width: 100%;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: ${success ? 'rgba(37, 211, 102, 0.15)' : 'rgba(239, 68, 68, 0.15)'};
      color: ${success ? '#25d366' : '#ef4444'};
      font-size: 28px;
      margin-bottom: 16px;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 20px;
      font-weight: 700;
      color: ${success ? '#f8fafc' : '#ef4444'};
    }
    p {
      margin: 0 0 16px;
      color: #94a3b8;
      font-size: 14px;
      line-height: 1.5;
    }
    .error-box {
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 12px;
      color: #fca5a5;
      margin-bottom: 20px;
      text-align: left;
      word-break: break-word;
      line-height: 1.4;
    }
    .btn {
      display: inline-block;
      padding: 10px 24px;
      background: ${success ? '#25d366' : '#334155'};
      color: white;
      text-decoration: none;
      border-radius: 12px;
      font-weight: 600;
      font-size: 14px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn:hover {
      background: ${success ? '#22c55e' : '#475569'};
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${success ? '✓' : '✕'}</div>
    <h2>${success ? 'WhatsApp Connected!' : 'Connection Incomplete'}</h2>
    <p>${escapeHtml(message)}</p>
    ${
      error
        ? `<div class="error-box"><strong>Details:</strong> ${escapeHtml(error)}</div>`
        : ''
    }
    <button onclick="window.close()" class="btn">Close This Window</button>
  </div>
  <script>
    try {
      if (window.opener) {
        window.opener.postMessage({
          type: '${success ? 'WA_EMBEDDED_SIGNUP_SUCCESS' : 'WA_EMBEDDED_SIGNUP_ERROR'}',
          connected: ${success},
          error: ${JSON.stringify(error || null)}
        }, ${JSON.stringify(targetOrigin)});
        if (${success}) {
          setTimeout(() => window.close(), 1500);
        }
      }
    } catch (e) {
      console.warn('Opener postMessage error:', e);
    }
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: success ? 200 : 400,
    headers: { 'Content-Type': 'text/html' },
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');
  const errorCode = searchParams.get('error_code');

  if (error || !code) {
    const guide = explainCoexistenceError(errorCode, errorDescription || error);
    console.error('[OAuth Callback GET] Error from Meta:', errorCode, error);
    return renderAuthResultHtml({
      success: false,
      message: guide?.title || errorDescription || error || 'Missing authorization code from Meta',
      error: guide?.summary || errorDescription || error || 'Missing code',
    });
  }

  // Verify CSRF state when the redirect-dialog fallback initiated the flow with a state cookie.
  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  if (expectedState && !statesMatch(expectedState, state)) {
    return renderAuthResultHtml({
      success: false,
      message: 'OAuth state mismatch. Please restart the connection from B4U.chat.',
      error: 'Invalid CSRF state parameter',
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const returnUrl = `/api/whatsapp/oauth/callback?code=${encodeURIComponent(code)}${state ? `&state=${encodeURIComponent(state)}` : ''}`;
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(returnUrl)}`, SITE_URL));
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle();

  const accountId = profile?.account_id;
  if (!accountId) {
    return renderAuthResultHtml({
      success: false,
      message: 'No active business account linked to your user profile',
      error: 'No account linked',
    });
  }

  try {
    const exchangeResult = await completeOAuthOnboarding({
      code,
      accountId,
      userId: user.id,
      supabaseClient: supabase,
      redirectUri: REDIRECT_URI,
      syncHistory: false,
    });

    if (!exchangeResult.success) {
      return renderAuthResultHtml({
        success: false,
        message: exchangeResult.error || 'Connection failed with Meta API',
        error: exchangeResult.error,
      });
    }

    const response = renderAuthResultHtml({
      success: true,
      message:
        exchangeResult.connectionMode === 'coexistence'
          ? 'Your existing WhatsApp Business app is now linked via Coexistence!'
          : 'Your WhatsApp Business Account is now linked and ready to send messages!',
    });
    if (expectedState) {
      response.cookies.delete(OAUTH_STATE_COOKIE);
    }
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error during OAuth exchange';
    console.error('[OAuth Callback GET] Unexpected failure:', message);
    return renderAuthResultHtml({
      success: false,
      message,
      error: message,
    });
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle();

  const accountId = profile?.account_id;
  if (!accountId) {
    return NextResponse.json({ error: 'No account linked to profile' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      code?: string;
      waba_id?: string;
      phone_number_id?: string;
      business_portfolio_id?: string;
      onboarding_mode?: WhatsAppOnboardingMode;
      is_on_biz_app?: boolean;
      sync_history?: boolean;
    };

    if (!body.code && !body.waba_id) {
      return NextResponse.json(
        { error: 'Missing authorization code or WABA ID' },
        { status: 400 },
      );
    }

    const result = await completeOAuthOnboarding({
      code: body.code,
      accountId,
      userId: user.id,
      supabaseClient: supabase,
      providedWabaId: body.waba_id,
      providedPhoneNumberId: body.phone_number_id,
      providedBusinessPortfolioId: body.business_portfolio_id,
      requestedMode: body.onboarding_mode,
      reportedIsOnBizApp: body.is_on_biz_app,
      syncHistory: Boolean(body.sync_history),
    });

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error,
          troubleshooting: result.troubleshooting ?? null,
        },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      waba_id: result.wabaId,
      phone_number_id: result.phoneNumberId,
      connection_mode: result.connectionMode,
      is_on_biz_app: result.isOnBizApp,
      coexistence_status: result.coexistenceStatus,
      smb_sync: result.smbSync ?? null,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'OAuth exchange failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function exchangeCodeForToken(
  code: string,
  preferredRedirectUri?: string,
): Promise<{ accessToken?: string; error?: string; errorCode?: number | null }> {
  const tryExchange = async (redirectUriParam?: string) => {
    const params = new URLSearchParams({
      client_id: META_APP_ID,
      client_secret: META_APP_SECRET,
      code,
    });
    if (redirectUriParam !== undefined) {
      params.set('redirect_uri', redirectUriParam);
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?${params.toString()}`,
    );
    const data = (await res.json()) as TokenExchangeResponse;
    return { ok: res.ok, data };
  };

  // Attempt 1: Without redirect_uri (standard for FB.login popup)
  const attempt1 = await tryExchange();
  if (attempt1.ok && attempt1.data.access_token) {
    return { accessToken: attempt1.data.access_token };
  }

  // Attempt 2: With preferredRedirectUri or default REDIRECT_URI (standard for OAuth redirect dialog)
  const uriToTry = preferredRedirectUri || REDIRECT_URI;
  const attempt2 = await tryExchange(uriToTry);
  if (attempt2.ok && attempt2.data.access_token) {
    return { accessToken: attempt2.data.access_token };
  }

  // Attempt 3: With empty redirect_uri (needed by some Meta SDK configurations)
  const attempt3 = await tryExchange('');
  if (attempt3.ok && attempt3.data.access_token) {
    return { accessToken: attempt3.data.access_token };
  }

  const primaryError =
    attempt1.data.error || attempt2.data.error || attempt3.data.error;
  console.error('[OAuth Exchange Error] Token exchange failed:', {
    code: primaryError?.code ?? null,
    type: primaryError?.type ?? null,
    fbtrace_id: primaryError?.fbtrace_id ?? null,
  });

  return {
    error: primaryError?.message || 'Failed to exchange authorization code with Meta',
    errorCode: primaryError?.code ?? null,
  };
}

async function completeOAuthOnboarding(params: {
  code?: string;
  accountId: string;
  userId?: string;
  supabaseClient?: SupabaseClient;
  providedWabaId?: string;
  providedPhoneNumberId?: string;
  providedBusinessPortfolioId?: string;
  requestedMode?: WhatsAppOnboardingMode;
  reportedIsOnBizApp?: boolean;
  syncHistory?: boolean;
  redirectUri?: string;
}): Promise<{
  success: boolean;
  error?: string;
  troubleshooting?: ReturnType<typeof explainCoexistenceError>;
  wabaId?: string;
  phoneNumberId?: string;
  connectionMode?: WhatsAppOnboardingMode;
  isOnBizApp?: boolean;
  coexistenceStatus?: string;
  smbSync?: {
    contacts: string;
    history: string;
    deadlineAt: string | null;
  };
}> {
  const {
    code,
    accountId,
    userId,
    supabaseClient,
    providedWabaId,
    providedPhoneNumberId,
    providedBusinessPortfolioId,
    requestedMode,
    reportedIsOnBizApp,
    syncHistory = false,
    redirectUri,
  } = params;

  let accessToken: string;

  if (code) {
    if (!META_APP_ID || !META_APP_SECRET || !process.env.WHATSAPP_VERIFY_TOKEN?.trim()) {
      return {
        success: false,
        error:
          'Configure META_APP_ID, META_APP_SECRET, and WHATSAPP_VERIFY_TOKEN in the deployment environment.',
      };
    }

    const exchangeRes = await exchangeCodeForToken(code, redirectUri);
    if (!exchangeRes.accessToken) {
      return {
        success: false,
        error: exchangeRes.error,
        troubleshooting: explainCoexistenceError(exchangeRes.errorCode, exchangeRes.error),
      };
    }
    accessToken = exchangeRes.accessToken;
  } else if (META_SYSTEM_USER_TOKEN) {
    accessToken = META_SYSTEM_USER_TOKEN;
  } else {
    return {
      success: false,
      error:
        'Could not complete connection: authorization code was missing from the popup, and META_SYSTEM_USER_TOKEN is not set on the server.',
    };
  }

  // 2. Discover WABA ID if not provided directly
  let wabaId = providedWabaId;
  if (!wabaId && META_APP_ID && META_APP_SECRET) {
    const debugUrl =
      `https://graph.facebook.com/v21.0/debug_token?input_token=${encodeURIComponent(accessToken)}` +
      `&access_token=${encodeURIComponent(`${META_APP_ID}|${META_APP_SECRET}`)}`;
    const debugRes = await fetch(debugUrl);
    const debugData = (await debugRes.json()) as DebugTokenResponse;

    if (debugData.data?.granular_scopes) {
      for (const gs of debugData.data.granular_scopes) {
        if (
          (gs.scope === 'whatsapp_business_management' ||
            gs.scope === 'whatsapp_business_messaging') &&
          gs.target_ids &&
          gs.target_ids.length > 0
        ) {
          wabaId = gs.target_ids[0];
          break;
        }
      }
    }

    if (!wabaId) {
      const meWabaRes = await fetch(
        `https://graph.facebook.com/v21.0/me/whatsapp_business_accounts?access_token=${encodeURIComponent(accessToken)}`,
      );
      const meWabaData = (await meWabaRes.json()) as { data?: Array<{ id: string }> };
      if (meWabaData.data && meWabaData.data.length > 0) {
        wabaId = meWabaData.data[0].id;
      }
    }
  }

  if (!wabaId) {
    return {
      success: false,
      error: 'Could not discover WhatsApp Business Account (WABA) from token',
    };
  }

  // 3. Discover Phone Number ID under this WABA if not provided
  let phoneNumberId = providedPhoneNumberId;
  let phoneListIsOnBizApp: boolean | null = null;
  if (!phoneNumberId) {
    const phonesRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(wabaId)}/phone_numbers?fields=id,verified_name,display_phone_number,quality_rating,is_on_biz_app&access_token=${encodeURIComponent(accessToken)}`,
    );
    const phonesData = (await phonesRes.json()) as PhoneNumbersResponse;

    if (phonesData.data && phonesData.data.length > 0) {
      phoneNumberId = phonesData.data[0].id;
      phoneListIsOnBizApp =
        typeof phonesData.data[0].is_on_biz_app === 'boolean'
          ? phonesData.data[0].is_on_biz_app
          : null;
    }
  }

  if (!phoneNumberId) {
    return {
      success: false,
      error: 'No phone number found under the connected WhatsApp Business Account',
    };
  }

  // 4. Subscribe the client's WABA to our Meta App (DO NOT swallow errors)
  let subscribedAppsAt: string | null = null;
  let onboardingWarning: string | null = null;
  try {
    await subscribeWabaToApp({ wabaId, accessToken });
    const subs = await getSubscribedApps({ wabaId, accessToken }).catch(() => []);
    const subState = appSubscriptionState(subs, META_APP_ID || null);
    if (subState.appIdMatch === false) {
      onboardingWarning = `WABA subscribed under a different app instead of ${META_APP_ID}.`;
    } else {
      subscribedAppsAt = new Date().toISOString();
    }
  } catch (subErr) {
    onboardingWarning = `WABA webhook subscription failed: ${subErr instanceof Error ? subErr.message : String(subErr)}`;
    console.error(`[OAuth Onboarding] WABA ${wabaId} subscription failed:`, onboardingWarning);
  }

  // Check phone metadata + Level 1 webhook override + official is_on_biz_app flag
  let phoneWebhook = await getPhoneWebhookConfiguration({
    phoneNumberId,
    accessToken,
  }).catch(() => null);
  if (
    phoneWebhook?.overrideCallbackUri &&
    !isCanonicalWebhookUri(
      phoneWebhook.overrideCallbackUri,
      getCanonicalProductionHost(),
    )
  ) {
    await clearPhoneWebhookOverride({
      phoneNumberId,
      accessToken,
    }).catch(() => null);
    phoneWebhook = await getPhoneWebhookConfiguration({
      phoneNumberId,
      accessToken,
    }).catch(() => phoneWebhook);
  }
  if (
    phoneWebhook?.overrideCallbackUri &&
    !isCanonicalWebhookUri(
      phoneWebhook.overrideCallbackUri,
      getCanonicalProductionHost(),
    )
  ) {
    onboardingWarning = `Phone has webhook_configuration override pointing to "${phoneWebhook.overrideCallbackUri}".`;
  }

  // Only treat as Coexistence when Meta confirms `is_on_biz_app === true`
  // (or when Meta omits the field and the user explicitly requested Coexistence).
  // Fresh/non-app numbers MUST run standard Cloud API mode so `/register` is not skipped.
  const metaReportedOnBizApp =
    typeof phoneWebhook?.isOnBizApp === 'boolean'
      ? phoneWebhook.isOnBizApp
      : phoneListIsOnBizApp;
  const isOnBizApp = Boolean(metaReportedOnBizApp ?? reportedIsOnBizApp);
  const connectionMode: WhatsAppOnboardingMode =
    metaReportedOnBizApp === false
      ? 'standard'
      : isOnBizApp || requestedMode === 'coexistence'
        ? 'coexistence'
        : 'standard';

  // Coexistence rule: NEVER call /{phone_number_id}/register on a Business App number.
  // Standard Cloud API numbers remain registered via /register or Connection Health.
  const nowIso = new Date().toISOString();
  const subscriptionSucceeded = Boolean(subscribedAppsAt) && !onboardingWarning;
  const smbSyncDeadlineAt =
    connectionMode === 'coexistence' && subscriptionSucceeded
      ? buildSmbSyncDeadline(nowIso)
      : null;

  // 5. Encrypt credentials before storing (never log or return tokens)
  const encryptedToken = encrypt(accessToken);
  const rawVerify = (process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
  const verifyToken = rawVerify ? encrypt(rawVerify) : null;

  const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? getAdminClient() : supabaseClient;
  if (!db) {
    return { success: false, error: 'Database connection client unavailable' };
  }

  // Enforce strict multi-tenant single ownership of phone_number_id
  const { data: claimed } = await db
    .from('whatsapp_config')
    .select('account_id')
    .eq('phone_number_id', phoneNumberId)
    .neq('account_id', accountId)
    .maybeSingle();

  if (claimed) {
    return {
      success: false,
      error:
        'This WhatsApp phone number is already connected to another account on this system.',
    };
  }

  // 6. Trigger initial Coexistence one-time sync calls (within 24h window)
  let contactsSyncStatus: 'not_requested' | 'requested' | 'failed' = 'not_requested';
  let historySyncStatus: 'not_requested' | 'requested' | 'failed' = 'not_requested';
  let coexistenceError: string | null = onboardingWarning;

  if (
    connectionMode === 'coexistence' &&
    isOnBizApp &&
    subscriptionSucceeded &&
    isWithinSmbSyncWindow(smbSyncDeadlineAt, { isDeadline: true })
  ) {
    try {
      await triggerSmbAppDataSync({
        phoneNumberId,
        accessToken,
        syncType: 'smb_app_state_sync',
      });
      contactsSyncStatus = 'requested';
    } catch (err) {
      contactsSyncStatus = 'failed';
      const msg = err instanceof Error ? err.message : 'Contact sync failed';
      coexistenceError = coexistenceError ? `${coexistenceError}; ${msg}` : msg;
    }

    if (syncHistory) {
      try {
        await triggerSmbAppDataSync({
          phoneNumberId,
          accessToken,
          syncType: 'history',
        });
        historySyncStatus = 'requested';
      } catch (err) {
        historySyncStatus = 'failed';
        const msg = err instanceof Error ? err.message : 'History sync failed';
        coexistenceError = coexistenceError ? `${coexistenceError}; ${msg}` : msg;
      }
    }
  }

  const coexistenceStatus =
    connectionMode === 'coexistence'
      ? subscriptionSucceeded
        ? contactsSyncStatus === 'requested' || historySyncStatus === 'requested'
          ? 'syncing'
          : 'connected'
        : 'error'
      : 'not_started';

  const rowData: Record<string, unknown> = {
    account_id: accountId,
    phone_number_id: phoneNumberId,
    waba_id: wabaId,
    access_token: encryptedToken,
    verify_token: verifyToken,
    status: subscriptionSucceeded ? 'connected' : 'disconnected',
    registered_at: null, // Standard numbers stamp after /register; Coexistence skips /register
    subscribed_apps_at: subscribedAppsAt,
    last_registration_error: onboardingWarning,
    connected_at: subscriptionSucceeded ? nowIso : null,
    connection_mode: connectionMode,
    is_on_biz_app: isOnBizApp,
    business_portfolio_id: providedBusinessPortfolioId ?? null,
    coexistence_status: coexistenceStatus,
    contacts_sync_status: contactsSyncStatus,
    history_sync_status: historySyncStatus,
    smb_sync_requested_at:
      contactsSyncStatus === 'requested' || historySyncStatus === 'requested'
        ? nowIso
        : null,
    smb_sync_deadline_at: smbSyncDeadlineAt,
    coexistence_error: coexistenceError,
    updated_at: nowIso,
  };
  if (userId) {
    rowData.user_id = userId;
  }

  const { error: upsertErr } = await db
    .from('whatsapp_config')
    .upsert(rowData, { onConflict: 'account_id' });

  if (upsertErr) {
    console.error('[OAuth Onboarding] DB Upsert error:', upsertErr.message);
    return {
      success: false,
      error: `Failed to save configuration: ${upsertErr.message}`,
    };
  }

  if (!subscriptionSucceeded) {
    return {
      success: false,
      error:
        onboardingWarning ||
        'Failed to subscribe WABA webhooks during Embedded Signup.',
      wabaId,
      phoneNumberId,
      connectionMode,
      isOnBizApp,
      coexistenceStatus,
    };
  }

  return {
    success: true,
    wabaId,
    phoneNumberId,
    connectionMode,
    isOnBizApp,
    coexistenceStatus,
    smbSync: {
      contacts: contactsSyncStatus,
      history: historySyncStatus,
      deadlineAt: smbSyncDeadlineAt,
    },
  };
}
