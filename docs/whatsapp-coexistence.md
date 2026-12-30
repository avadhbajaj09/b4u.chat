# Official WhatsApp Cloud API Coexistence — Setup, Audit & Operations Guide

Official Meta Reference:  
https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users

---

## 1. Root Cause Analysis of Error `#3441107`

> **"This partner's app isn't set up yet to connect WhatsApp Business app numbers."**

Error `#3441107` is a **Meta Developer Dashboard / Tech Provider eligibility restriction** — **frontend code alone cannot remove it**.

### Meta-side causes
1. **Advanced Access missing** for `whatsapp_business_management` and/or `whatsapp_business_messaging` in App Review.
2. **Meta App not in Live Mode** or owning Business Portfolio lacks **Business Verification**.
3. **Tech Provider / Solution Partner onboarding** not completed on the Meta App.
4. **Facebook Login for Business Configuration ID** (`NEXT_PUBLIC_META_CONFIGURATION_ID`) not configured with the **WhatsApp Embedded Signup** variation supporting Business App onboarding.
5. **App-level webhook subscriptions** missing `smb_message_echoes`, `smb_app_state_sync`, `history`, or `account_update`.

### Code-level bugs found & fixed
1. Removed undocumented `coex: true` field from Embedded Signup `extras` and added official version-aware builder (`src/lib/whatsapp/coexistence.ts`) supporting both **ES v4** and **ES v5** via `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_VERSION` (Meta deprecated v2/v3 on Oct 15, 2026; fallback is `v4`).
2. Fixed race condition where `WA_EMBEDDED_SIGNUP` `postMessage` called the backend without waiting for `FB.login` `code`.
3. Fixed `processMessageEcho` bug inserting invalid `content_type: 'media'` (violated Postgres `messages_content_type_check` constraint for all non-text mobile app echoes).
4. Added idempotent upsert (`onConflict: 'conversation_id,message_id'`) and `messages.source` (`'cloud_api' | 'mobile_app_echo' | 'history_sync'`) so echoes and history syncs never trigger automations, flows, or AI replies.
5. Added full handlers for `smb_app_state_sync`, `history` (including decline error `2593109`), and `account_update`.
6. Explicitly skips `POST /{phone_number_id}/register` when `is_on_biz_app === true` (both OAuth callback and Direct API Credentials).
7. Fixed security issues: removed hardcoded `META_APP_SECRET` fallback in `src/app/api/whatsapp/config/route.ts`, stopped silently overwriting unreadable tenant tokens with `META_SYSTEM_USER_TOKEN`, restricted `postMessage` target origin, and added CSRF `state` cookie verification for the redirect fallback.

---

## 2. Direct API Credentials Access Token Error Investigation

Two root causes were identified in `src/app/api/whatsapp/config/route.ts`:
- `GET /api/whatsapp/config` previously overwrote unreadable tenant `access_token` values with `process.env.META_SYSTEM_USER_TOKEN`, even when the server System User Token lacked permissions or asset assignment for that tenant's WABA/Phone Number ID.
- If `META_SYSTEM_USER_TOKEN` is expired (Meta code `190`), missing `whatsapp_business_management` / `whatsapp_business_messaging` (code `200`/`10`), or not assigned to the WABA in Meta Business Settings → System Users → Assign Assets (code `100`), Meta rejects the Graph API call.
- **Resolution:** `GET` no longer overwrites tenant tokens; `POST` returns Meta's structured error (`code`, `subcode`, `fbtrace_id`, `step`, `field`, `message`) so operators can diagnose token vs asset access immediately.

---

## 3. Required Meta Developer Dashboard Checklist

Complete every item in **Meta App Dashboard** before testing Coexistence:

1. **Business Verification:** Business Settings → Security Center → Confirm owning Business Portfolio status is **Verified**.
2. **Tech Provider Onboarding:** Complete Tech Provider enrollment under WhatsApp Quickstart / Onboarding.
3. **App Review (Advanced Access):** Confirm both `whatsapp_business_management` and `whatsapp_business_messaging` show **Advanced Access — Approved**.
4. **App Mode:** Switch app toggle to **Live**.
5. **Facebook Login for Business Configuration:**
   - Open *Facebook Login for Business → Configurations*.
   - Confirm `NEXT_PUBLIC_META_CONFIGURATION_ID` uses the **WhatsApp Embedded Signup** variation with Business App onboarding enabled.
   - Note whether your configuration uses **v4** or **v5** and set `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_VERSION` accordingly.
6. **App Domains & OAuth Redirect URIs:**
   - App Settings → Basic → App Domains: `b4u.chat`.
   - Valid OAuth Redirect URIs: `https://b4u.chat/api/whatsapp/oauth/callback`.
7. **Webhook Subscriptions (App Level):**
   - Callback URL: `https://b4u.chat/api/whatsapp/webhook`
   - Verify Token: exact match to `WHATSAPP_VERIFY_TOKEN`
   - Subscribe fields: `messages`, `smb_message_echoes`, `smb_app_state_sync`, `history`, `account_update`.
8. **Rotate App Secret:** Since a legacy hardcoded fallback existed in `src/app/api/whatsapp/config/route.ts` prior to this patch, reset `META_APP_SECRET` in Meta App Settings → Basic and update your deployment env vars.

---

## 4. Required Environment Variables

```bash
NEXT_PUBLIC_META_APP_ID=<your-meta-app-id>
NEXT_PUBLIC_META_CONFIGURATION_ID=<your-embedded-signup-config-id>
NEXT_PUBLIC_META_EMBEDDED_SIGNUP_VERSION=v4   # set to v5 if your Meta config is v5
META_APP_ID=<your-meta-app-id>
META_APP_SECRET=<rotated-meta-app-secret>
WHATSAPP_VERIFY_TOKEN=<webhook-verify-token>
ENCRYPTION_KEY=<64-char-hex-key>
# Optional: META_SYSTEM_USER_TOKEN (only if using shared System User Token fallback)
```

---

## 5. Database Migration

Apply `supabase/migrations/202612290001_whatsapp_coexistence.sql` (strictly additive & backward-compatible):
- Adds Coexistence columns to `whatsapp_config` (`connection_mode` defaults to `'standard'`).
- Adds `messages.source` (defaults to `'cloud_api'`).
- Adds `whatsapp_coexistence_events` table with RLS policies.

---

## 6. Deployment & Rollback Plan

### Deployment
1. Rotate `META_APP_SECRET` and set all environment variables above in production.
2. Apply migration `supabase/migrations/202612290001_whatsapp_coexistence.sql`.
3. Deploy the Next.js build containing these changes.
4. Complete the Meta Developer Dashboard checklist (Section 3).
5. Test first using a **development/test WhatsApp Business app number**.
6. Only after explicit authorization, onboard **Gokuldas Public School (`+91 94795 12228`, Portfolio `624673799500422`, WABA `1359587606253626`)**.

### Rollback
- All DB changes are additive — existing Cloud API connections, messages, contacts, templates, and flows continue functioning untouched.
- Revert the application commit/deployment if needed without dropping the new columns or table.
- To roll back Coexistence on a single workspace only, disconnect via Meta Business Settings without deleting B4U.chat data (the `account_update` webhook marks `coexistence_status = 'disconnected'` while preserving all history).

---

## 7. Step-by-Step Coexistence Onboarding (For Customers)

1. Open **Settings → WhatsApp** and click **Connect with Facebook**.
2. Select **Connect your existing WhatsApp Business app**.
3. Choose whether to **Sync recent chat history (optional — up to 180 days)**.
4. Keep your mobile WhatsApp Business app open and tap **Connect Business App**.
5. Enter your existing business number in Meta's popup, scan the QR code / confirm the in-app prompt on your phone.
6. B4U.chat exchanges the OAuth code securely, skips `/register`, subscribes WABA webhooks, triggers `smb_app_state_sync` (contacts) and optional `history` sync within Meta's **24-hour window**, and displays live sync progress in **Settings → WhatsApp**.
