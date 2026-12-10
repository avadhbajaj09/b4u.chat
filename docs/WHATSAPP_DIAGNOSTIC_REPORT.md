# B4U.chat — WhatsApp Cloud API Read-Only Diagnostic Report

**Date:** 2026-12-10  
**Scope:** End-to-end architecture audit of B4U.chat (`https://b4u.chat`) WhatsApp Cloud API inbound/outbound message delivery (6 connected accounts: 3 working, 3 sending templates but not receiving inbound messages).  
**Mode:** Read-only code, endpoint, and evidence audit. Local workspace `.env.local` has no Supabase/Meta production credentials, so live 6-row Supabase and per-WABA Graph API fields are explicitly marked where live query access is required.

---

## 1. End-to-End Architecture Map (Meta → B4U.chat Dashboard)

```text
External WhatsApp User
  │
  ▼  Meta WhatsApp Cloud API (Routing Precedence)
  │   1. Phone Number override: GET /{PHONE_NUMBER_ID}?fields=webhook_configuration
  │   2. WABA-level override:  GET /{WABA_ID}/subscribed_apps (override_callback_uri)
  │   3. App Default Callback: Meta App Webhooks → Callback URL (must subscribe to `messages`)
  │
  ▼  POST https://b4u.chat/api/whatsapp/webhook
  │   • Middleware: src/middleware.ts (exempts /api/whatsapp/webhook from session auth)
  │   • HMAC-SHA256 Check: verifyMetaWebhookSignature(rawBody, x-hub-signature-256)
  │     against comma-separated META_APP_SECRET (src/lib/whatsapp/webhook-signature.ts)
  │   • Synchronous ACK: HTTP 200 {"status":"received"}
  │   • Async Work inside Next.js `after()` (maxDuration = 60s)
  │
  ▼  processWebhook() — src/app/api/whatsapp/webhook/route.ts
  │   • Template events -> handleTemplateWebhookChange()
  │   • Delivery statuses -> handleStatusUpdate()
  │   • Coexistence SMB echoes -> processMessageEcho()
  │   • Inbound messages -> lookup `whatsapp_config` by `phone_number_id` (UNIQUE post-013)
  │   • Token decrypt (or __ENV__ / META_SYSTEM_USER_TOKEN fallback)
  │
  ▼  processMessage()
  │   • Identity resolution -> resolveInboundIdentity() (phone or BSUID)
  │   • Contact dedup upsert -> findOrCreateContact()
  │   • Conversation upsert -> findOrCreateConversation()
  │   • Message idempotent upsert -> unique (conversation_id, message_id) [migration 037]
  │   • Atomic unread bump -> RPC bump_conversation_on_inbound() [migration 037]
  │   • Isolated bots / Flow runner / Automations / AI reply
  │
  ▼  Customer Inbox (src/app/(dashboard)/inbox/page.tsx + src/hooks/use-realtime.ts)
      • Supabase Realtime postgres_changes on `messages` and `conversations` (RLS via is_account_member)
```

---

## 2. Live Public Endpoint & Deployment Findings (Verified 2026-12-10)

| Check Target | Method / Test | Observed Result | Meaning |
|---|---|---|---|
| `https://b4u.chat/api/whatsapp/webhook` | `curl -sI` + Meta Webhook `Test` (`123456123`) | `HTTP/2 400` on unauthenticated GET; `HTTP/2 200` with `hub.verify_token=shikha_wa_verify_2026`; Hostinger logs `No config found for phone_number_id: 123456123` | `b4u.chat` webhook endpoint, SSL, middleware exemption, signature check (`1543169234022851`), and `after()` → Supabase admin client are **healthy**. |
| `https://shikhabajaj.online/api/whatsapp/webhook` | `curl -s -L -D -` (2026-12-10 08:23 IST) | `HTTP/2 308` → `/api/whatsapp/webhook/` → **`HTTP/2 404`** (`text/html`) | Legacy domain `shikhabajaj.online` **stopped serving `/api/whatsapp/webhook`**. Any Meta App, WABA override, or phone-number override still pointing to `shikhabajaj.online` fails with `404` and never reaches `b4u.chat`. |
| Hostinger Runtime Logs (`b4u.chat`) during `"hi"` test to `+91 72823 16090` | Observed Dec 9, 13:31–13:38 IST | `13:31` media GET errors on expired IDs; `13:38:41.842 lsnode: no request in 300 seconds, exit.` | Zero HTTP requests arrived from Meta on `b4u.chat` for `+91 72823 16090` (`1379464058575093`), while Meta WhatsApp Manager confirmed `Messages received` increased `50 → 62`. Events are being routed away from `b4u.chat` on Meta's side. |

---

## 3. Codebase Integration Layer Inspection

### A. Webhook Endpoint (`src/app/api/whatsapp/webhook/route.ts` & `src/middleware.ts`)
- **Middleware (`src/middleware.ts:120-125`):** Webhook routes matching `pathname.includes('/webhook')` cleanly bypass browser auth.
- **Signature Verification (`src/lib/whatsapp/webhook-signature.ts`):** Supports comma-separated multi-app secrets (`META_APP_SECRET`). Previously, `POST` returned HTTP `401` without logging (`9429838` added `console.error` on `401` and safe summary `console.info` on POST).
- **Multi-Tenant Lookup (`webhook/route.ts:364-392`):** Queries `whatsapp_config` by `value.metadata.phone_number_id`. Guards against 0 rows and >1 rows cleanly. Handles decryption fallback to `META_SYSTEM_USER_TOKEN`.
- **Database Insertion & Idempotency:** Unique index `(conversation_id, message_id)` (`037_webhook_broadcast_reliability.sql`), `whatsapp_config_phone_number_id_key` (`013_whatsapp_config_phone_number_id_unique.sql`), atomic `bump_conversation_on_inbound` RPC, and Supabase Realtime channels on `messages` & `conversations` (`src/hooks/use-realtime.ts`) are intact and verified for working accounts (`Nashatra`, `Gokuldas`).

### B. Settings Save & Registration (`src/app/api/whatsapp/config/route.ts`)
- **Confirmed Bug #1 (`config/route.ts:492-504`):** When `needsRegistration` is true and no 6-digit PIN is supplied, the comment says `"leave registered_at null"`, **yet line 503 executes `registeredAt = new Date().toISOString()`**, falsely persisting `registered_at` and rendering the green `"Registered — Meta will deliver events to b4u.chat"` banner even though `POST /{phone_number_id}/register` was skipped.
- **Confirmed Bug #2 (`config/route.ts:229-244` & `whatsapp-config.tsx:634-662`):** Although `GET /api/whatsapp/config` computes `waba_subscription.app_id_match`, `whatsapp-config.tsx` ignored `app_id_match === false` in the green banner (`isRegistered = Boolean(config?.registered_at)`) and previously ignored it in `wabaSubscription` text (patched in `9429838`, `isRegistered` still relies on `registered_at`).
- **Confirmed Gap #3:** Neither `config/route.ts` nor `verify-registration/route.ts` inspects **Phone Number-level webhook override** (`GET /{PHONE_NUMBER_ID}?fields=webhook_configuration`). Per Meta documentation, Phone Number-level overrides take precedence **above** both WABA overrides and App default callbacks.

### C. Embedded Signup (`src/app/api/whatsapp/oauth/callback/route.ts`)
- **Confirmed Bug #4 (`oauth/callback/route.ts:474-520`):**
  1. `subscribeWabaToApp({ wabaId, accessToken })` errors are **caught and swallowed** (`console.warn` only).
  2. Even when WABA subscription fails, it persists `status: 'connected'` AND stamps `registered_at: new Date().toISOString()` while leaving `subscribed_apps_at` unset!
  3. It never calls `registerPhoneNumber` (required for standard Cloud API numbers/re-homing across apps) and never checks `webhook_configuration` overrides or Coexistence state before reporting `WA_EMBEDDED_SIGNUP_SUCCESS` (`"Your WhatsApp Business Account is now linked and ready to send messages!"`).

---

## 4. Read-Only Supabase SQL Audit Query (Run in Supabase SQL Editor)

Because production Supabase credentials are not in this local workspace, execute this **100% read-only** SQL query in Supabase SQL Editor to retrieve the exact state of all 6 connected accounts (redacting tokens):

```sql
SELECT
  wc.account_id,
  a.name AS workspace_name,
  p.email AS owner_email,
  wc.phone_number_id,
  wc.waba_id,
  wc.status,
  wc.registered_at,
  wc.subscribed_apps_at,
  wc.last_registration_error,
  wc.created_at,
  wc.updated_at,
  CASE WHEN wc.access_token = '__ENV__' THEN 'ENV_FALLBACK'
       WHEN wc.access_token IS NOT NULL AND length(wc.access_token) > 10 THEN 'ENCRYPTED_PRESENT'
       ELSE 'MISSING' END AS token_state,
  (SELECT MAX(m.created_at)
   FROM messages m
   JOIN conversations c ON c.id = m.conversation_id
   WHERE c.account_id = wc.account_id AND m.sender_type = 'customer') AS last_inbound_at,
  (SELECT MAX(m.created_at)
   FROM messages m
   JOIN conversations c ON c.id = m.conversation_id
   WHERE c.account_id = wc.account_id AND m.sender_type IN ('agent','bot')) AS last_outbound_at,
  (SELECT MAX(m.updated_at)
   FROM messages m
   JOIN conversations c ON c.id = m.conversation_id
   WHERE c.account_id = wc.account_id AND m.status IN ('delivered','read','failed')) AS last_status_at
FROM whatsapp_config wc
LEFT JOIN accounts a ON a.id = wc.account_id
LEFT JOIN profiles p ON p.user_id = wc.user_id
ORDER BY last_inbound_at DESC NULLS LAST;
```
