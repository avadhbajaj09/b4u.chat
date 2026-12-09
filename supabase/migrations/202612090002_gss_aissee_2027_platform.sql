-- ============================================================
-- Gokuldas Sainik School (GSS) AISSEE 2027-28 Admission Automation
-- Strict Workspace-Scoped Schema (B4U.chat)
-- Target Workspace: gsskhargone@gmail.com (+919993197533)
-- Idempotent & RLS-isolated by account_id via is_account_member().
-- Does NOT modify global defaults or any other tenant's data.
-- ============================================================

-- 1. Authorized Workspace Configuration & Connection Verification
CREATE TABLE IF NOT EXISTS public.gss_workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL UNIQUE REFERENCES public.accounts(id) ON DELETE CASCADE,
  resolved_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  owner_email TEXT NOT NULL,
  authorized_whatsapp_number TEXT NOT NULL,
  resolved_waba_id TEXT,
  resolved_phone_number_id TEXT,
  verified_display_phone TEXT,
  connection_verified_at TIMESTAMPTZ,
  organization_name TEXT NOT NULL DEFAULT 'Gokuldas Public School',
  campaign_brand TEXT NOT NULL DEFAULT 'Gokuldas Sainik School, Khargone',
  campaign_name TEXT NOT NULL DEFAULT 'AISSEE 2027 Class 9 Admissions',
  academic_session TEXT NOT NULL DEFAULT '2027-28',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  bot_name TEXT NOT NULL DEFAULT 'GSS Admission Assistant',
  target_database_size INTEGER NOT NULL DEFAULT 5000,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mode TEXT NOT NULL DEFAULT 'draft' CHECK (mode IN ('draft', 'test', 'live')),
  voice_notes_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  test_recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  bulk_approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  bulk_approved_at TIMESTAMPTZ,
  pipeline_id UUID,
  flow_id UUID,
  template_id UUID,
  audit_trail JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Admin-Editable NTA Examination Deadline Configuration (Node B2)
CREATE TABLE IF NOT EXISTS public.gss_exam_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL UNIQUE REFERENCES public.accounts(id) ON DELETE CASCADE,
  regular_registration_deadline DATE NOT NULL DEFAULT '2026-12-05',
  late_registration_deadline DATE NOT NULL DEFAULT '2026-12-09',
  verified_cutoff_time TEXT,
  late_fee INTEGER NOT NULL DEFAULT 500,
  correction_start DATE NOT NULL DEFAULT '2026-12-10',
  correction_end DATE NOT NULL DEFAULT '2026-12-12',
  city_intimation_date DATE DEFAULT '2027-01-11',
  admit_card_date DATE DEFAULT '2027-01-25',
  exam_date DATE DEFAULT '2027-01-31',
  result_date DATE,
  registration_status TEXT NOT NULL DEFAULT 'verification_required'
    CHECK (registration_status IN ('open', 'late_registration_open', 'closed', 'reopened', 'verification_required')),
  official_source_url TEXT NOT NULL DEFAULT 'https://exams.nta.nic.in/sainik-school-society/',
  extension_notification_url TEXT NOT NULL DEFAULT 'https://nta.ac.in/Download/Notice/Notice_20261202190130.pdf',
  original_notification_url TEXT NOT NULL DEFAULT 'https://nta.ac.in/Download/Notice/Notice_20261103151121.PDF',
  last_verified_at TIMESTAMPTZ,
  verified_by TEXT,
  manual_status_override TEXT
    CHECK (manual_status_override IS NULL OR manual_status_override IN ('open', 'late_registration_open', 'closed', 'reopened', 'verification_required')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Structured Bilingual Knowledge Base (Draft vs Approved Guarded)
CREATE TABLE IF NOT EXISTS public.gss_knowledge_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  entry_key TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  content_hi TEXT NOT NULL,
  content_en TEXT NOT NULL,
  source_url TEXT,
  source_document TEXT,
  approval_status TEXT NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('approved', 'draft', 'archived')),
  verified_at TIMESTAMPTZ,
  approved_by TEXT,
  academic_session TEXT NOT NULL DEFAULT '2027-28',
  effective_from DATE,
  effective_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, entry_key)
);

-- 4. Approved School Media & Prospectus Assets (Flow H)
CREATE TABLE IF NOT EXISTS public.gss_media_assets (
  asset_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  asset_key TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  title_en TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('video', 'document', 'image', 'link')),
  approved_url TEXT,
  media_id TEXT,
  topic TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'missing' CHECK (approval_status IN ('approved', 'draft', 'missing', 'archived')),
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, asset_key)
);

-- 5. Editable Flow Configuration, Scripts, AI System Prompt & Lead Scoring
CREATE TABLE IF NOT EXISTS public.gss_flow_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL UNIQUE REFERENCES public.accounts(id) ON DELETE CASCADE,
  ai_system_prompt TEXT NOT NULL,
  modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  bilingual_scripts JSONB NOT NULL DEFAULT '{}'::jsonb,
  scoring_weights JSONB NOT NULL DEFAULT '{}'::jsonb,
  lead_thresholds JSONB NOT NULL DEFAULT '{}'::jsonb,
  template_fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Parent Conversation State & Lead Qualification Record
CREATE TABLE IF NOT EXISTS public.gss_conversation_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  preferred_language TEXT NOT NULL DEFAULT 'unknown' CHECK (preferred_language IN ('hi', 'en', 'hinglish', 'unknown')),
  current_module TEXT NOT NULL DEFAULT '00_initial_template',
  current_flow_node TEXT NOT NULL DEFAULT 'awaiting_response',
  mode TEXT NOT NULL DEFAULT 'bot' CHECK (mode IN ('bot', 'human', 'closed', 'opted_out', 'wrong_number')),
  campaign_member BOOLEAN NOT NULL DEFAULT FALSE,
  last_template_wamid TEXT,
  last_template_name TEXT,
  application_status TEXT NOT NULL DEFAULT 'unknown' CHECK (application_status IN ('submitted', 'not_submitted', 'incomplete', 'payment_pending', 'unknown')),
  exam_appearance_status TEXT NOT NULL DEFAULT 'unknown' CHECK (exam_appearance_status IN ('confirmed_by_parent', 'undecided', 'not_appearing', 'unknown')),
  application_payment_status TEXT NOT NULL DEFAULT 'unknown',
  missed_deadline BOOLEAN DEFAULT NULL,
  reason_not_appearing TEXT,
  application_assistance_required BOOLEAN DEFAULT FALSE,
  application_confirmed_at TIMESTAMPTZ,
  parent_name TEXT,
  parent_city TEXT,
  preferred_school_type TEXT NOT NULL DEFAULT 'unknown',
  shortlisted_schools TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  school_awareness TEXT NOT NULL DEFAULT 'unknown' CHECK (school_awareness IN ('aware', 'partially_aware', 'unaware', 'unknown')),
  initial_gss_interest TEXT NOT NULL DEFAULT 'unknown',
  current_gss_interest TEXT NOT NULL DEFAULT 'unknown',
  parent_priorities TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  primary_objection TEXT,
  secondary_objection TEXT,
  effective_selling_point TEXT,
  exam_updates_consent TEXT NOT NULL DEFAULT 'unknown' CHECK (exam_updates_consent IN ('granted', 'denied', 'unknown')),
  exam_updates_consent_at TIMESTAMPTZ,
  school_updates_consent TEXT NOT NULL DEFAULT 'unknown' CHECK (school_updates_consent IN ('granted', 'denied', 'unknown')),
  school_updates_consent_at TIMESTAMPTZ,
  reopening_updates_consent TEXT NOT NULL DEFAULT 'unknown' CHECK (reopening_updates_consent IN ('granted', 'denied', 'unknown')),
  callback_consent BOOLEAN NOT NULL DEFAULT FALSE,
  marketing_opt_in_status TEXT NOT NULL DEFAULT 'unknown' CHECK (marketing_opt_in_status IN ('opted_in', 'opted_out', 'unknown')),
  marketing_opt_in_source TEXT,
  marketing_opt_in_at TIMESTAMPTZ,
  do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
  lead_category TEXT NOT NULL DEFAULT 'unknown' CHECK (lead_category IN ('hot', 'warm', 'potential', 'not_applying', 'unknown', 'do_not_contact')),
  lead_score INTEGER NOT NULL DEFAULT 0 CHECK (lead_score >= 0 AND lead_score <= 100),
  scored_actions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  admission_stage TEXT NOT NULL DEFAULT 'Database imported',
  callback_requested BOOLEAN NOT NULL DEFAULT FALSE,
  callback_date DATE,
  callback_time TEXT,
  callback_status TEXT,
  assigned_counsellor TEXT,
  campus_visit_requested BOOLEAN NOT NULL DEFAULT FALSE,
  campus_visit_status TEXT,
  conversation_summary TEXT,
  unknown_streak INTEGER NOT NULL DEFAULT 0,
  last_inbound_wamid TEXT,
  history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_conversation_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, contact_id)
);

-- 7. Counsellor Tasks, Callback Requests, Campus Visits & Content Requests
CREATE TABLE IF NOT EXISTS public.gss_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  task_type TEXT NOT NULL CHECK (task_type IN ('callback', 'campus_visit', 'application_help', 'content_request', 'counsellor_handover')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'completed', 'failed', 'cancelled')),
  requested_date DATE,
  requested_time TEXT,
  visitors_count INTEGER,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Granular Consent Audit Trail (Exam vs School vs Reopening)
CREATE TABLE IF NOT EXISTS public.gss_consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('exam_updates', 'school_updates', 'reopening_updates', 'callback', 'global_opt_out')),
  consent_value TEXT NOT NULL CHECK (consent_value IN ('granted', 'denied', 'revoked')),
  source_message_id TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Minimal Permanent Opt-Out Suppression (survives imports/re-imports)
CREATE TABLE IF NOT EXISTS public.gss_opt_out_suppressions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'opt_out',
  source_message_id TEXT,
  suppressed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, phone_e164)
);

-- 10. Activity / Tag / Stage Audit Logs
CREATE TABLE IF NOT EXISTS public.gss_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Draft Broadcast Campaign & Pacing Queue
CREATE TABLE IF NOT EXISTS public.gss_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pilot_ready', 'approved', 'running', 'paused', 'cancelled', 'completed')),
  broadcast_id UUID REFERENCES public.broadcasts(id) ON DELETE SET NULL,
  prelaunch_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  pacing_per_minute INTEGER NOT NULL DEFAULT 30,
  daily_limit_tier INTEGER NOT NULL DEFAULT 250,
  admin_approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, name)
);

CREATE TABLE IF NOT EXISTS public.gss_campaign_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.gss_campaigns(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'sent', 'delivered', 'read', 'failed', 'skipped_opt_out', 'skipped_no_permission', 'cancelled')),
  wamid TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  failure_reason TEXT,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, contact_id)
);

-- 12. Performance / Latency Telemetry (p50, p95, p99 tracking)
CREATE TABLE IF NOT EXISTS public.gss_latency_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  route_type TEXT NOT NULL CHECK (route_type IN ('deterministic_button', 'deterministic_optout', 'ai_reply', 'template_send', 'webhook')),
  latency_ms INTEGER NOT NULL,
  provider_timed_out BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_gss_states_account_category ON public.gss_conversation_states(account_id, lead_category, application_status);
CREATE INDEX IF NOT EXISTS idx_gss_states_account_wamid ON public.gss_conversation_states(account_id, last_inbound_wamid);
CREATE INDEX IF NOT EXISTS idx_gss_tasks_account_status ON public.gss_tasks(account_id, task_type, status);
CREATE INDEX IF NOT EXISTS idx_gss_campaign_queue_status ON public.gss_campaign_queue(campaign_id, status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_gss_latency_account_created ON public.gss_latency_events(account_id, created_at DESC);

-- Enable RLS & enforce strict tenant isolation
ALTER TABLE public.gss_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_exam_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_knowledge_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_flow_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_conversation_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_consent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_opt_out_suppressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_campaign_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gss_latency_events ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'gss_workspaces', 'gss_exam_config', 'gss_knowledge_entries',
    'gss_flow_configs', 'gss_conversation_states', 'gss_tasks',
    'gss_consent_events', 'gss_opt_out_suppressions', 'gss_activity_logs',
    'gss_campaigns', 'gss_campaign_queue', 'gss_latency_events'
  ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_all ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY %I_tenant_all ON public.%I FOR ALL USING (is_account_member(account_id)) WITH CHECK (is_account_member(account_id))',
      t, t
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS gss_media_assets_tenant_all ON public.gss_media_assets;
CREATE POLICY gss_media_assets_tenant_all ON public.gss_media_assets
  FOR ALL USING (is_account_member(workspace_id)) WITH CHECK (is_account_member(workspace_id));
