-- Meta credentials and event writes are server-only. The service must
-- resolve the signed-in workspace before reading or modifying these tables.
REVOKE ALL ON TABLE meta_social_connections, meta_comment_rules, meta_social_events,
  meta_lead_mappings, meta_lead_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE meta_social_connections, meta_comment_rules,
  meta_social_events, meta_lead_mappings, meta_lead_events TO service_role;

-- A single active workspace owns delivery for each Meta asset.
CREATE UNIQUE INDEX IF NOT EXISTS meta_one_connected_page
  ON meta_social_connections (page_id) WHERE status = 'connected';
CREATE UNIQUE INDEX IF NOT EXISTS meta_one_connected_instagram
  ON meta_social_connections (ig_account_id)
  WHERE status = 'connected' AND ig_account_id IS NOT NULL;

ALTER TABLE meta_social_connections ADD COLUMN IF NOT EXISTS ad_account_currency text;
ALTER TABLE meta_comment_rules ADD COLUMN IF NOT EXISTS connection_id uuid
  REFERENCES meta_social_connections(id) ON DELETE CASCADE;

ALTER TABLE meta_lead_mappings
  ADD COLUMN IF NOT EXISTS whatsapp_sender_id text,
  ADD COLUMN IF NOT EXISTS whatsapp_consent_key text;
ALTER TABLE meta_lead_events
  ADD COLUMN IF NOT EXISTS whatsapp_status text NOT NULL DEFAULT 'not_requested',
  ADD COLUMN IF NOT EXISTS whatsapp_message_id text,
  ADD COLUMN IF NOT EXISTS whatsapp_error text;
ALTER TABLE meta_lead_events DROP CONSTRAINT IF EXISTS meta_lead_events_status_check;
ALTER TABLE meta_lead_events ADD CONSTRAINT meta_lead_events_status_check
  CHECK (status IN ('pending', 'processing', 'captured', 'failed'));
ALTER TABLE meta_lead_events ADD COLUMN IF NOT EXISTS processing_started_at timestamptz;

-- Track media containers independently of the browser and record remote
-- writes before issuing them, so retries never duplicate an ad or post.
CREATE TABLE IF NOT EXISTS meta_write_requests (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  action text NOT NULL,
  target_id text NOT NULL,
  result_id text,
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'ready', 'complete', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, request_id)
);
ALTER TABLE meta_write_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE meta_write_requests FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE meta_write_requests TO service_role;

ALTER TABLE meta_lead_mappings ADD COLUMN IF NOT EXISTS tag_id uuid REFERENCES tags(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS meta_lead_pending_processing
  ON meta_lead_events (created_at) WHERE status IN ('pending', 'processing');

CREATE OR REPLACE FUNCTION public.record_meta_social_rule_hit(
  event_id uuid, workspace_id uuid, matched_rule uuid, actions text
) RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE meta_social_events SET rule_id = matched_rule, action_taken = actions, status = 'processed'
    WHERE id = event_id AND account_id = workspace_id AND status = 'sending';
  IF FOUND THEN
    UPDATE meta_comment_rules SET hit_count = hit_count + 1
      WHERE id = matched_rule AND account_id = workspace_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.record_meta_social_rule_hit(uuid,uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_meta_social_rule_hit(uuid,uuid,uuid,text) TO service_role;

ALTER TABLE meta_social_events ADD COLUMN IF NOT EXISTS connection_id uuid
  REFERENCES meta_social_connections(id) ON DELETE SET NULL;
ALTER TABLE meta_social_events DROP CONSTRAINT IF EXISTS meta_social_events_status_check;
ALTER TABLE meta_social_events ADD CONSTRAINT meta_social_events_status_check
  CHECK (status IN ('pending', 'processed', 'ignored', 'failed', 'sending'));
CREATE INDEX IF NOT EXISTS meta_social_pending_delivery ON meta_social_events (created_at)
  WHERE status = 'pending';
