-- ============================================================
-- Guruji Travel Autonomous WhatsApp Booking Platform
-- Strict multi-tenant isolation: scoped strictly by account_id
-- via is_account_member(account_id, ...). Other tenants are untouched.
-- ============================================================

-- 1) Isolated workspace configuration (enabled ONLY for Guruji Travel)
CREATE TABLE IF NOT EXISTS public.travel_workspaces (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL UNIQUE REFERENCES public.accounts(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL DEFAULT 'Guruji Travel',
  website_url TEXT NOT NULL DEFAULT 'https://www.gurujitravel.ca/',
  owner_email TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  default_currency TEXT NOT NULL DEFAULT 'CAD',
  default_timezone TEXT NOT NULL DEFAULT 'America/Toronto',
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  demo_mode BOOLEAN NOT NULL DEFAULT TRUE,
  voice_replies_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  supported_languages TEXT[] NOT NULL DEFAULT ARRAY['en', 'hi', 'pa', 'hinglish', 'roman_pa'],
  service_modules JSONB NOT NULL DEFAULT '{}'::jsonb,
  retention_days INTEGER NOT NULL DEFAULT 365,
  casl_consent_required BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2) Captured leads & incomplete enquiries (no-missed-lead architecture)
CREATE TABLE IF NOT EXISTS public.travel_leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  source_channel TEXT NOT NULL DEFAULT 'whatsapp' CHECK (source_channel IN ('whatsapp', 'ctwa_ad', 'meta_lead_ad', 'website_form')),
  ad_campaign_id TEXT,
  ad_name TEXT,
  consent_marketing BOOLEAN NOT NULL DEFAULT FALSE,
  opted_out BOOLEAN NOT NULL DEFAULT FALSE,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'pa', 'hinglish', 'roman_pa')),
  service_type TEXT NOT NULL DEFAULT 'general_inquiry',
  intent TEXT,
  requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  lead_state TEXT NOT NULL DEFAULT 'new' CHECK (lead_state IN ('new', 'qualifying', 'incomplete', 'quoted', 'checkout_pending', 'booked', 'support', 'opted_out', 'closed')),
  resume_stage TEXT,
  last_inbound_event_id TEXT,
  follow_up_count INTEGER NOT NULL DEFAULT 0,
  next_follow_up_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_leads_account_state
  ON public.travel_leads(account_id, lead_state, updated_at DESC);

-- 3) Quotes & CAD fare breakdowns with strict expiration
CREATE TABLE IF NOT EXISTS public.travel_quotes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.travel_leads(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  service_type TEXT NOT NULL,
  supplier_code TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  currency TEXT NOT NULL DEFAULT 'CAD',
  base_fare_cents INTEGER NOT NULL,
  fees_cents INTEGER NOT NULL DEFAULT 0,
  taxes_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  cancellation_terms TEXT NOT NULL,
  offer_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'accepted', 'superseded', 'failed')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_quotes_account_status
  ON public.travel_quotes(account_id, status, expires_at);

-- 4) Travel bookings & visa/insurance application tracking
CREATE TABLE IF NOT EXISTS public.travel_bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.travel_leads(id) ON DELETE SET NULL,
  quote_id UUID REFERENCES public.travel_quotes(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  booking_reference TEXT NOT NULL UNIQUE,
  service_type TEXT NOT NULL,
  supplier_code TEXT NOT NULL,
  supplier_pnr TEXT,
  ticket_number TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  booking_state TEXT NOT NULL DEFAULT 'draft' CHECK (booking_state IN ('draft', 'awaiting_payment', 'supplier_pending', 'confirmed', 'partial_failure', 'amended', 'cancelled', 'refunded', 'failed')),
  currency TEXT NOT NULL DEFAULT 'CAD',
  total_cents INTEGER NOT NULL DEFAULT 0,
  passenger_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  itinerary JSONB NOT NULL DEFAULT '{}'::jsonb,
  verification_dob DATE,
  verification_last_name TEXT,
  confirmed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_bookings_account_state
  ON public.travel_bookings(account_id, booking_state, created_at DESC);

-- 5) Payment transactions with idempotency keys & reconciliation state
CREATE TABLE IF NOT EXISTS public.travel_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.travel_bookings(id) ON DELETE SET NULL,
  quote_id UUID REFERENCES public.travel_quotes(id) ON DELETE SET NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  gateway TEXT NOT NULL DEFAULT 'demo_cad_checkout',
  gateway_session_id TEXT,
  gateway_payment_id TEXT,
  currency TEXT NOT NULL DEFAULT 'CAD',
  amount_cents INTEGER NOT NULL,
  refund_cents INTEGER NOT NULL DEFAULT 0,
  payment_state TEXT NOT NULL DEFAULT 'initiated' CHECK (payment_state IN ('initiated', 'authorized', 'paid', 'failed', 'expired', 'refund_pending', 'refunded', 'reconciliation_required')),
  customer_authorized BOOLEAN NOT NULL DEFAULT FALSE,
  customer_authorized_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  webhook_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_payments_account_state
  ON public.travel_payments(account_id, payment_state, created_at DESC);

-- 6) Durable webhook/event capture, retries & dead-letter queue
CREATE TABLE IF NOT EXISTS public.travel_durable_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'retrying', 'dead_letter')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_durable_jobs_due
  ON public.travel_durable_jobs(account_id, status, next_run_at);

-- 7) Operational incidents & security access audit log
CREATE TABLE IF NOT EXISTS public.travel_incidents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  severity TEXT NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8) Performance & SLA metrics (p50/p95/p99 calculation source)
CREATE TABLE IF NOT EXISTS public.travel_performance_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'whatsapp',
  language TEXT,
  webhook_ack_ms INTEGER,
  supplier_search_ms INTEGER,
  ai_extraction_ms INTEGER,
  response_delivery_ms INTEGER,
  transaction_failed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_metrics_account_created
  ON public.travel_performance_metrics(account_id, created_at DESC);

-- 9) Signed document upload tokens (short-lived links for passports/visas)
CREATE TABLE IF NOT EXISTS public.travel_document_uploads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.travel_bookings(id) ON DELETE SET NULL,
  document_kind TEXT NOT NULL,
  storage_path TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS across all travel tables
ALTER TABLE public.travel_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_durable_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_performance_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_document_uploads ENABLE ROW LEVEL SECURITY;

-- Strict tenant isolation policies using is_account_member() (idempotent)
DROP POLICY IF EXISTS travel_workspaces_select ON public.travel_workspaces;
CREATE POLICY travel_workspaces_select ON public.travel_workspaces FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_workspaces_modify ON public.travel_workspaces;
CREATE POLICY travel_workspaces_modify ON public.travel_workspaces FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_leads_select ON public.travel_leads;
CREATE POLICY travel_leads_select ON public.travel_leads FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_leads_modify ON public.travel_leads;
CREATE POLICY travel_leads_modify ON public.travel_leads FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_quotes_select ON public.travel_quotes;
CREATE POLICY travel_quotes_select ON public.travel_quotes FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_quotes_modify ON public.travel_quotes;
CREATE POLICY travel_quotes_modify ON public.travel_quotes FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_bookings_select ON public.travel_bookings;
CREATE POLICY travel_bookings_select ON public.travel_bookings FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_bookings_modify ON public.travel_bookings;
CREATE POLICY travel_bookings_modify ON public.travel_bookings FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_payments_select ON public.travel_payments;
CREATE POLICY travel_payments_select ON public.travel_payments FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_payments_modify ON public.travel_payments;
CREATE POLICY travel_payments_modify ON public.travel_payments FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_jobs_select ON public.travel_durable_jobs;
CREATE POLICY travel_jobs_select ON public.travel_durable_jobs FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_jobs_modify ON public.travel_durable_jobs;
CREATE POLICY travel_jobs_modify ON public.travel_durable_jobs FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_incidents_select ON public.travel_incidents;
CREATE POLICY travel_incidents_select ON public.travel_incidents FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_incidents_modify ON public.travel_incidents;
CREATE POLICY travel_incidents_modify ON public.travel_incidents FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_metrics_select ON public.travel_performance_metrics;
CREATE POLICY travel_metrics_select ON public.travel_performance_metrics FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_metrics_modify ON public.travel_performance_metrics;
CREATE POLICY travel_metrics_modify ON public.travel_performance_metrics FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_docs_select ON public.travel_document_uploads;
CREATE POLICY travel_docs_select ON public.travel_document_uploads FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_docs_modify ON public.travel_document_uploads;
CREATE POLICY travel_docs_modify ON public.travel_document_uploads FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));
