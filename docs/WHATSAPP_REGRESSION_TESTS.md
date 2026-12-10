# B4U.chat — WhatsApp Regression & End-to-End Test Matrix

## 1. Automated Unit & Integration Tests Verified (Post-Implementation)
Executed in local repo with mocked Meta Graph API / Supabase clients (plus `npm run typecheck`, `eslint` 0 errors / 6 warnings, and `next build` exit 0 across `112` files / `1,156` tests):
- `src/app/api/whatsapp/webhook/route.test.ts` — **30/30 passed**:
  - Signature verification (`x-hub-signature-256` fail closed, multi-app comma-separated secrets)
  - Idempotent replay handling via `(conversation_id, message_id)`
  - Template webhook field routing, failed status persistence, BSUID & phone normalization
- `src/lib/whatsapp/connection-health.test.ts` — **7/7 passed**:
  - Healthy + inbound traffic observed vs outgoing-only (`incoming_messages_not_verified`)
  - Level 1 Phone Number `webhook_configuration` override mismatch (`webhook_routing_error`)
  - Level 2 WABA `override_callback_uri` mismatch and missing/wrong `META_APP_ID` subscription (`subscription_missing`)
  - Level 3 Token App mismatch and expired/corrupt token (`token_expired` / `webhook_routing_error`)
  - Database/unconfigured states (`database_mapping_error`, `unknown`)
- `src/lib/whatsapp/registration.test.ts` — **9/9 passed**:
  - `registerPhoneNumber` 6-digit PIN + idempotent already-registered
  - `subscribeWabaToApp`, `getSubscribedApps`
- `src/lib/whatsapp/meta-api.test.ts` — **13/13 passed**

---

## 2. Additional Suggested Route-Level Test Coverage
- Route-handler unit tests for `POST /api/whatsapp/config` (`registered_at` remains `NULL` when PIN is omitted), `POST /api/whatsapp/oauth/callback` (`status = 'disconnected'` when `subscribeWabaToApp` fails), and `GET/POST /api/whatsapp/health`.

---

## 3. Live E2E Verification Protocol (Per Account After Repair Approval)
For each of the 6 accounts:
1. **Test A (Outbound Template):** Send approved template to authorized test phone; record WAMID.
2. **Test B (Status Webhook):** Confirm `sent` → `delivered` → `read` updates arrive cleanly in B4U.chat and Hostinger logs show `[webhook] POST received`.
3. **Test C (Inbound Diagnostic):** Reply `B4U-DIAGNOSTIC-ACCOUNT-0X`; confirm `[webhook] POST received` → DB `messages` insert → visible in `b4u.chat/inbox` via Supabase Realtime.
4. **Test D (Rich Media & Interactive):** Authorized image, document, voice note, and button reply checks.
5. **Test E (Zero Regression):** Confirm previously working Accounts 1, 2, and 3 continue passing Tests A–C untouched.
