-- ============================================================
-- WhatsApp Cloud API Coexistence Support (Additive & Backward-Compatible)
--
-- Keeps all existing Cloud API connections, messages, contacts,
-- templates, and automations untouched.
--
-- Adds:
--   1. Coexistence onboarding & sync tracking columns on whatsapp_config
--   2. messages.source column to distinguish Cloud API, mobile app echoes,
--      and history-synced messages (prevents automation loops and lets UI
--      render the correct badge)
--   3. whatsapp_coexistence_events table for idempotent processing of
--      history chunks, smb_app_state_sync batches, and account_update events
-- ============================================================

-- 1. whatsapp_config Coexistence columns
ALTER TABLE whatsapp_config
  ADD COLUMN IF NOT EXISTS connection_mode TEXT NOT NULL DEFAULT 'standard'
    CHECK (connection_mode IN ('standard', 'coexistence')),
  ADD COLUMN IF NOT EXISTS is_on_biz_app BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS business_portfolio_id TEXT,
  ADD COLUMN IF NOT EXISTS coexistence_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (coexistence_status IN (
      'not_started', 'pending', 'connected', 'syncing', 'error', 'disconnected'
    )),
  ADD COLUMN IF NOT EXISTS history_sync_status TEXT NOT NULL DEFAULT 'not_requested'
    CHECK (history_sync_status IN (
      'not_requested', 'requested', 'in_progress', 'completed', 'declined', 'failed'
    )),
  ADD COLUMN IF NOT EXISTS history_sync_progress INTEGER NOT NULL DEFAULT 0
    CHECK (history_sync_progress >= 0 AND history_sync_progress <= 100),
  ADD COLUMN IF NOT EXISTS contacts_sync_status TEXT NOT NULL DEFAULT 'not_requested'
    CHECK (contacts_sync_status IN (
      'not_requested', 'requested', 'completed', 'failed'
    )),
  ADD COLUMN IF NOT EXISTS smb_sync_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS smb_sync_deadline_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_echo_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS coexistence_error TEXT;

CREATE INDEX IF NOT EXISTS idx_whatsapp_config_coexistence_mode
  ON whatsapp_config (connection_mode)
  WHERE connection_mode = 'coexistence';

COMMENT ON COLUMN whatsapp_config.connection_mode IS
  'Onboarding mode: standard (dedicated Cloud API number) or coexistence (existing WhatsApp Business App linked alongside Cloud API).';
COMMENT ON COLUMN whatsapp_config.is_on_biz_app IS
  'Reported by Meta Embedded Signup session info and Graph API is_on_biz_app field. True numbers skip /register.';
COMMENT ON COLUMN whatsapp_config.smb_sync_deadline_at IS
  'Meta requires one-time POST /{phone_number_id}/smb_app_data calls within 24 hours of Coexistence onboarding.';

-- 2. messages.source column (default cloud_api for all existing rows)
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'cloud_api'
    CHECK (source IN ('cloud_api', 'mobile_app_echo', 'history_sync'));

CREATE INDEX IF NOT EXISTS idx_messages_source
  ON messages (source)
  WHERE source <> 'cloud_api';

COMMENT ON COLUMN messages.source IS
  'Origin of message: cloud_api (live Cloud API/webhook), mobile_app_echo (smb_message_echoes from phone), or history_sync (historical backfill).';

-- 3. Idempotent event log for Coexistence sync & account lifecycle events
CREATE TABLE IF NOT EXISTS whatsapp_coexistence_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('history_chunk', 'smb_app_state_sync', 'account_update', 'smb_sync_request')
  ),
  payload_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'declined', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_wa_coex_events_account_type
  ON whatsapp_coexistence_events (account_id, event_type, created_at DESC);

ALTER TABLE whatsapp_coexistence_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS whatsapp_coex_events_select ON whatsapp_coexistence_events;
CREATE POLICY whatsapp_coex_events_select
  ON whatsapp_coexistence_events
  FOR SELECT
  USING (is_account_member(account_id));

DROP POLICY IF EXISTS whatsapp_coex_events_service_insert ON whatsapp_coexistence_events;
CREATE POLICY whatsapp_coex_events_service_insert
  ON whatsapp_coexistence_events
  FOR INSERT
  WITH CHECK (is_account_member(account_id, 'admin'));
