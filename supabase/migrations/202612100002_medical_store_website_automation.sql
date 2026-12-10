-- =============================================================================
-- B4U.chat — Medical Store Website WhatsApp Automation (medical_store_website_up_v1)
-- Strictly scoped & disabled by default (enabled = FALSE) until live verification.
-- Additive, idempotent, backward-compatible migration.
-- =============================================================================

-- 1) Private document storage bucket (NEVER publicly accessible)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'medical-store-docs',
  'medical-store-docs',
  FALSE,
  16777216, -- 16 MB max
  ARRAY[
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/pdf',
    'text/csv',
    'application/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Private storage RLS: only authenticated members of the owning account
-- whose object key starts with `account-<account_id>/` can read/write.
DROP POLICY IF EXISTS medical_store_docs_select ON storage.objects;
CREATE POLICY medical_store_docs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'medical-store-docs'
    AND split_part(name, '/', 1) LIKE 'account-%'
    AND is_account_member(
      NULLIF(replace(split_part(name, '/', 1), 'account-', ''), '')::UUID,
      'agent'
    )
  );

DROP POLICY IF EXISTS medical_store_docs_insert ON storage.objects;
CREATE POLICY medical_store_docs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'medical-store-docs'
    AND split_part(name, '/', 1) LIKE 'account-%'
    AND is_account_member(
      NULLIF(replace(split_part(name, '/', 1), 'account-', ''), '')::UUID,
      'agent'
    )
  );

-- 2) Workspace configuration & strict isolation gate (account-level feature flag)
CREATE TABLE IF NOT EXISTS public.medical_store_workspaces (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL UNIQUE REFERENCES public.accounts(id) ON DELETE CASCADE,
  automation_identifier TEXT NOT NULL DEFAULT 'medical_store_website_up_v1',
  automation_name TEXT NOT NULL DEFAULT 'Medical Store Website Automation',
  owner_email TEXT NOT NULL,
  authorized_whatsapp_number TEXT NOT NULL,
  resolved_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_waba_id TEXT,
  authorized_phone_number_id TEXT,
  resolved_meta_app_id TEXT,
  verified_display_phone TEXT,
  connection_verified_at TIMESTAMPTZ,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  language TEXT NOT NULL DEFAULT 'hi',
  template_name TEXT NOT NULL DEFAULT 'medical_website_request_update',
  template_id UUID REFERENCES public.message_templates(id) ON DELETE SET NULL,
  meta_template_id TEXT,
  template_status TEXT NOT NULL DEFAULT 'NOT_CREATED',
  price_config_json JSONB,
  pipeline_id UUID REFERENCES public.pipelines(id) ON DELETE SET NULL,
  flow_id UUID REFERENCES public.flows(id) ON DELETE SET NULL,
  owner_notification_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3) Leads & deterministic per-contact conversation state (one lead per contact per account)
CREATE TABLE IF NOT EXISTS public.medical_store_leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  business_phone_number_id TEXT NOT NULL,
  customer_wa_id TEXT NOT NULL,
  customer_profile_name TEXT,
  store_name TEXT,
  store_location TEXT,
  customer_requirement TEXT,
  lead_source TEXT NOT NULL DEFAULT 'whatsapp',
  template_name TEXT,
  selected_button TEXT,
  documents_received INTEGER NOT NULL DEFAULT 0,
  document_status TEXT NOT NULL DEFAULT 'Not Submitted',
  conversation_status TEXT NOT NULL DEFAULT 'Active',
  lead_status TEXT NOT NULL DEFAULT 'New Enquiry' CHECK (
    lead_status IN (
      'New Enquiry',
      'Information Requested',
      'Website Interested',
      'Qualified',
      'Pricing Requested',
      'Documents Pending',
      'Documents Received — Pending Review',
      'Documents Received',
      'Support Requested',
      'Human Handover',
      'Converted',
      'Closed'
    )
  ),
  flow_stage TEXT NOT NULL DEFAULT 'idle' CHECK (
    flow_stage IN (
      'idle',
      'menu',
      'awaiting_store_name',
      'awaiting_store_location',
      'awaiting_documents',
      'awaiting_support_message',
      'human_handover'
    )
  ),
  pending_action TEXT CHECK (pending_action IN ('create_website', 'pricing_quote') OR pending_action IS NULL),
  automation_paused BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_support_agent UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  last_inbound_message_id TEXT,
  last_inbound_at TIMESTAMPTZ,
  last_processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, contact_id)
);

CREATE INDEX IF NOT EXISTS idx_medical_store_leads_account_status
  ON public.medical_store_leads(account_id, lead_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_medical_store_leads_conversation
  ON public.medical_store_leads(account_id, conversation_id);

-- 4) Private uploaded documents metadata & human review gate
CREATE TABLE IF NOT EXISTS public.medical_store_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.medical_store_leads(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  whatsapp_message_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'medical-store-docs',
  storage_path TEXT NOT NULL,
  sha256_hash TEXT NOT NULL,
  scan_status TEXT NOT NULL DEFAULT 'clean' CHECK (scan_status IN ('clean', 'rejected')),
  review_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    review_status IN ('pending_review', 'verified', 'rejected')
  ),
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, whatsapp_message_id)
);

CREATE INDEX IF NOT EXISTS idx_medical_store_documents_lead
  ON public.medical_store_documents(account_id, lead_id, created_at DESC);

-- 5) Technical support tickets (Flow C2)
CREATE TABLE IF NOT EXISTS public.medical_store_support_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.medical_store_leads(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  source_message_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT,
  attachment_url TEXT,
  attachment_mime_type TEXT,
  voice_transcription TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  assigned_agent_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, source_message_id)
);

CREATE INDEX IF NOT EXISTS idx_medical_store_tickets_account
  ON public.medical_store_support_tickets(account_id, status, created_at DESC);

-- 6) Idempotent owner notification records
CREATE TABLE IF NOT EXISTS public.medical_store_owner_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.medical_store_leads(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  message_body TEXT NOT NULL,
  inbox_notification_sent BOOLEAN NOT NULL DEFAULT FALSE,
  email_notification_sent BOOLEAN NOT NULL DEFAULT FALSE,
  email_status TEXT NOT NULL DEFAULT 'not_configured',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, idempotency_key)
);

-- 7) Verified regulatory/FSDA knowledge base per account (never fabricate orders)
CREATE TABLE IF NOT EXISTS public.medical_store_kb_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  entry_key TEXT NOT NULL,
  title TEXT NOT NULL,
  content_hi TEXT NOT NULL,
  source_url TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, entry_key)
);

-- 8) PII-safe diagnostic & performance logs
CREATE TABLE IF NOT EXISTS public.medical_store_error_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'error')),
  message TEXT NOT NULL,
  routing_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medical_store_logs_account
  ON public.medical_store_error_logs(account_id, created_at DESC);

-- Enable RLS on all Medical Store tables
ALTER TABLE public.medical_store_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_store_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_store_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_store_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_store_owner_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_store_kb_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_store_error_logs ENABLE ROW LEVEL SECURITY;

-- Strict tenant isolation RLS policies (idempotent)
DROP POLICY IF EXISTS ms_workspaces_select ON public.medical_store_workspaces;
CREATE POLICY ms_workspaces_select ON public.medical_store_workspaces FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS ms_workspaces_modify ON public.medical_store_workspaces;
CREATE POLICY ms_workspaces_modify ON public.medical_store_workspaces FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS ms_leads_select ON public.medical_store_leads;
CREATE POLICY ms_leads_select ON public.medical_store_leads FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS ms_leads_modify ON public.medical_store_leads;
CREATE POLICY ms_leads_modify ON public.medical_store_leads FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS ms_docs_select ON public.medical_store_documents;
CREATE POLICY ms_docs_select ON public.medical_store_documents FOR SELECT USING (is_account_member(account_id, 'agent'));
DROP POLICY IF EXISTS ms_docs_modify ON public.medical_store_documents;
CREATE POLICY ms_docs_modify ON public.medical_store_documents FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS ms_tickets_select ON public.medical_store_support_tickets;
CREATE POLICY ms_tickets_select ON public.medical_store_support_tickets FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS ms_tickets_modify ON public.medical_store_support_tickets;
CREATE POLICY ms_tickets_modify ON public.medical_store_support_tickets FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS ms_notif_select ON public.medical_store_owner_notifications;
CREATE POLICY ms_notif_select ON public.medical_store_owner_notifications FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS ms_notif_modify ON public.medical_store_owner_notifications;
CREATE POLICY ms_notif_modify ON public.medical_store_owner_notifications FOR ALL USING (is_account_member(account_id, 'agent')) WITH CHECK (is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS ms_kb_select ON public.medical_store_kb_entries;
CREATE POLICY ms_kb_select ON public.medical_store_kb_entries FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS ms_kb_modify ON public.medical_store_kb_entries;
CREATE POLICY ms_kb_modify ON public.medical_store_kb_entries FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));

DROP POLICY IF EXISTS ms_logs_select ON public.medical_store_error_logs;
CREATE POLICY ms_logs_select ON public.medical_store_error_logs FOR SELECT USING (is_account_member(account_id, 'viewer'));
DROP POLICY IF EXISTS ms_logs_modify ON public.medical_store_error_logs;
CREATE POLICY ms_logs_modify ON public.medical_store_error_logs FOR ALL USING (is_account_member(account_id, 'admin')) WITH CHECK (is_account_member(account_id, 'admin'));
