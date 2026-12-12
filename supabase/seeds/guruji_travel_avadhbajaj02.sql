-- ============================================================
-- Guruji Travel Isolated Workspace + WhatsApp Flow Seed
-- Target ONLY: avadhbajaj02@gmail.com (+91 7282 316090)
-- Does NOT affect any other user or tenant account.
-- Run this in Supabase -> SQL Editor AFTER running migration
-- supabase/migrations/202612090001_guruji_travel_platform.sql.
-- ============================================================

DO $$
DECLARE
  v_user_id UUID;
  v_account_id UUID;
  v_flow_id UUID;
BEGIN
  -- 1) Resolve exact account & user for avadhbajaj02@gmail.com ONLY
  SELECT u.id, COALESCE(p.account_id, a.id)
    INTO v_user_id, v_account_id
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.user_id = u.id
  LEFT JOIN public.accounts a ON a.owner_user_id = u.id
  WHERE LOWER(u.email) = 'avadhbajaj02@gmail.com'
  LIMIT 1;

  IF v_user_id IS NULL OR v_account_id IS NULL THEN
    RAISE EXCEPTION 'Account or user not found for avadhbajaj02@gmail.com';
  END IF;

  -- 2) Provision isolated Guruji Travel workspace (Demo mode ON, Live booking OFF)
  INSERT INTO public.travel_workspaces (
    account_id,
    brand_name,
    website_url,
    owner_email,
    whatsapp_number,
    default_currency,
    default_timezone,
    enabled,
    demo_mode,
    voice_replies_enabled,
    phase2_quoting_enabled,
    supported_languages,
    service_modules,
    retention_days,
    casl_consent_required
  ) VALUES (
    v_account_id,
    'Guruji Travel',
    'https://www.gurujitravel.ca/',
    'avadhbajaj02@gmail.com',
    '+917282316090',
    'CAD',
    'America/Toronto',
    TRUE,
    FALSE,
    FALSE,
    FALSE,
    ARRAY['en', 'hi', 'pa', 'hinglish', 'roman_pa'],
    jsonb_build_object(
      'one_way_flight', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'round_trip_flight', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'multi_city_flight', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'hotel_reservation', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'holiday_package', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'all_inclusive_resort', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'canada_visitor_visa', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'india_evisa', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'oci_application', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'canada_super_visa', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'us_visa', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'super_visa_insurance', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'travel_medical_insurance', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'trip_cancellation_insurance', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'visitor_visa_insurance', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'corporate_booking', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'destination_wedding', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'group_booking', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'car_rental', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'travel_deals', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'manage_booking', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'flight_change', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'booking_cancellation', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'refund_tracking', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'extra_baggage', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'seat_selection', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'online_checkin', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false),
      'application_status', jsonb_build_object('enabled', true, 'demoEnabled', true, 'liveBookingEnabled', false)
    ),
    365,
    TRUE
  )
  ON CONFLICT (account_id) DO UPDATE SET
    enabled = TRUE,
    demo_mode = FALSE,
    voice_replies_enabled = FALSE,
    phase2_quoting_enabled = FALSE,
    owner_email = 'avadhbajaj02@gmail.com',
    whatsapp_number = '+917282316090',
    updated_at = NOW();

  -- 3) Remove any previous copy of this specific seeded flow ONLY for this account
  DELETE FROM public.flows
  WHERE account_id = v_account_id
    AND name = 'Guruji Travel Autonomous Assistant';

  -- 4) Create & publish ACTIVE WhatsApp Flow inside avadhbajaj02@gmail.com account
  INSERT INTO public.flows (
    user_id,
    account_id,
    name,
    description,
    status,
    trigger_type,
    trigger_config,
    entry_node_id
  ) VALUES (
    v_user_id,
    v_account_id,
    'Guruji Travel Autonomous Assistant',
    'Multilingual WhatsApp travel assistant for Guruji Travel (Canada) covering Flights, Hotels/Packages, Visas/OCI, Insurance, Groups/Cars, and Booking Support.',
    'active',
    'keyword',
    jsonb_build_object(
      'keywords', jsonb_build_array('hi', 'hello', 'menu', 'travel', 'flight', 'visa', 'insurance', 'hotel', 'sat sri akal', 'namaste'),
      'match_type', 'contains',
      'also_trigger_on_first_inbound', true
    ),
    'start'
  )
  RETURNING id INTO v_flow_id;

  -- 5) Insert valid Flow Nodes (respecting Meta 3-button and 10-row list limits)
  INSERT INTO public.flow_nodes (flow_id, node_key, node_type, config, position_x, position_y) VALUES
  (
    v_flow_id,
    'start',
    'start',
    jsonb_build_object('next_node_key', 'main_menu'),
    100, 100
  ),
  (
    v_flow_id,
    'main_menu',
    'send_list',
    jsonb_build_object(
      'header_text', 'Guruji Travel (Canada)',
      'text', 'Welcome to Guruji Travel (gurujitravel.ca)! You can type or send a voice note in English, हिन्दी, ਪੰਜਾਬੀ, Hinglish, or Roman Punjabi — or pick a service below:',
      'footer_text', 'Prices in CAD • 14h/7 Demo Ready',
      'button_label', 'Browse Services',
      'sections', jsonb_build_array(
        jsonb_build_object(
          'title', 'Travel & Booking',
          'rows', jsonb_build_array(
            jsonb_build_object('reply_id', 'cat_flights', 'title', 'Flights', 'description', 'One-way, Round-trip & Multi-city', 'next_node_key', 'flights_menu'),
            jsonb_build_object('reply_id', 'cat_stays', 'title', 'Hotels & Packages', 'description', 'Hotels, Holidays & All-Inclusive Resorts', 'next_node_key', 'stays_menu'),
            jsonb_build_object('reply_id', 'cat_visas', 'title', 'Visa & OCI Guidance', 'description', 'Canada Visitor, Super Visa, India e-Visa, OCI, US', 'next_node_key', 'visas_menu'),
            jsonb_build_object('reply_id', 'cat_insurance', 'title', 'Travel Insurance', 'description', 'Super Visa, Medical, Cancellation & Visitor', 'next_node_key', 'insurance_menu'),
            jsonb_build_object('reply_id', 'cat_groups', 'title', 'Groups, Weddings & Cars', 'description', 'Corporate, Weddings, Group Fares, Cars & Deals', 'next_node_key', 'groups_cars_menu'),
            jsonb_build_object('reply_id', 'cat_manage', 'title', 'Manage Booking', 'description', 'Changes, Cancel, Refunds, Seats, Bags & Status', 'next_node_key', 'manage_menu')
          )
        )
      )
    ),
    100, 260
  ),
  (
    v_flow_id,
    'flights_menu',
    'send_buttons',
    jsonb_build_object(
      'text', 'Select your Flight trip type:',
      'footer_text', 'Type menu anytime to go back',
      'buttons', jsonb_build_array(
        jsonb_build_object('reply_id', 'fl_one_way', 'title', 'One-Way Flight', 'next_node_key', 'ask_origin'),
        jsonb_build_object('reply_id', 'fl_round_trip', 'title', 'Round-Trip', 'next_node_key', 'ask_origin'),
        jsonb_build_object('reply_id', 'fl_multi_city', 'title', 'Multi-City', 'next_node_key', 'ask_multi_city')
      )
    ),
    350, 100
  ),
  (
    v_flow_id,
    'stays_menu',
    'send_buttons',
    jsonb_build_object(
      'text', 'Choose Hotels, Holiday Packages, or All-Inclusive Resorts:',
      'buttons', jsonb_build_array(
        jsonb_build_object('reply_id', 'stay_hotel', 'title', 'Hotel Booking', 'next_node_key', 'ask_destination'),
        jsonb_build_object('reply_id', 'stay_package', 'title', 'Holiday Package', 'next_node_key', 'ask_origin'),
        jsonb_build_object('reply_id', 'stay_resort', 'title', 'All-Inclusive', 'next_node_key', 'ask_origin')
      )
    ),
    350, 260
  ),
  (
    v_flow_id,
    'visas_menu',
    'send_list',
    jsonb_build_object(
      'text', 'Select the Visa / OCI guidance you need (general checklist assistance only):',
      'button_label', 'Choose Visa',
      'sections', jsonb_build_array(
        jsonb_build_object(
          'title', 'Visa & OCI Services',
          'rows', jsonb_build_array(
            jsonb_build_object('reply_id', 'visa_ca_visitor', 'title', 'Canada Visitor Visa', 'next_node_key', 'ask_citizenship'),
            jsonb_build_object('reply_id', 'visa_ca_super', 'title', 'Canada Super Visa', 'next_node_key', 'ask_citizenship'),
            jsonb_build_object('reply_id', 'visa_in_evisa', 'title', 'India e-Visa', 'next_node_key', 'ask_citizenship'),
            jsonb_build_object('reply_id', 'visa_oci', 'title', 'OCI Application', 'next_node_key', 'ask_citizenship'),
            jsonb_build_object('reply_id', 'visa_us', 'title', 'US Visa (B1/B2)', 'next_node_key', 'ask_citizenship')
          )
        )
      )
    ),
    350, 420
  ),
  (
    v_flow_id,
    'insurance_menu',
    'send_list',
    jsonb_build_object(
      'text', 'Choose a Canadian Travel Insurance plan:',
      'button_label', 'Choose Plan',
      'sections', jsonb_build_array(
        jsonb_build_object(
          'title', 'Insurance Coverage',
          'rows', jsonb_build_array(
            jsonb_build_object('reply_id', 'ins_super_visa', 'title', 'Super Visa Insurance', 'description', '$100,000+ CAD / 365 days', 'next_node_key', 'ask_dob'),
            jsonb_build_object('reply_id', 'ins_medical', 'title', 'Travel Medical', 'description', 'Emergency trip medical coverage', 'next_node_key', 'ask_dob'),
            jsonb_build_object('reply_id', 'ins_cancel', 'title', 'Trip Cancellation', 'description', 'Flight & package cancellation cover', 'next_node_key', 'ask_dob'),
            jsonb_build_object('reply_id', 'ins_visitor', 'title', 'Visitor Insurance', 'description', 'Visitors to Canada coverage', 'next_node_key', 'ask_dob')
          )
        )
      )
    ),
    350, 580
  ),
  (
    v_flow_id,
    'groups_cars_menu',
    'send_list',
    jsonb_build_object(
      'text', 'Select Corporate, Group, Wedding, Car Rental, or Deals:',
      'button_label', 'Pick Service',
      'sections', jsonb_build_array(
        jsonb_build_object(
          'title', 'Specialty & Ground',
          'rows', jsonb_build_array(
            jsonb_build_object('reply_id', 'grp_corporate', 'title', 'Corporate Booking', 'next_node_key', 'ask_origin'),
            jsonb_build_object('reply_id', 'grp_wedding', 'title', 'Destination Wedding', 'next_node_key', 'ask_destination'),
            jsonb_build_object('reply_id', 'grp_group', 'title', 'Group Bookings', 'next_node_key', 'ask_origin'),
            jsonb_build_object('reply_id', 'grp_car', 'title', 'Car Rental', 'next_node_key', 'ask_destination'),
            jsonb_build_object('reply_id', 'grp_deals', 'title', 'Travel Deals', 'next_node_key', 'ask_origin')
          )
        )
      )
    ),
    350, 740
  ),
  (
    v_flow_id,
    'manage_menu',
    'send_list',
    jsonb_build_object(
      'text', 'Manage an existing booking or check application status:',
      'button_label', 'Booking Actions',
      'sections', jsonb_build_array(
        jsonb_build_object(
          'title', 'Post-Booking Support',
          'rows', jsonb_build_array(
            jsonb_build_object('reply_id', 'mg_view', 'title', 'View Itinerary', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_change', 'title', 'Flight Change', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_cancel', 'title', 'Cancel Booking', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_refund', 'title', 'Refund Tracking', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_baggage', 'title', 'Extra Baggage', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_seat', 'title', 'Seat Selection', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_checkin', 'title', 'Online Check-in', 'next_node_key', 'ask_booking_ref'),
            jsonb_build_object('reply_id', 'mg_app_status', 'title', 'Application Status', 'next_node_key', 'ask_booking_ref')
          )
        )
      )
    ),
    350, 900
  ),
  (
    v_flow_id,
    'ask_origin',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Which city or airport are you departing from? (e.g. Toronto YYZ or Vancouver YVR)',
      'var_key', 'origin',
      'validation', 'any',
      'next_node_key', 'ask_destination'
    ),
    650, 100
  ),
  (
    v_flow_id,
    'ask_destination',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Where would you like to travel to? (e.g. Delhi DEL, Amritsar ATQ, or Cancun)',
      'var_key', 'destination',
      'validation', 'any',
      'next_node_key', 'ask_dates'
    ),
    900, 100
  ),
  (
    v_flow_id,
    'ask_multi_city',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Share your multi-city legs & dates (e.g. YYZ to LHR on 2027-03-10, LHR to DEL on 2027-03-14):',
      'var_key', 'dates',
      'validation', 'any',
      'next_node_key', 'ask_passengers'
    ),
    650, 260
  ),
  (
    v_flow_id,
    'ask_dates',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Please enter your travel date(s) in YYYY-MM-DD format or natural language (e.g. 2027-03-15 to 2027-04-05):',
      'var_key', 'dates',
      'validation', 'any',
      'next_node_key', 'ask_passengers'
    ),
    1150, 100
  ),
  (
    v_flow_id,
    'ask_passengers',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'How many travellers / guests? (e.g. 2 adults)',
      'var_key', 'passengers',
      'validation', 'any',
      'next_node_key', 'summary_handoff'
    ),
    1400, 100
  ),
  (
    v_flow_id,
    'ask_citizenship',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Which passport / citizenship does the applicant hold (Canada / India / Other), and what is the planned travel date?',
      'var_key', 'visa_details',
      'validation', 'any',
      'next_node_key', 'visa_summary'
    ),
    650, 420
  ),
  (
    v_flow_id,
    'visa_summary',
    'send_message',
    jsonb_build_object(
      'text', 'Thank you! Details noted: {{vars.visa_details}}. Note: Guruji Travel gives general document checklist guidance only (not legal immigration advice). A specialist/assistant will share your checklist right away.',
      'next_node_key', 'done'
    ),
    900, 420
  ),
  (
    v_flow_id,
    'ask_dob',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Please share Traveller Date of Birth (YYYY-MM-DD) and desired coverage start & end dates:',
      'var_key', 'insurance_details',
      'validation', 'any',
      'next_node_key', 'insurance_summary'
    ),
    650, 580
  ),
  (
    v_flow_id,
    'insurance_summary',
    'send_message',
    jsonb_build_object(
      'text', 'Got it! Insurance request: {{vars.insurance_details}}. Preparing your CAD insurance quote with zero-deductible options.',
      'next_node_key', 'done'
    ),
    900, 580
  ),
  (
    v_flow_id,
    'ask_booking_ref',
    'collect_input',
    jsonb_build_object(
      'prompt_text', 'Please enter your Booking Reference (e.g. GJT-1001) and primary passenger Last Name for identity verification:',
      'var_key', 'booking_verification',
      'validation', 'any',
      'next_node_key', 'booking_summary'
    ),
    650, 900
  ),
  (
    v_flow_id,
    'booking_summary',
    'send_message',
    jsonb_build_object(
      'text', 'Verification received ({{vars.booking_verification}}). Checking your booking details now.',
      'next_node_key', 'done'
    ),
    900, 900
  ),
  (
    v_flow_id,
    'summary_handoff',
    'send_message',
    jsonb_build_object(
      'text', 'Thank you! 🙏 We have received your query (From {{vars.origin}} to {{vars.destination}}, Dates: {{vars.dates}}, Travellers: {{vars.passengers}}). Our team will connect with you shortly with the best available price!',
      'next_node_key', 'done'
    ),
    1650, 100
  ),
  (
    v_flow_id,
    'done',
    'end',
    '{}'::jsonb,
    1900, 300
  );

  -- 6) Provision Owner Notification + Sarvam AI + Follow-up defaults for avadhbajaj02@gmail.com
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'travel_settings'
  ) THEN
    INSERT INTO public.travel_settings (
      account_id,
      owner_name,
      owner_whatsapp_number,
      followup_enabled,
      stt_provider,
      stt_model,
      stt_fallback_provider,
      ai_model
    ) VALUES (
      v_account_id,
      'Guruji Travel Owner',
      '919406633778',
      TRUE,
      'sarvam',
      'saaras:v4',
      'openai',
      'sarvam-105b'
    )
    ON CONFLICT (account_id) DO UPDATE SET
      owner_whatsapp_number = CASE
        WHEN COALESCE(public.travel_settings.owner_whatsapp_number, '') = '' THEN '919406633778'
        ELSE public.travel_settings.owner_whatsapp_number
      END,
      followup_enabled = TRUE,
      stt_provider = 'sarvam',
      stt_model = 'saaras:v4',
      ai_model = 'sarvam-105b',
      updated_at = NOW();
  END IF;

  RAISE NOTICE 'Guruji Travel workspace, settings & active Flow (%) created strictly for account_id % (avadhbajaj02@gmail.com)', v_flow_id, v_account_id;
END $$;
