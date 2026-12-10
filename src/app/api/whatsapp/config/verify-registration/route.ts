import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { decrypt } from '@/lib/whatsapp/encryption'
import {
  debugMetaAccessToken,
  getPhoneWebhookConfiguration,
  getSubscribedApps,
  verifyPhoneNumber,
} from '@/lib/whatsapp/meta-api'
import { appSubscriptionState } from '@/lib/whatsapp/waba-pairing'
import {
  getCanonicalProductionHost,
  isCanonicalWebhookUri,
} from '@/lib/whatsapp/canonical-domain'

/**
 * GET /api/whatsapp/config/verify-registration
 *
 * Diagnostic endpoint — confirms the user's saved phone number is
 * actually reachable on Meta's side. Solves the failure mode that
 * surfaced the multi-number bug originally: "UI says Connected but
 * Meta isn't delivering events."
 *
 * Three checks run independently so the UI can show which step
 * passes and which fails:
 *
 *   1. phone_info  — GET /{phone_number_id} succeeds
 *   2. waba_subscription — our app appears in
 *                    GET /{waba_id}/subscribed_apps
 *   3. registered_at — local timestamp set by POST /config when
 *                    /register last succeeded; NULL means the
 *                    number was saved but never actually subscribed
 *
 * Returns 200 in every case so the UI can render diagnostic detail
 * rather than a generic error toast. The combined `live` flag is
 * what the UI badges on.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // whatsapp_config is one-row-per-account post-017. Resolve the
  // caller's account_id so a teammate who joined an existing account
  // sees the same registration state as the admin who set it up.
  const { data: profile } = await supabase
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle()
  const accountId = profile?.account_id as string | undefined
  if (!accountId) {
    return NextResponse.json({
      live: false,
      checks: { config_exists: false },
      message: 'Your profile is not linked to an account.',
    })
  }

  const { data: config } = await supabase
    .from('whatsapp_config')
    .select('*')
    .eq('account_id', accountId)
    .maybeSingle()

  if (!config) {
    return NextResponse.json({
      live: false,
      checks: { config_exists: false },
      message: 'No WhatsApp configuration saved yet.',
    })
  }

  let accessToken: string
  try {
    accessToken =
      config.access_token === '__ENV__' && process.env.META_SYSTEM_USER_TOKEN
        ? process.env.META_SYSTEM_USER_TOKEN.trim()
        : decrypt(config.access_token)
  } catch {
    return NextResponse.json({
      live: false,
      checks: {
        config_exists: true,
        token_decryptable: false,
      },
      message:
        'Stored access token can\'t be decrypted — likely ENCRYPTION_KEY changed. Re-enter the token to repair.',
    })
  }

  const expectedAppId = process.env.META_APP_ID?.trim() || null
  const checks: {
    config_exists: boolean
    token_decryptable: boolean
    phone_metadata_ok: boolean
    waba_subscribed_to_app: boolean | null
    app_id_matched: boolean | null
    webhook_override_ok: boolean | null
    locally_marked_registered: boolean
  } = {
    config_exists: true,
    token_decryptable: true,
    phone_metadata_ok: false,
    waba_subscribed_to_app: null,
    app_id_matched: null,
    webhook_override_ok: null,
    locally_marked_registered: config.registered_at != null,
  }
  const errors: string[] = []
  let subscribedApps: Array<{
    id: string | null
    name: string | null
    override_callback_uri: string | null
  }> = []

  const tokenApp = await debugMetaAccessToken({
    inputToken: accessToken,
    appId: expectedAppId,
    appSecret: process.env.META_APP_SECRET,
  })
  if (tokenApp && expectedAppId && tokenApp.appId && tokenApp.appId !== expectedAppId) {
    errors.push(
      `Access token belongs to Meta App ${tokenApp.application ?? tokenApp.appId} (${tokenApp.appId}), NOT b4u.chat (${expectedAppId}). Generate a System User token under App ${expectedAppId} and re-save.`,
    )
  }

  // 1. Phone metadata + Level 1 webhook_configuration override
  let phoneWebhookOverride: string | null = null
  try {
    await verifyPhoneNumber({
      phoneNumberId: config.phone_number_id,
      accessToken,
    })
    checks.phone_metadata_ok = true
    const phoneCfg = await getPhoneWebhookConfiguration({
      phoneNumberId: config.phone_number_id,
      accessToken,
    }).catch(() => null)
    const canonicalHost = getCanonicalProductionHost()
    phoneWebhookOverride = phoneCfg?.overrideCallbackUri?.trim() || null
    if (
      phoneWebhookOverride &&
      !isCanonicalWebhookUri(phoneWebhookOverride, canonicalHost)
    ) {
      checks.webhook_override_ok = false
      errors.push(
        `Level 1 Phone Number webhook_configuration override points to "${phoneWebhookOverride}" instead of b4u.chat.`,
      )
    }
  } catch (err) {
    errors.push(
      `Phone metadata check failed: ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  // 2. WABA subscription — only meaningful if we have a waba_id
  if (config.waba_id) {
    try {
      const subs = await getSubscribedApps({
        wabaId: config.waba_id,
        accessToken,
      })
      const subState = appSubscriptionState(subs, expectedAppId)
      subscribedApps = subs.map((s) => ({
        id: s.whatsapp_business_api_data?.id ?? null,
        name: s.whatsapp_business_api_data?.name ?? null,
        override_callback_uri: s.override_callback_uri ?? null,
      }))
      checks.app_id_matched = subState.appIdMatch

      const matchedEntry = expectedAppId
        ? subs.find((s) => s.whatsapp_business_api_data?.id === expectedAppId)
        : subs[0]
      const overrideUri = matchedEntry?.override_callback_uri?.trim() || null
      if (overrideUri) {
        const pointsHere = isCanonicalWebhookUri(
          overrideUri,
          getCanonicalProductionHost(),
        )
        checks.webhook_override_ok = pointsHere
        if (!pointsHere) {
          errors.push(
            `WABA has override_callback_uri pointing to "${overrideUri}" instead of b4u.chat.`,
          )
        }
      } else {
        checks.webhook_override_ok = true
      }

      if (!subState.subscribed) {
        checks.waba_subscribed_to_app = false
        errors.push(
          'WABA has no subscribed apps. Re-save the configuration to subscribe.',
        )
      } else if (subState.appIdMatch === false) {
        checks.waba_subscribed_to_app = false
        const otherNames = subscribedApps
          .map((a) => `${a.name ?? 'Unknown'} (${a.id ?? '?'})`)
          .join(', ')
        errors.push(
          `WABA is subscribed to ${otherNames}, NOT b4u.chat App (${expectedAppId}). Meta is routing inbound messages to that other app — re-save using a System User token from App ${expectedAppId}.`,
        )
      } else {
        checks.waba_subscribed_to_app = checks.webhook_override_ok !== false
      }
    } catch (err) {
      errors.push(
        `WABA subscription check failed: ${err instanceof Error ? err.message : String(err)}`,
      )
    }
  } else {
    errors.push(
      'No WABA ID on file — webhooks can\'t be wired without it. Add it in the form and re-save.',
    )
  }

  // If Meta verifies phone metadata and WABA subscription matches THIS app, mark live.
  if (
    checks.phone_metadata_ok &&
    (checks.waba_subscribed_to_app ?? false) &&
    checks.app_id_matched !== false &&
    checks.webhook_override_ok !== false
  ) {
    if (!config.registered_at) {
      const now = new Date().toISOString()
      await supabase
        .from('whatsapp_config')
        .update({ registered_at: now, updated_at: now })
        .eq('id', config.id)
      checks.locally_marked_registered = true
    }
  }

  const live =
    checks.phone_metadata_ok &&
    (checks.waba_subscribed_to_app ?? false) &&
    checks.app_id_matched !== false &&
    checks.webhook_override_ok !== false

  return NextResponse.json({
    live,
    checks,
    errors,
    expected_app_id: expectedAppId,
    token_app: tokenApp,
    phone_webhook_override: phoneWebhookOverride,
    subscribed_apps: subscribedApps,
    last_registration_error: config.last_registration_error ?? null,
    registered_at: config.registered_at ?? null,
    subscribed_apps_at: config.subscribed_apps_at ?? null,
  })
}
