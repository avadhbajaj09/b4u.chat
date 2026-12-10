# B4U.chat — WhatsApp Repair Plan & Approval Checklist

> **Safety Policy:** No production DB rows, Meta subscriptions, or working accounts (`Nashatra`, `Gokuldas`, Account C) will be modified without explicit approval.

---

## Step 1 — Read-Only Verification of All 6 Accounts *(No Mutations)*
1. Run the read-only SQL query in `docs/WHATSAPP_DIAGNOSTIC_REPORT.md` Section 4 inside Supabase SQL Editor to list all 6 `whatsapp_config` rows and last inbound/outbound/status timestamps.
2. In each affected account (`7282316090` / `avadhbajaj02@gmail.com`, `9406633778`, Account F), open `https://b4u.chat/settings?tab=whatsapp` and click **`Verify with Meta`** (live from commit `9429838`) to capture:
   - `Token App ID` vs `1543169234022851`
   - `WABA Subscribed Apps` + `override_callback_uri`
   - `Phone Number webhook_configuration` override (after Step 2 deploy).

---

## Step 2 — Codebase Permanent Fixes *(Implemented & Verified in Local Build/Tests)*
1. **Fixed `POST /api/whatsapp/config` (`src/app/api/whatsapp/config/route.ts`):**
   - Kept `registeredAt = null` when `needsRegistration` is true and no 6-digit PIN is supplied (`registerPhoneNumber` is skipped), preventing false green `"Registered"` banners.
   - Inspects `debugMetaAccessToken` App ID vs `META_APP_ID` and `GET /{phone_number_id}?fields=webhook_configuration` override conflicts on save without breaking manual configuration saves.
2. **Fixed Embedded Signup (`src/app/api/whatsapp/oauth/callback/route.ts`):**
   - Stopped swallowing `subscribeWabaToApp` errors; checks `appSubscriptionState` and `getPhoneWebhookConfiguration` override state.
   - Records `subscribed_apps_at` accurately on success, keeps `registered_at = null` until verified, and sets `status = 'disconnected'` with `last_registration_error` when WABA subscription fails (respecting `whatsapp_config.status` CHECK `'connected' | 'disconnected'`).
3. **Updated `POST /api/whatsapp/config/verify-registration` (`src/app/api/whatsapp/config/verify-registration/route.ts`):**
   - Added Level 1 `getPhoneWebhookConfiguration` override verification alongside Level 2 `subscribed_apps`, `app_id_matched`, and `debugMetaAccessToken`.
4. **Built Permanent `WhatsApp Connection Health` Dashboard (`src/components/settings/whatsapp-config.tsx` + `src/app/api/whatsapp/health/route.ts` + `src/lib/whatsapp/connection-health.ts`):**
   - Checks Level 1 (`phone_number.webhook_configuration`), Level 2 (`waba/subscribed_apps` + `override_callback_uri`), Level 3 (`token_app` via `/debug_token`), DB registration/last inbound/outbound/status timestamps (`whatsapp_config`, `messages`), and onboarding stage (`not_connected` → `fully_operational`).
   - Surfaces explicit granular states: `healthy`, `partially_connected`, `incoming_messages_not_verified`, `outgoing_messages_not_verified`, `subscription_missing`, `token_expired`, `webhook_routing_error`, `database_mapping_error`, `action_required`, `unknown`.
   - Provides safe admin actions via `POST /api/whatsapp/health`: `repair_subscription` (explicit confirmation required) and `send_diagnostic_test`.

---

## Step 3 — Targeted Per-Account Repair *(Only Affected 3 Accounts)*
Depending on what Step 1 reveals for each affected account:
- **Case 1 (Token belongs to legacy `shikhabajaj.online` App):** Generate a System User Token in Meta Business Settings under App **`b4u.chat` (`1543169234022851`)**, paste into `b4u.chat → Settings → WhatsApp` + enter the phone's 6-digit Two-Step PIN + `Save Configuration`.
- **Case 2 (Phone/WABA Override points to `shikhabajaj.online`):** Clear or override `override_callback_uri` to `https://b4u.chat/api/whatsapp/webhook` (and remove stale `shikhabajaj.online` webhook binding without removing unrelated active partner apps).
- **Case 3 (Legacy Meta App still receives traffic temporarily):** Add the legacy App Secret comma-separated to Hostinger `META_APP_SECRET` (`secret1,secret2`) ONLY if intentionally dual-receiving, and point that App's callback to `https://b4u.chat/api/whatsapp/webhook` + `subscribed_apps`.

---

## Step 4 — Rollback Procedure
- All codebase changes remain isolated to WhatsApp settings/onboarding/health routes (`config/`, `oauth/callback/`, `health/`, `whatsapp-config.tsx`) without altering DB webhook delivery or the 3 working accounts.
- `git revert <commit>` restores prior behavior immediately on push; no destructive Supabase migrations or `whatsapp_config` deletes are performed.
