# B4U.chat — Architecture Overview

## Stack
- **Framework**: Next.js 16.5 (App Router, Turbopack, `output: "standalone"`) + React 19 + TypeScript
- **Database & Auth**: Supabase (Postgres, Auth, Realtime, Storage, 45+ SQL migrations with Row-Level Security)
- **Styling & UI**: Tailwind CSS v4, shadcn/Base UI, Lucide icons, `@xyflow/react`, `recharts`, `next-intl` (`en`, `es`, `ko`, `pt`)
- **AI & Developer**: AI provider integrations, stdio MCP server (`mcp-server/`), versioned REST API (`/api/v1/*`)
- **Billing**: Stripe Checkout & verified webhooks

## Core Architectural Layers
1. **Centralized Product Registry (`src/lib/registry/`)**:
   - Single source of truth for modules (`modules.ts`), features (`features.ts`), integrations (`integrations.ts`), and 18 industry solutions (`solutions.ts`).
   - Powers public marketing pages (`/features`, `/marketplace`, `/solutions`, `/roadmap`) and authenticated discovery pages (`/commerce`, `/payments`, `/bookings`, `/growth-tools`, `/analytics`, `/developer-console`).
2. **Shared Platform Core (`src/lib/platform/`)**:
   - `WorkspaceEventBus` (`event-bus.ts`): typed domain events with scoped `idempotencyKey` deduplication and isolated subscriber error handling.
   - `getModuleEntitlement` (`entitlements.ts`): combines module release status (`available` / `beta` / `coming_soon` / `planned`), workspace beta opt-in, and RBAC (`owner`, `admin`, `agent`, `viewer`).
3. **Security & Multi-Tenancy**:
   - Middleware (`src/middleware.ts`) enforces authentication across all protected dashboard routes and `/api/whatsapp/*` (excluding signed `/api/whatsapp/webhook`).
   - Unconfigured-workspace fallback in `src/middleware.ts`, `src/app/(auth)/layout.tsx`, and `src/app/(dashboard)/layout.tsx` prevents crashes when Supabase env vars are absent.
   - AES-GCM token encryption (`src/lib/whatsapp/encryption.ts`), SSRF validation (`src/lib/webhooks/ssrf.ts`), and HMAC-SHA256 webhook signing (`src/lib/webhooks/sign.ts`).
