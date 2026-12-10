# Meta Developer Support Escalation Template *(Use Only If All Local & Graph API Checks Pass)*

> Escalate to Meta Developer Support **only** after verifying:
> 1. `GET /{PHONE_NUMBER_ID}?fields=webhook_configuration` has no wrong override.
> 2. `GET /{WABA_ID}/subscribed_apps` includes App ID `1543169234022851` with no stale `override_callback_uri`.
> 3. `/debug_token` confirms System User Token belongs to App `1543169234022851`, is valid, and has `whatsapp_business_management` + `whatsapp_business_messaging`.
> 4. Meta App `1543169234022851` is in **Live** mode and `messages` is subscribed to `https://b4u.chat/api/whatsapp/webhook` (and `GET` + Meta Dashboard `Test` button return `200 OK`).

---

## Sanitized Escalation Details

- **Meta App ID:** `1543169234022851` (`b4u.chat`, Live Mode)
- **Webhook Callback URL:** `https://b4u.chat/api/whatsapp/webhook` (Graph API `v21.0` / `v25.0`, `messages` + `smb_message_echoes` subscribed)
- **Affected WABA ID:** `[INSERT_WABA_ID, e.g., 2200919450474685]`
- **Affected Phone Number ID:** `[INSERT_PHONE_NUMBER_ID, e.g., 1379464058575093]`
- **Observed Behavior:**
  - Outbound API messages and Utility templates succeed (`Messages delivered` increases in WhatsApp Manager).
  - External customer replies appear in WhatsApp Manager Delivery Insights (`Messages received` increments from `50` to `62` between Dec 8 and Dec 9), proving Meta's servers receive the customer messages.
  - Sample synthetic webhook `Test` from App Dashboard (`1543169234022851`) reaches `https://b4u.chat/api/whatsapp/webhook` with `HTTP 200`.
  - Real inbound webhook deliveries for this production Phone Number ID never reach `https://b4u.chat/api/whatsapp/webhook` (zero HTTP POSTs recorded on server).
- **Evidence Attached:**
  - Sanitized `GET /{WABA_ID}/subscribed_apps` output confirming App `1543169234022851` subscription
  - Sanitized `GET /{PHONE_NUMBER_ID}?fields=id,display_phone_number,quality_rating,webhook_configuration`
  - Exact UTC timestamps + sample `wamid` of external test messages not delivered to webhook.
