-- ============================================================
-- Meta Omnichannel Social (FB/IG) & Ads Management Suite
-- Strictly additive & multi-tenant isolated via account_id RLS.
-- Does NOT modify existing WhatsApp, GSS, Guruji Travel, or Medical Store tables.
-- ============================================================

-- 1. Connected Facebook Pages, Instagram Business Accounts & Ad Accounts
CREATE TABLE IF NOT EXISTS meta_social_connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL,
  page_name TEXT,
  ig_account_id TEXT,
  ig_username TEXT,
  page_access_token TEXT NOT NULL,
  user_access_token TEXT,
  ad_account_id TEXT,
  ad_account_name TEXT,
  granted_scopes TEXT[] NOT NULL DEFAULT '{}'::text[],
  webhook_subscribed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'disconnected', 'error')),
  last_error TEXT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, page_id)
);

CREATE INDEX IF NOT EXISTS idx_meta_social_connections_account
  ON meta_social_connections (account_id);
CREATE INDEX IF NOT EXISTS idx_meta_social_connections_page
  ON meta_social_connections (page_id);
CREATE INDEX IF NOT EXISTS idx_meta_social_connections_ig
  ON meta_social_connections (ig_account_id)
  WHERE ig_account_id IS NOT NULL;

ALTER TABLE meta_social_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meta_social_connections_select ON meta_social_connections;
CREATE POLICY meta_social_connections_select
  ON meta_social_connections FOR SELECT
  USING (is_account_member(account_id));

DROP POLICY IF EXISTS meta_social_connections_manage ON meta_social_connections;
CREATE POLICY meta_social_connections_manage
  ON meta_social_connections FOR ALL
  USING (is_account_member(account_id, 'admin'))
  WITH CHECK (is_account_member(account_id, 'admin'));

-- 2. ManyChat-style Comment-to-DM / DM / Story Reply Rules
CREATE TABLE IF NOT EXISTS meta_comment_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'messenger', 'facebook_page')),
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('comment', 'dm', 'story_reply')),
  keywords TEXT[] NOT NULL DEFAULT '{}'::text[],
  match_type TEXT NOT NULL DEFAULT 'contains' CHECK (match_type IN ('contains', 'exact', 'any')),
  public_reply_text TEXT,
  dm_reply_text TEXT NOT NULL,
  whatsapp_cta_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  hit_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meta_comment_rules_account_active
  ON meta_comment_rules (account_id, platform, trigger_type, is_active);

ALTER TABLE meta_comment_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meta_comment_rules_select ON meta_comment_rules;
CREATE POLICY meta_comment_rules_select
  ON meta_comment_rules FOR SELECT
  USING (is_account_member(account_id));

DROP POLICY IF EXISTS meta_comment_rules_manage ON meta_comment_rules;
CREATE POLICY meta_comment_rules_manage
  ON meta_comment_rules FOR ALL
  USING (is_account_member(account_id, 'admin'))
  WITH CHECK (is_account_member(account_id, 'admin'));

-- 3. Idempotent Social Automation Event Log
CREATE TABLE IF NOT EXISTS meta_social_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('instagram', 'messenger', 'facebook_page')),
  event_type TEXT NOT NULL CHECK (event_type IN ('comment', 'dm', 'story_reply')),
  sender_id TEXT,
  sender_name TEXT,
  object_id TEXT,
  content_text TEXT,
  rule_id UUID REFERENCES meta_comment_rules(id) ON DELETE SET NULL,
  action_taken TEXT,
  status TEXT NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'ignored', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_meta_social_events_account_created
  ON meta_social_events (account_id, created_at DESC);

ALTER TABLE meta_social_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meta_social_events_select ON meta_social_events;
CREATE POLICY meta_social_events_select
  ON meta_social_events FOR SELECT
  USING (is_account_member(account_id));

-- 4. Meta Lead Ads -> CRM & WhatsApp Template Follow-up Mappings
CREATE TABLE IF NOT EXISTS meta_lead_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  form_id TEXT NOT NULL,
  form_name TEXT,
  tag_name TEXT,
  whatsapp_template_name TEXT,
  whatsapp_template_language TEXT NOT NULL DEFAULT 'en',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, form_id)
);

ALTER TABLE meta_lead_mappings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meta_lead_mappings_select ON meta_lead_mappings;
CREATE POLICY meta_lead_mappings_select
  ON meta_lead_mappings FOR SELECT
  USING (is_account_member(account_id));

DROP POLICY IF EXISTS meta_lead_mappings_manage ON meta_lead_mappings;
CREATE POLICY meta_lead_mappings_manage
  ON meta_lead_mappings FOR ALL
  USING (is_account_member(account_id, 'admin'))
  WITH CHECK (is_account_member(account_id, 'admin'));

-- 5. Idempotent Captured Lead Ad Submissions
CREATE TABLE IF NOT EXISTS meta_lead_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  leadgen_id TEXT NOT NULL,
  form_id TEXT,
  page_id TEXT,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  full_name TEXT,
  phone TEXT,
  email TEXT,
  whatsapp_sent BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'captured' CHECK (status IN ('captured', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, leadgen_id)
);

CREATE INDEX IF NOT EXISTS idx_meta_lead_events_account_created
  ON meta_lead_events (account_id, created_at DESC);

ALTER TABLE meta_lead_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meta_lead_events_select ON meta_lead_events;
CREATE POLICY meta_lead_events_select
  ON meta_lead_events FOR SELECT
  USING (is_account_member(account_id));
