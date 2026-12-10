-- ============================================================
-- Guruji Travel — Superfast Multilingual WhatsApp AI Sales Automation
-- Builds cleanly on top of 202612090001_guruji_travel_platform.sql
-- Multi-tenant isolated (scoped strictly by account_id via is_account_member).
-- Never touches or resets existing production data.
--
-- Rollback strategy (safe non-destructive reverse):
--   DROP TABLE IF EXISTS public.travel_payment_records CASCADE;
--   DROP TABLE IF EXISTS public.travel_quotations CASCADE;
--   DROP TABLE IF EXISTS public.travel_suppliers CASCADE;
--   DROP TABLE IF EXISTS public.travel_owner_notifications CASCADE;
--   DROP TABLE IF EXISTS public.travel_audio_transcriptions CASCADE;
--   DROP TABLE IF EXISTS public.travel_flow_submissions CASCADE;
--   DROP TABLE IF EXISTS public.travel_campaign_routes CASCADE;
--   DROP TABLE IF EXISTS public.travel_requirements CASCADE;
--   DROP TABLE IF EXISTS public.travel_lead_events CASCADE;
--   DROP TABLE IF EXISTS public.travel_service_registry CASCADE;
--   DROP TABLE IF EXISTS public.travel_settings CASCADE;
--   DROP FUNCTION IF EXISTS public.next_guruji_lead_code(UUID);
-- ============================================================

-- 0) Widen ai_configs.provider check if present so accounts can select 'sarvam'
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public' AND table_name = 'ai_configs' AND constraint_name = 'ai_configs_provider_check'
  ) THEN
    ALTER TABLE public.ai_configs DROP CONSTRAINT ai_configs_provider_check;
    ALTER TABLE public.ai_configs
      ADD CONSTRAINT ai_configs_provider_check CHECK (provider IN ('openai', 'anthropic', 'gemini', 'sarvam'));
  END IF;
END $$;

-- 1) Extend travel_workspaces with Phase 1 lead-capture vs Phase 2 quoting flag & lead sequence
ALTER TABLE public.travel_workspaces
  ADD COLUMN IF NOT EXISTS lead_capture_only BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS phase2_quoting_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS lead_sequence_next INTEGER NOT NULL DEFAULT 1001;

-- 2) Tenant-level Owner Notification, STT & AI settings
CREATE TABLE IF NOT EXISTS public.travel_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL UNIQUE REFERENCES public.accounts(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT 'Guruji Travel Owner',
  owner_whatsapp_number TEXT NOT NULL DEFAULT '',
  notification_sender_phone_number_id TEXT,
  notification_language TEXT NOT NULL DEFAULT 'en' CHECK (notification_language IN ('en', 'hi', 'pa')),
  notification_template_name TEXT,
  notify_urgent_only BOOLEAN NOT NULL DEFAULT FALSE,
  batch_notifications BOOLEAN NOT NULL DEFAULT FALSE,
  followup_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  followup_delay_minutes INTEGER NOT NULL DEFAULT 180,
  stt_provider TEXT NOT NULL DEFAULT 'sarvam' CHECK (stt_provider IN ('sarvam', 'openai', 'whisper_local')),
  stt_model TEXT NOT NULL DEFAULT 'saaras:v4',
  stt_fallback_provider TEXT NOT NULL DEFAULT 'openai' CHECK (stt_fallback_provider IN ('openai', 'sarvam', 'none')),
  ai_model TEXT NOT NULL DEFAULT 'sarvam-105b',
  privacy_notice_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  max_audio_retention_hours INTEGER NOT NULL DEFAULT 24,
  enquiry_flow_id TEXT,
  enquiry_flow_mode TEXT NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.travel_settings
  ADD COLUMN IF NOT EXISTS enquiry_flow_id TEXT,
  ADD COLUMN IF NOT EXISTS enquiry_flow_mode TEXT NOT NULL DEFAULT 'published';

-- 3) Verified & provisional editable travel service registry per tenant
CREATE TABLE IF NOT EXISTS public.travel_service_registry (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  service_key TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  provisional BOOLEAN NOT NULL DEFAULT TRUE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, service_key)
);

-- 4) Extend travel_leads with full Lead ID, Lifecycle, Priority, Attribution, AI Pause & Summary
ALTER TABLE public.travel_leads
  ADD COLUMN IF NOT EXISTS lead_code TEXT,
  ADD COLUMN IF NOT EXISTS lifecycle_stage TEXT NOT NULL DEFAULT 'NEW_CONVERSATION',
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS processing_status TEXT NOT NULL DEFAULT 'received',
  ADD COLUMN IF NOT EXISTS notification_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS quotation_status TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS booking_status TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS ai_paused BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS received_via TEXT NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS source_attribution JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS original_message TEXT,
  ADD COLUMN IF NOT EXISTS ai_summary TEXT,
  ADD COLUMN IF NOT EXISTS owner_notes TEXT,
  ADD COLUMN IF NOT EXISTS extracted_requirement JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS idx_travel_leads_account_code
  ON public.travel_leads(account_id, lead_code)
  WHERE lead_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_travel_leads_account_lifecycle_priority
  ON public.travel_leads(account_id, lifecycle_stage, priority, updated_at DESC);

-- Atomic sequential lead code generator (GT-1001, GT-1002, ...)
CREATE OR REPLACE FUNCTION public.next_guruji_lead_code(p_account_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  UPDATE public.travel_workspaces
     SET lead_sequence_next = lead_sequence_next + 1,
         updated_at = NOW()
   WHERE account_id = p_account_id
  RETURNING lead_sequence_next - 1 INTO v_seq;

  IF v_seq IS NULL THEN
    v_seq := 1001;
  END IF;

  RETURN 'GT-' || v_seq::TEXT;
END;
$$;

-- 5) Timestamped Customer Journey Events
CREATE TABLE IF NOT EXISTS public.travel_lead_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.travel_leads(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  lifecycle_stage TEXT,
  actor TEXT NOT NULL DEFAULT 'system',
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_lead_events_lead
  ON public.travel_lead_events(account_id, lead_id, created_at DESC);

-- 6) Structured Requirement Snapshots (all unknowns remain null)
CREATE TABLE IF NOT EXISTS public.travel_requirements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.travel_leads(id) ON DELETE CASCADE,
  intent TEXT NOT NULL,
  service TEXT NOT NULL,
  origin TEXT,
  destination TEXT,
  travel_period TEXT,
  travel_date DATE,
  urgency TEXT NOT NULL DEFAULT 'normal',
  language TEXT NOT NULL DEFAULT 'en',
  existing_booking_reference TEXT,
  customer_requirement TEXT NOT NULL,
  additional_information TEXT,
  requires_owner_action BOOLEAN NOT NULL DEFAULT TRUE,
  confidence NUMERIC(4, 3),
  extraction_source TEXT NOT NULL DEFAULT 'hybrid',
  raw_message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_requirements_lead
  ON public.travel_requirements(account_id, lead_id, created_at DESC);

-- 7) Campaign Routing Registry (Facebook/Instagram CTWA, Google, Website, QR)
CREATE TABLE IF NOT EXISTS public.travel_campaign_routes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  source_id TEXT,
  campaign_name TEXT NOT NULL,
  headline_pattern TEXT,
  default_service TEXT NOT NULL DEFAULT 'flight_ticket',
  default_intent TEXT NOT NULL DEFAULT 'flight_enquiry',
  default_route TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_campaign_routes_account
  ON public.travel_campaign_routes(account_id, active);

-- 8) Native WhatsApp Flow nfm_reply submissions
CREATE TABLE IF NOT EXISTS public.travel_flow_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.travel_leads(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  flow_token TEXT,
  flow_name TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  response_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  inbound_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_flow_submissions_account
  ON public.travel_flow_submissions(account_id, created_at DESC);

-- 9) Voice Note Audio Transcription Audit & Retries
CREATE TABLE IF NOT EXISTS public.travel_audio_transcriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.travel_leads(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  inbound_message_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  mime_type TEXT,
  file_size_bytes INTEGER,
  provider TEXT NOT NULL DEFAULT 'sarvam',
  model TEXT,
  detected_language TEXT,
  transcript TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'retrying', 'failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER,
  error_message TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, inbound_message_id)
);

-- 10) Owner WhatsApp Notifications & Delivery Lifecycle Tracking
CREATE TABLE IF NOT EXISTS public.travel_owner_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.travel_leads(id) ON DELETE CASCADE,
  lead_code TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  sender_phone_number_id TEXT,
  recipient_phone TEXT NOT NULL,
  template_name TEXT,
  message_text TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  whatsapp_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_owner_notifications_wamid
  ON public.travel_owner_notifications(whatsapp_message_id)
  WHERE whatsapp_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_travel_owner_notifications_account
  ON public.travel_owner_notifications(account_id, status, created_at DESC);

-- 11) Phase 2 Normalized Suppliers, Quotations & Payment Records (feature-flagged)
CREATE TABLE IF NOT EXISTS public.travel_suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  supplier_code TEXT NOT NULL,
  categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  contact_email TEXT,
  contact_phone TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, supplier_code)
);

CREATE TABLE IF NOT EXISTS public.travel_quotations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.travel_leads(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES public.travel_suppliers(id) ON DELETE SET NULL,
  currency TEXT NOT NULL DEFAULT 'CAD',
  supplier_cost_cents INTEGER NOT NULL DEFAULT 0,
  markup_cents INTEGER NOT NULL DEFAULT 0,
  customer_total_cents INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  valid_until TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'sent', 'accepted', 'expired', 'cancelled')),
  owner_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.travel_payment_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.travel_leads(id) ON DELETE SET NULL,
  quotation_id UUID REFERENCES public.travel_quotations(id) ON DELETE SET NULL,
  gateway TEXT NOT NULL DEFAULT 'stripe',
  gateway_session_id TEXT,
  currency TEXT NOT NULL DEFAULT 'CAD',
  amount_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS across all new entities
ALTER TABLE public.travel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_service_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_lead_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_campaign_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_flow_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_audio_transcriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_owner_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_payment_records ENABLE ROW LEVEL SECURITY;

-- Tenant-scoped RLS policies (idempotent)
DROP POLICY IF EXISTS travel_settings_select ON public.travel_settings;
CREATE POLICY travel_settings_select ON public.travel_settings FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_settings_modify ON public.travel_settings;
CREATE POLICY travel_settings_modify ON public.travel_settings FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_service_registry_select ON public.travel_service_registry;
CREATE POLICY travel_service_registry_select ON public.travel_service_registry FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_service_registry_modify ON public.travel_service_registry;
CREATE POLICY travel_service_registry_modify ON public.travel_service_registry FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_lead_events_select ON public.travel_lead_events;
CREATE POLICY travel_lead_events_select ON public.travel_lead_events FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_lead_events_modify ON public.travel_lead_events;
CREATE POLICY travel_lead_events_modify ON public.travel_lead_events FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_requirements_select ON public.travel_requirements;
CREATE POLICY travel_requirements_select ON public.travel_requirements FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_requirements_modify ON public.travel_requirements;
CREATE POLICY travel_requirements_modify ON public.travel_requirements FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_campaign_routes_select ON public.travel_campaign_routes;
CREATE POLICY travel_campaign_routes_select ON public.travel_campaign_routes FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_campaign_routes_modify ON public.travel_campaign_routes;
CREATE POLICY travel_campaign_routes_modify ON public.travel_campaign_routes FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_flow_submissions_select ON public.travel_flow_submissions;
CREATE POLICY travel_flow_submissions_select ON public.travel_flow_submissions FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_flow_submissions_modify ON public.travel_flow_submissions;
CREATE POLICY travel_flow_submissions_modify ON public.travel_flow_submissions FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_audio_transcriptions_select ON public.travel_audio_transcriptions;
CREATE POLICY travel_audio_transcriptions_select ON public.travel_audio_transcriptions FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_audio_transcriptions_modify ON public.travel_audio_transcriptions;
CREATE POLICY travel_audio_transcriptions_modify ON public.travel_audio_transcriptions FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_owner_notifications_select ON public.travel_owner_notifications;
CREATE POLICY travel_owner_notifications_select ON public.travel_owner_notifications FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_owner_notifications_modify ON public.travel_owner_notifications;
CREATE POLICY travel_owner_notifications_modify ON public.travel_owner_notifications FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_suppliers_select ON public.travel_suppliers;
CREATE POLICY travel_suppliers_select ON public.travel_suppliers FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_suppliers_modify ON public.travel_suppliers;
CREATE POLICY travel_suppliers_modify ON public.travel_suppliers FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS travel_quotations_select ON public.travel_quotations;
CREATE POLICY travel_quotations_select ON public.travel_quotations FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_quotations_modify ON public.travel_quotations;
CREATE POLICY travel_quotations_modify ON public.travel_quotations FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS travel_payment_records_select ON public.travel_payment_records;
CREATE POLICY travel_payment_records_select ON public.travel_payment_records FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS travel_payment_records_modify ON public.travel_payment_records;
CREATE POLICY travel_payment_records_modify ON public.travel_payment_records FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));
