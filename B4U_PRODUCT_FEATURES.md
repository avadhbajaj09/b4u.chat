# B4U.chat — Product Features Registry

**Positioning:** B4U — Your Entire Business. Connected. (*Communicate. Automate. Sell. Get Paid. Grow.*)

Source of truth in code: `src/lib/registry/modules.ts` and `src/lib/registry/features.ts`.

## Module Availability Summary

| Module | Public Route | Dashboard Route | Status |
|---|---|---|---|
| B4U Connect | `/features/connect` | `/settings?tab=whatsapp` | Available Now |
| B4U Inbox | `/features/inbox` | `/inbox` | Available Now |
| B4U AI | `/features/ai` | `/agents` | Available Now |
| B4U Flow | `/features/automation` | `/flows` | Available Now |
| B4U Commerce | `/features/commerce` | `/commerce` | Coming Soon |
| B4U Pay | `/features/payments` | `/payments` | Beta |
| B4U CRM | `/features/crm` | `/leads` & `/pipelines` | Available Now |
| B4U Campaigns | `/features/campaigns` | `/broadcasts` | Available Now |
| B4U Analytics | `/features/analytics` | `/analytics` | Available Now |
| B4U Booking | `/features/booking` | `/bookings` | Planned |
| B4U Growth Tools | `/features/growth-tools` | `/growth-tools` | Beta |
| B4U Integrations | `/marketplace` | `/integrations` | Available Now |
| B4U Developers | `/developers` | `/developer-console` | Available Now |
| Agency & Enterprise | `/security` | `/settings?tab=members` | Available Now |

## Verified Live Capabilities (`Available Now`)

- **B4U Connect**: Official WhatsApp Business Cloud API (Embedded Signup + Direct API Credentials), 0% Meta markup, interactive buttons & lists, media & document messaging with Supabase storage caching.
- **B4U Inbox**: Multi-agent real-time inbox, conversation assignment, labels, internal notes, quick replies, AI reply drafts, human handover, and 24-hour customer service window enforcement.
- **B4U AI**: AI support/sales/qualification agents, workspace knowledge base, agent testing playground, token & cost monitoring, and handover guardrails.
- **B4U Flow**: Visual drag-and-drop flow canvas (`@xyflow/react`), rule/cron automations, templates, and execution logs.
- **B4U CRM**: Deduplicated contacts, custom fields, CSV import, tags, broadcast opt-out exclusions, lead tracking, and multi-currency Kanban sales pipelines.
- **B4U Campaigns**: Meta template creation, submission & status sync, AI template drafting, dynamic variables, scheduled broadcasts, and delivery/read/failure reporting.
- **B4U Analytics**: Dashboard KPIs, broadcast analytics, AI usage tracking, and WhatsApp messaging wallet ledger.
- **B4U Developers**: Versioned REST API (`/api/v1/*`), scoped API keys, HMAC-SHA256 signed webhooks, and official MCP server (`mcp-server/`).
- **B4U Growth Tools**: Click-to-chat WhatsApp link & QR code generator (`WhatsAppShareTools`).
- **Agency & Enterprise**: Multi-tenant workspace isolation (Supabase RLS), RBAC (`owner`, `admin`, `agent`, `viewer`), team invitations, and ownership transfer.
