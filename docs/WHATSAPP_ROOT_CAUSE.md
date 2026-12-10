# B4U.chat — Confirmed Root Cause Analysis

## Executive Summary
The `3 working vs 3 broken` split is **not** caused by Supabase outage, database schema issues, RLS policies, Next.js middleware, or Stripe/Meta billing (`Free customer service` messages are free, and Meta WhatsApp Manager shows `+91 72823 16090` is `Connected`, `High` quality, and received `12` new messages between `50 → 62`).

Instead, affected accounts migrated from **`shikhabajaj.online`** to **`b4u.chat`** are hitting a **compound Meta Routing + Silent Onboarding/Validation Bug**:

---

## 1. External Infrastructure Proof (Legacy Domain Cutoff)
- **Evidence:** Live request on `2026-12-10 08:23 IST` to `https://shikhabajaj.online/api/whatsapp/webhook` returned `HTTP/2 308 → /api/whatsapp/webhook/ → HTTP/2 404`.
- **Evidence:** Live Hostinger Runtime Logs on `b4u.chat` during inbound test on `7282316090` showed `lsnode: no request in 300 seconds, exit` while Meta's delivery insights for `7282316090` (`1379464058575093`) recorded inbound traffic (`Messages received: 50 → 62`).
- **Conclusion:** Meta receives inbound messages for `7282316090` and `9406633778`, but delivers the webhook to another App / callback URL (such as `shikhabajaj.online`'s Meta App or a WABA/phone override pointing to `shikhabajaj.online`), which now fails with `404`. Meanwhile, any account already connected under `b4u.chat` (`1543169234022851`, e.g., `Nashatra`, `Gokuldas`) receives inbound messages normally.

---

## 2. Four Confirmed Codebase Defects Masking the Problem

### Defect A — `POST /api/whatsapp/config` Stamps Fake `registered_at` When PIN Is Omitted
- **File:** `src/app/api/whatsapp/config/route.ts` (lines 492–504)
- **What Happens:** Comment states *"leave registered_at null"*, yet line 503 sets `registeredAt = new Date().toISOString()` when `pin` is blank.
- **Impact:** Saving without calling `POST /{phone_number_id}/register` still displays the green `"Registered — Meta will deliver events to b4u.chat"` banner (`Subscribed since 12/9/2026, 1:54:49 PM` in screenshot `media_1796872160857_989eb8d9.jpg`).

### Defect B — `verify-registration` & UI Ignored App ID Ownership & Callback Overrides
- **Files:** `src/app/api/whatsapp/config/verify-registration/route.ts`, `src/components/settings/whatsapp-config.tsx`
- **What Was Happening Before Commit `9429838`:** `verify-registration` checked only `subs.length > 0` instead of checking whether `process.env.META_APP_ID` (`1543169234022851`) was subscribed, and `whatsapp-config.tsx` ignored `wabaSubscription.app_id_match === false`.
- **What Remains Missing Even After `9429838`:**
  1. **Level 1 Phone Number Override (`GET /{PHONE_NUMBER_ID}?fields=webhook_configuration`)** is not yet inspected! Per official Meta docs, a phone-number override overrides both WABA `override_callback_uri` and App default webhook URLs.
  2. **System User Token App Mismatch:** Calling `POST /{WABA_ID}/subscribed_apps` with a token generated under a *different* Meta App (e.g., `shikhabajaj.online`'s Meta App) succeeds on Meta (`200 OK`) while subscribing that *other* Meta App instead of `b4u.chat` (`1543169234022851`)! (Commit `9429838` now inspects `/debug_token` inside `Verify with Meta` to detect this.)

### Defect C — Embedded Signup Silently Swallows Failed WABA Subscriptions & Skips Registration
- **File:** `src/app/api/whatsapp/oauth/callback/route.ts` (lines 474–520)
- **What Happens:**
  1. `subscribeWabaToApp({ wabaId, accessToken })` catches failures with only `console.warn`.
  2. Persists `status = 'connected'` and `registered_at = NOW()` even when subscription failed, omits `subscribed_apps_at`, never calls `registerPhoneNumber`, and emits `WA_EMBEDDED_SIGNUP_SUCCESS` to the frontend.

### Defect D — Silent `401` / Multi-App Signature Mismatch Blind Spot (Partially Fixed in `9429838`)
- **File:** `src/app/api/whatsapp/webhook/route.ts` (line 256)
- **What Was Happening:** Invalid `x-hub-signature-256` rejected requests with `401` and zero server logs, making webhooks from an older Meta App with a different App Secret completely invisible in Hostinger Runtime Logs. (Fixed in `9429838` with safe `[webhook]` logging; if an old Meta App points to `b4u.chat`, adding its App Secret comma-separated to `META_APP_SECRET` unblocks HMAC verification immediately.)

---

## 3. Confirmed vs Suspected vs Inaccessible Summary
- **Confirmed:**
  1. Legacy `https://shikhabajaj.online/api/whatsapp/webhook` returns **`308 → 404`**. Canonical `https://b4u.chat/api/whatsapp/webhook` has **zero redirects** (`200` on valid GET challenge, `401` on unsigned POST), whereas trailing-slash (`308`) and `http://` (`301`) redirect.
  2. Live Hostinger logs (`2026-12-10 12:02–13:01 IST`) confirm Gokuldas (`1357191894147263`) receives 100+ real `messages` (`m=1`, `s=1`) webhooks cleanly on `b4u.chat`.
  3. **Account 5 (`bajajshikha07@gmail.com` / `+91 94066 33778` / WABA `1052003787502020`):** Live `Run Diagnostics` proved **`b4u.chat (1543169234022851)` is NOT subscribed**; WABA is subscribed only to **`Maruti Digital (3481180492050720)`** and **`SandeshAI (958071032833170)`**, token belongs to an unknown/legacy App, Phone Status is `Pending`, and `Last Inbound` stopped `2026-12-06T09:40:23Z` (right when `shikhabajaj.online` cutoff occurred).
  4. **Account 4 (`avadhbajaj02@gmail.com` / Maruti Cab `+91 72823 16090` / WABA `2200919450474685`):** `Token App` matches `b4u.chat (1543169234022851)`, `Level 1 Phone Override` is `None`, `Meta Business Agent` (`1143680903703881` in `subscribed_apps`) is **OFF** (`Get started`), `Conversation routing` is empty, `account_update` arrived at `12:55:00`, **yet Meta sent ZERO `messages` webhooks** (`Last Inbound: 2026-11-17T11:13:02Z`). Meanwhile, `whatsapp-config.tsx` used `window.location.origin`, leaking non-canonical `https://www.b4u.chat/api/whatsapp/webhook` into `override_callback_uri`, and `connection-health.ts` falsely treated `2026-11-17` historical inbound traffic as active (`healthy`). Both defects are now permanently fixed.
- **Unresolved Pending Live Action:** Running `Repair Subscription` (clearing the `www.b4u.chat` WABA override back to App Default) + testing live `"hi"` on `avadhbajaj02@gmail.com`, completing Embedded Signup / `1543169234022851` token update on `bajajshikha07@gmail.com` (`9406633778`), and inspecting Accounts 3 & 6. If `1379464058575093` continues dropping `messages` after clearing the `www` override, escalate to Meta Developer Support using `docs/META_SUPPORT_ESCALATION.md`.
