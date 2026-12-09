-- ============================================================
-- Gokuldas Sainik School (GSS) AISSEE 2027-28 Idempotent Provisioner
-- STRICTLY TARGETS ONLY:
--   Email: gsskhargone@gmail.com
--   Authorized WhatsApp: +919993197533
--   Organization: Gokuldas Public School
-- Run in Supabase -> SQL Editor AFTER migration:
--   supabase/migrations/202612090002_gss_aissee_2027_platform.sql
--
-- NOTE: If gsskhargone@gmail.com or its whatsapp_config row cannot
-- be verified in this database, this script ABORTS without writing
-- anything to any other tenant.
-- ============================================================

DO $$
DECLARE
  v_user_id UUID;
  v_account_id UUID;
  v_waba_id TEXT;
  v_phone_number_id TEXT;
  v_pipeline_id UUID;
  v_flow_id UUID;
  v_template_id UUID;
  v_stage_names TEXT[] := ARRAY[
    'Database imported', 'Template queued', 'Template sent', 'Response received',
    'Application submitted', 'Exam participation confirmed', 'Exam updates requested',
    'School information requested', 'Considering GSS', 'Objection identified',
    'Qualified admission lead', 'Senior counselling requested', 'Counselling completed',
    'Campus visit requested', 'Campus visit completed', 'Admission in progress',
    'Admission confirmed', 'Missed application deadline', 'Not interested', 'Closed / Ineligible'
  ];
  v_stage_name TEXT;
  v_pos INT := 0;
  v_followup_names TEXT[] := ARRAY[
    'GSS | Follow-up 1 — Examination Reminders',
    'GSS | Follow-up 2 — School Information',
    'GSS | Follow-up 3 — Application Reopening',
    'GSS | Follow-up 4 — Senior Callback Reminder',
    'GSS | Follow-up 5 — Campus Visit Reminder'
  ];
  v_fname TEXT;
BEGIN
  -- 1) Resolve exact authorized user & account ONLY
  SELECT u.id, COALESCE(p.account_id, a.id)
    INTO v_user_id, v_account_id
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.user_id = u.id
  LEFT JOIN public.accounts a ON a.owner_user_id = u.id
  WHERE LOWER(u.email) = 'gsskhargone@gmail.com'
  LIMIT 1;

  IF v_user_id IS NULL OR v_account_id IS NULL THEN
    RAISE EXCEPTION 'ABORT: Account/user not found for gsskhargone@gmail.com';
  END IF;

  -- 2) Resolve WhatsApp configuration (must exist; phone_number_id must NOT equal phone number)
  SELECT wc.waba_id, wc.phone_number_id
    INTO v_waba_id, v_phone_number_id
  FROM public.whatsapp_config wc
  WHERE wc.account_id = v_account_id
  LIMIT 1;

  IF v_phone_number_id IS NULL OR v_waba_id IS NULL THEN
    RAISE EXCEPTION 'ABORT: whatsapp_config not connected for gsskhargone@gmail.com (account %)', v_account_id;
  END IF;

  IF regexp_replace(v_phone_number_id, '\D', '', 'g') = '919993197533' THEN
    RAISE EXCEPTION 'ABORT: phone_number_id (%) cannot be assumed equal to mobile number', v_phone_number_id;
  END IF;

  -- 3) Provision isolated gss_workspaces (draft mode first, safe & non-live)
  INSERT INTO public.gss_workspaces (
    account_id, resolved_user_id, owner_email, authorized_whatsapp_number,
    resolved_waba_id, resolved_phone_number_id, organization_name,
    campaign_brand, campaign_name, academic_session, timezone, bot_name,
    enabled, mode
  ) VALUES (
    v_account_id, v_user_id, 'gsskhargone@gmail.com', '+919993197533',
    v_waba_id, v_phone_number_id, 'Gokuldas Public School',
    'Gokuldas Sainik School, Khargone', 'AISSEE 2027 Class 9 Admissions',
    '2027-28', 'Asia/Kolkata', 'GSS Admission Assistant',
    FALSE, 'draft'
  )
  ON CONFLICT (account_id) DO UPDATE SET
    resolved_user_id = EXCLUDED.resolved_user_id,
    resolved_waba_id = EXCLUDED.resolved_waba_id,
    resolved_phone_number_id = EXCLUDED.resolved_phone_number_id,
    updated_at = NOW();

  -- 4) NTA Exam Schedule config (idempotent)
  INSERT INTO public.gss_exam_config (account_id)
  VALUES (v_account_id)
  ON CONFLICT (account_id) DO NOTHING;

  -- 5) CRM Pipeline + 20 Stages
  SELECT id INTO v_pipeline_id
  FROM public.pipelines
  WHERE account_id = v_account_id
    AND name = 'Gokuldas Sainik School — Class 9 Admissions 2027–28'
  LIMIT 1;

  IF v_pipeline_id IS NULL THEN
    INSERT INTO public.pipelines (account_id, user_id, name)
    VALUES (v_account_id, v_user_id, 'Gokuldas Sainik School — Class 9 Admissions 2027–28')
    RETURNING id INTO v_pipeline_id;
  END IF;

  FOREACH v_stage_name IN ARRAY v_stage_names LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.pipeline_stages
      WHERE pipeline_id = v_pipeline_id AND name = v_stage_name
    ) THEN
      INSERT INTO public.pipeline_stages (pipeline_id, name, position, color)
      VALUES (v_pipeline_id, v_stage_name, v_pos, '#3b82f6');
    END IF;
    v_pos := v_pos + 1;
  END LOOP;

  -- 6) Draft Follow-up Automations (is_active = FALSE)
  FOREACH v_fname IN ARRAY v_followup_names LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.automations
      WHERE account_id = v_account_id AND name = v_fname
    ) THEN
      INSERT INTO public.automations (account_id, user_id, name, trigger_type, trigger_config, is_active)
      VALUES (v_account_id, v_user_id, v_fname, 'manual', '{"draft_campaign_automation":true}'::jsonb, FALSE);
    END IF;
  END LOOP;

  -- 7) Draft Initial Marketing Template (status = Draft; submit via UI/API /api/gss/provision with submitTemplateToMeta=true)
  SELECT id INTO v_template_id
  FROM public.message_templates
  WHERE account_id = v_account_id AND name = 'gss_aissee_2027_application_status_v1'
  LIMIT 1;

  IF v_template_id IS NULL THEN
    INSERT INTO public.message_templates (
      account_id, user_id, name, category, language, header_type, header_content,
      body_text, footer_text, buttons, status
    ) VALUES (
      v_account_id, v_user_id, 'gss_aissee_2027_application_status_v1', 'Marketing', 'hi',
      'text', '🎓 Sainik School Entrance Exam 2027',
      E'नमस्कार अभिभावक जी! 🙏\nगोकुलदास सैनिक स्कूल, खरगोन की ओर से शुभकामनाएँ।\nक्या आपके बच्चे ने इस वर्ष कक्षा 9वीं में प्रवेश के लिए सैनिक स्कूल की प्रवेश परीक्षा (AISSEE 2027) का फॉर्म भर दिया है?\n\nDear Parent,\nHas your child applied for the Sainik School Entrance Examination 2027 for admission to Class 9?\n\nकृपया नीचे दिए गए विकल्पों में से एक चुनें।\nPlease select an option below.',
      'संदेश बंद करने के लिए STOP लिखें। Reply STOP to opt out.',
      '[{"type":"QUICK_REPLY","text":"हाँ, भरा है","payload":"gss27_applied_hi"},{"type":"QUICK_REPLY","text":"नहीं, नहीं भरा है","payload":"gss27_not_applied_hi"},{"type":"QUICK_REPLY","text":"Yes, Applied","payload":"gss27_applied_en"},{"type":"QUICK_REPLY","text":"No, Not Applied","payload":"gss27_not_applied_en"}]'::jsonb,
      'Draft'
    )
    RETURNING id INTO v_template_id;
  END IF;

  -- 8) Draft Broadcast Campaign
  INSERT INTO public.gss_campaigns (account_id, name, template_name, status)
  VALUES (v_account_id, 'GSS | AISSEE 2027 | Application Status Survey', 'gss_aissee_2027_application_status_v1', 'draft')
  ON CONFLICT (account_id, name) DO NOTHING;

  UPDATE public.gss_workspaces
  SET pipeline_id = v_pipeline_id,
      template_id = v_template_id,
      updated_at = NOW()
  WHERE account_id = v_account_id;

  RAISE NOTICE 'GSS AISSEE 2027-28 draft workspace provisioned safely for account_id=% (WABA=%, PhoneID=%)',
    v_account_id, v_waba_id, v_phone_number_id;
END $$;
