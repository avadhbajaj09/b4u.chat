-- ============================================================
-- Guruji Travel — Airport Codes + Follow-up Sheet + XLSX Sync
-- Builds cleanly on 202612100001_guruji_travel_sales_automation.sql
-- Multi-tenant isolated (scoped strictly by account_id via is_account_member).
-- ============================================================

-- 1) Add IATA airport codes & traveller count to travel_leads
ALTER TABLE public.travel_leads
  ADD COLUMN IF NOT EXISTS origin_airport_code TEXT,
  ADD COLUMN IF NOT EXISTS destination_airport_code TEXT,
  ADD COLUMN IF NOT EXISTS travellers TEXT;

-- 2) Dedicated Follow-up Sheet table per tenant
CREATE TABLE IF NOT EXISTS public.travel_followups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.travel_leads(id) ON DELETE CASCADE,
  lead_code TEXT,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  customer_name TEXT,
  customer_phone TEXT,
  language TEXT NOT NULL DEFAULT 'hinglish',
  route_label TEXT,
  followup_message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'completed', 'cancelled', 'failed')),
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '3 hours'),
  owner_notified BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_message_id TEXT,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_followups_account_status
  ON public.travel_followups(account_id, status, scheduled_for ASC);

CREATE INDEX IF NOT EXISTS idx_travel_followups_lead
  ON public.travel_followups(account_id, lead_id, created_at DESC);

ALTER TABLE public.travel_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS travel_followups_select ON public.travel_followups;
CREATE POLICY travel_followups_select
  ON public.travel_followups
  FOR SELECT
  USING (is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS travel_followups_modify ON public.travel_followups;
CREATE POLICY travel_followups_modify
  ON public.travel_followups
  FOR ALL
  USING (is_account_member(account_id, 'agent'))
  WITH CHECK (is_account_member(account_id, 'agent'));
