# Guruji Travel Autonomous WhatsApp Booking Platform

Isolated multi-tenant travel automation platform inside B4U.chat built specifically for **Guruji Travel** (`https://www.gurujitravel.ca/`) on account **`avadhbajaj02@gmail.com`** (`+91 7282 316090`), leaving all other tenants untouched.

## Implemented Modules

- **Migration:** [202612090001_guruji_travel_platform.sql](file:///Users/shikha/b4u.chat/supabase/migrations/202612090001_guruji_travel_platform.sql)
  - `travel_workspaces`, `travel_leads`, `travel_quotes`, `travel_bookings`, `travel_payments`, `travel_durable_jobs`, `travel_incidents`, `travel_performance_metrics`, `travel_document_uploads` — all isolated by `account_id` RLS (`is_account_member`).
- **Isolated Seed & Active B4U Flow (`avadhbajaj02@gmail.com` ONLY):** [guruji_travel_avadhbajaj02.sql](file:///Users/shikha/b4u.chat/supabase/seeds/guruji_travel_avadhbajaj02.sql)
- **Catalog (28 Independent Services):** [catalog.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/catalog.ts)
- **Date Intelligence (`YYYY-MM-DD`, Leap Years, Timezones, Natural & Ambiguous Dates):** [dates.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/dates.ts)
- **Multilingual Engine (`en`, `hi`, `pa`, `hinglish`, `roman_pa`) & Voice (`Whisper` + `TTS`):** [i18n.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/i18n.ts), [voice.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/voice.ts)
- **Structured AI Conversation & Deterministic Business State Machine:** [ai-engine.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/ai-engine.ts)
- **Meta Native WhatsApp Flows JSON (`v6.0` / Data API `v3.0`) & Interactive Menus:** [meta-flows.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/meta-flows.ts), `sendInteractiveFlow` in [meta-api.ts](file:///Users/shikha/b4u.chat/src/lib/whatsapp/meta-api.ts)
- **Standardized Supplier Adapters & Realistic Demo Inventory:** [suppliers.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/suppliers.ts)
- **CAD Checkout, Authorization, Idempotency & Reconciliation:** [payments.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/payments.ts)
- **Security, Card Redaction, Ownership Verification & Legal Guardrails:** [security.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/security.ts)
- **Durable Queue, Backoff & Recovery:** [recovery.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/recovery.ts)
- **Runtime Orchestrator & Webhook Hook (Tenant-Gated):** [runtime.ts](file:///Users/shikha/b4u.chat/src/lib/guruji-travel/runtime.ts), [webhook/route.ts](file:///Users/shikha/b4u.chat/src/app/api/whatsapp/webhook/route.ts)
- **Owner Dashboard:** [travel/page.tsx](file:///Users/shikha/b4u.chat/src/app/(dashboard)/travel/page.tsx), [guruji-travel-dashboard.tsx](file:///Users/shikha/b4u.chat/src/components/travel/guruji-travel-dashboard.tsx)

## API Endpoints

- `GET / POST /api/guruji-travel/flow-exchange` — Meta Flow JSON schema export (`?kind=flight_booking|hotel_car_stay|visa_checklist|insurance_quote|manage_booking`) and dynamic Data Exchange validation callback.
- `POST /api/guruji-travel/leads` — Capture Click-to-WhatsApp ads, Meta Lead Ads, and website enquiry forms with consent & ad attribution.
- `GET / POST /api/guruji-travel/checkout` — Short-lived CAD hosted checkout validation and signed idempotent webhook reconciliation.
- `GET / POST /api/guruji-travel/documents` — Short-lived HMAC-signed passport/visa document upload portal.
- `GET / PATCH /api/guruji-travel/dashboard` — Owner KPIs (`p50`/`p95`/`p99`, CAD revenue/refunds, supplier health, language distribution) and independent module/demo toggles.
- `POST /api/guruji-travel/demo` — Interactive multilingual & voice demo simulator (never charges money or issues real tickets).
- `POST /api/guruji-travel/recovery` — Dead-letter replay and operational incident resolution.

## Setup Instructions for `avadhbajaj02@gmail.com` (`+91 7282 316090`)

1. Run migration [202612090001_guruji_travel_platform.sql](file:///Users/shikha/b4u.chat/supabase/migrations/202612090001_guruji_travel_platform.sql) in **Supabase → SQL Editor**.
2. Run seed [guruji_travel_avadhbajaj02.sql](file:///Users/shikha/b4u.chat/supabase/seeds/guruji_travel_avadhbajaj02.sql) in **Supabase → SQL Editor** — this provisions `travel_workspaces` AND creates/activates the **Guruji Travel Autonomous Assistant** flow strictly inside `avadhbajaj02@gmail.com`'s account.
3. Optional Hostinger environment variables:
   - `OPENAI_API_KEY` (or BYO OpenAI key in **AI Employee** settings) for live Whisper voice transcription and spoken TTS replies.
   - `GURUJI_TRAVEL_SIGNING_SECRET` (defaults to `ENCRYPTION_KEY` / `META_APP_SECRET` if unset) for short-lived upload & checkout URLs.
   - `GURUJI_PAYMENT_WEBHOOK_SECRET` when connecting the agency's live CAD payment gateway webhook.
4. Open `https://b4u.chat/travel` while signed in as `avadhbajaj02@gmail.com` to access the **Guruji Travel Owner Dashboard** & interactive simulator.

## Remaining Production Integration Requirements (Before Turning Demo Mode Off)

1. Live Flight GDS (Amadeus / Sabre / Travelport) credentials, IATA/TICO agency accreditation, and ticketing authority.
2. Live Accommodation, Car Rental, Holiday Package, and Canadian Travel Insurance (Manulife / Allianz / TuGo) API credentials & commercial agreements.
3. Agency CAD hosted payment gateway credentials + `GURUJI_PAYMENT_WEBHOOK_SECRET` configuration.
4. Legal / RCIC / RIBOs licensing review before disabling guidance-only disclaimers.
