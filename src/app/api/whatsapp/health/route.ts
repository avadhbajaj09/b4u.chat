import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  getCanonicalProductionHost,
  getCanonicalWebhookUrl,
  isCanonicalWebhookUri,
  isWwwMirrorWebhookUri,
} from '@/lib/whatsapp/canonical-domain';
import { evaluateWhatsAppConnectionHealth } from '@/lib/whatsapp/connection-health';
import { decrypt } from '@/lib/whatsapp/encryption';
import {
  clearPhoneWebhookOverride,
  debugMetaAccessToken,
  getPhoneWebhookConfiguration,
  getSubscribedApps,
  sendTemplateMessage,
  sendTextMessage,
  subscribeWabaToApp,
  verifyPhoneNumber,
  type SubscribedApp,
} from '@/lib/whatsapp/meta-api';

async function runAccountHealthDiagnostics(accountId: string) {
  const db = supabaseAdmin();
  const expectedAppId = process.env.META_APP_ID?.trim() || null;
  const expectedWebhookHost = getCanonicalProductionHost();

  const { data: config, error: cfgErr } = await db
    .from('whatsapp_config')
    .select('*')
    .eq('account_id', accountId)
    .maybeSingle();

  if (cfgErr) {
    return {
      accountId,
      evaluation: evaluateWhatsAppConnectionHealth({
        expectedAppId,
        expectedWebhookHost,
        configPresent: false,
        tokenDecryptable: false,
        databaseHealthy: false,
        phoneNumberId: null,
        wabaId: null,
        registeredAt: null,
        subscribedAppsAt: null,
        lastRegistrationError: null,
        phoneMetadataOk: false,
        phoneWebhookConfig: null,
        subscribedApps: [],
        tokenMetadata: null,
        lastInboundAt: null,
        lastOutboundAt: null,
        lastStatusAt: null,
        lastFailedReason: null,
      }),
      details: null,
    };
  }

  if (!config) {
    return {
      accountId,
      evaluation: evaluateWhatsAppConnectionHealth({
        expectedAppId,
        expectedWebhookHost,
        configPresent: false,
        tokenDecryptable: false,
        databaseHealthy: true,
        phoneNumberId: null,
        wabaId: null,
        registeredAt: null,
        subscribedAppsAt: null,
        lastRegistrationError: null,
        phoneMetadataOk: false,
        phoneWebhookConfig: null,
        subscribedApps: [],
        tokenMetadata: null,
        lastInboundAt: null,
        lastOutboundAt: null,
        lastStatusAt: null,
        lastFailedReason: null,
      }),
      details: null,
    };
  }

  let accessToken = '';
  let tokenDecryptable = true;
  try {
    accessToken =
      config.access_token === '__ENV__' && process.env.META_SYSTEM_USER_TOKEN
        ? process.env.META_SYSTEM_USER_TOKEN.trim()
        : decrypt(config.access_token);
  } catch {
    tokenDecryptable = false;
  }

  // DB telemetry queries (never return message bodies or parent phone numbers)
  const [{ data: lastInbound }, { data: lastOutbound }, { data: lastFailed }] =
    await Promise.all([
      db
        .from('messages')
        .select('created_at, conversations!inner(account_id)')
        .eq('conversations.account_id', accountId)
        .eq('sender_type', 'customer')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from('messages')
        .select('created_at, status, conversations!inner(account_id)')
        .eq('conversations.account_id', accountId)
        .in('sender_type', ['agent', 'bot'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from('messages')
        .select('updated_at, failure_reason, conversations!inner(account_id)')
        .eq('conversations.account_id', accountId)
        .eq('status', 'failed')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  let phoneMetadataOk = false;
  let phoneMetadataError: string | null = null;
  let phoneWebhookConfig = null;
  let subscribedApps: SubscribedApp[] = [];
  let wabaSubError: string | null = null;
  let tokenMetadata = null;

  if (tokenDecryptable && accessToken) {
    tokenMetadata = await debugMetaAccessToken({
      inputToken: accessToken,
      appId: expectedAppId,
      appSecret: process.env.META_APP_SECRET,
    });

    try {
      await verifyPhoneNumber({
        phoneNumberId: config.phone_number_id,
        accessToken,
      });
      phoneMetadataOk = true;
    } catch (err) {
      phoneMetadataError = err instanceof Error ? err.message : String(err);
    }

    phoneWebhookConfig = await getPhoneWebhookConfiguration({
      phoneNumberId: config.phone_number_id,
      accessToken,
    }).catch(() => null);

    if (config.waba_id) {
      try {
        subscribedApps = await getSubscribedApps({
          wabaId: config.waba_id,
          accessToken,
        });
      } catch (err) {
        wabaSubError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  const evaluation = evaluateWhatsAppConnectionHealth({
    expectedAppId,
    expectedWebhookHost,
    configPresent: true,
    tokenDecryptable,
    databaseHealthy: true,
    phoneNumberId: config.phone_number_id,
    wabaId: config.waba_id ?? null,
    registeredAt: config.registered_at ?? null,
    subscribedAppsAt: config.subscribed_apps_at ?? null,
    lastRegistrationError: config.last_registration_error ?? null,
    phoneMetadataOk,
    phoneMetadataError,
    phoneWebhookConfig,
    subscribedApps,
    wabaSubError,
    tokenMetadata,
    lastInboundAt: (lastInbound?.created_at as string | null) ?? null,
    lastOutboundAt: (lastOutbound?.created_at as string | null) ?? null,
    lastStatusAt:
      lastOutbound?.status && lastOutbound.status !== 'sent'
        ? ((lastOutbound.created_at as string | null) ?? null)
        : null,
    lastFailedReason: (lastFailed?.failure_reason as string | null) ?? null,
  });

  return {
    accountId,
    evaluation,
    details: {
      expectedAppId,
      phoneNumberId: config.phone_number_id,
      wabaId: config.waba_id ?? null,
      displayPhoneNumber: phoneWebhookConfig?.displayPhoneNumber ?? null,
      verifiedName: phoneWebhookConfig?.verifiedName ?? null,
      qualityRating: phoneWebhookConfig?.qualityRating ?? null,
      platformType: phoneWebhookConfig?.platformType ?? null,
      phoneStatus: phoneWebhookConfig?.phoneStatus ?? null,
      phoneWebhookOverride: phoneWebhookConfig?.overrideCallbackUri ?? null,
      tokenAppId: tokenMetadata?.appId ?? null,
      tokenAppName: tokenMetadata?.application ?? null,
      tokenValid: tokenMetadata?.isValid ?? null,
      tokenScopes: tokenMetadata?.scopes ?? [],
      subscribedApps: subscribedApps.map((s) => ({
        id: s.whatsapp_business_api_data?.id ?? null,
        name: s.whatsapp_business_api_data?.name ?? null,
        overrideCallbackUri: s.override_callback_uri ?? null,
      })),
      lastInboundAt: (lastInbound?.created_at as string | null) ?? null,
      lastOutboundAt: (lastOutbound?.created_at as string | null) ?? null,
      lastFailedReason: (lastFailed?.failure_reason as string | null) ?? null,
    },
  };
}

export async function GET() {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const result = await runAccountHealthDiagnostics(ctx.accountId);
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('admin');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as {
    action?: 'repair_subscription' | 'send_diagnostic_test';
    confirm?: boolean;
    overrideCallbackUri?: string;
    to?: string;
    templateName?: string;
    language?: string;
  } | null;

  if (!body?.action) {
    return NextResponse.json({ error: 'Missing action' }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: config } = await db
    .from('whatsapp_config')
    .select('*')
    .eq('account_id', ctx.accountId)
    .maybeSingle();

  if (!config) {
    return NextResponse.json(
      { error: 'WhatsApp is not configured for this workspace.' },
      { status: 404 },
    );
  }

  const accessToken =
    config.access_token === '__ENV__' && process.env.META_SYSTEM_USER_TOKEN
      ? process.env.META_SYSTEM_USER_TOKEN.trim()
      : decrypt(config.access_token);

  if (body.action === 'repair_subscription') {
    if (!body.confirm) {
      return NextResponse.json(
        { error: 'Confirmation required before modifying WABA webhook subscription.' },
        { status: 400 },
      );
    }
    if (!config.waba_id) {
      return NextResponse.json(
        { error: 'Cannot repair WABA subscription without a saved waba_id.' },
        { status: 400 },
      );
    }

    const expectedHost = getCanonicalProductionHost();
    const canonicalWebhookUrl = getCanonicalWebhookUrl();
    const rawRequestedOverride = body.overrideCallbackUri?.trim() || undefined;
    const requestedOverride =
      rawRequestedOverride && isWwwMirrorWebhookUri(rawRequestedOverride, expectedHost)
        ? undefined
        : rawRequestedOverride;
    if (requestedOverride && !isCanonicalWebhookUri(requestedOverride, expectedHost)) {
      return NextResponse.json(
        {
          error: `Refusing non-canonical webhook override "${requestedOverride}". Use canonical ${canonicalWebhookUrl} or omit to clear override back to App Default.`,
        },
        { status: 400 },
      );
    }

    const verifyToken =
      (config.verify_token ? decrypt(config.verify_token) : '') ||
      process.env.WHATSAPP_VERIFY_TOKEN?.trim() ||
      undefined;

    // Safely clear/repair Level 1 phone-number override if a conflicting one is active.
    let level1Warning: string | null = null;
    const phoneCfg = await getPhoneWebhookConfiguration({
      phoneNumberId: config.phone_number_id,
      accessToken,
    }).catch(() => null);
    if (
      phoneCfg?.overrideCallbackUri &&
      !isCanonicalWebhookUri(phoneCfg.overrideCallbackUri, expectedHost)
    ) {
      try {
        await clearPhoneWebhookOverride({
          phoneNumberId: config.phone_number_id,
          accessToken,
        });
      } catch (err) {
        level1Warning = `Level 1 phone override ("${phoneCfg.overrideCallbackUri}") could not be cleared automatically: ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    // Step 1: Subscribe without override (reverts any invalid WABA override like www.b4u.chat
    // back to App Default https://b4u.chat/api/whatsapp/webhook without removing Business Agent).
    try {
      await subscribeWabaToApp({
        wabaId: config.waba_id,
        accessToken,
        ...(requestedOverride
          ? { overrideCallbackUri: requestedOverride, verifyToken }
          : {}),
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Failed to update WABA subscription with Meta.',
        },
        { status: 502 },
      );
    }

    const updatedPre = await runAccountHealthDiagnostics(ctx.accountId);
    const subOk =
      updatedPre.evaluation.checks.wabaSubscribedToApp &&
      updatedPre.evaluation.checks.webhookRoutingClean;
    const nowIso = new Date().toISOString();
    const repairErrors = [
      ...(level1Warning ? [level1Warning] : []),
      ...(!subOk ? updatedPre.evaluation.issues : []),
    ];

    await db
      .from('whatsapp_config')
      .update({
        ...(subOk ? { subscribed_apps_at: nowIso } : {}),
        last_registration_error: subOk ? null : repairErrors[0] ?? 'Subscription verification pending',
        updated_at: nowIso,
      })
      .eq('account_id', ctx.accountId);

    const updated = await runAccountHealthDiagnostics(ctx.accountId);
    return NextResponse.json({
      repaired: subOk && !level1Warning,
      warning: level1Warning,
      ...updated,
    });
  }

  if (body.action === 'send_diagnostic_test') {
    const cleanTo = (body.to ?? '').replace(/\D/g, '');
    if (cleanTo.length < 8) {
      return NextResponse.json(
        { error: 'Provide an explicit authorized test phone number in `to` (with country code, e.g. 918878933778).' },
        { status: 400 },
      );
    }

    const started = Date.now();
    try {
      const res = body.templateName
        ? await sendTemplateMessage({
            phoneNumberId: config.phone_number_id,
            accessToken,
            to: cleanTo,
            templateName: body.templateName,
            language: body.language || 'en_US',
          })
        : await sendTextMessage({
            phoneNumberId: config.phone_number_id,
            accessToken,
            to: cleanTo,
            text: `B4U-DIAGNOSTIC-${Date.now()}: Reply to this message to verify inbound webhook delivery.`,
          });

      return NextResponse.json({
        sent: true,
        messageId: res.messageId,
        latencyMs: Date.now() - started,
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Meta rejected the diagnostic test message.',
        },
        { status: 400 },
      );
    }
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
