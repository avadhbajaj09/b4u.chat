import {
  GSS_FLOW_NAME,
  GSS_SKATING_FLOW_NAME,
} from './constants';

export interface VisualFlowNodeSpec {
  node_key: string;
  node_type:
    | 'start'
    | 'condition'
    | 'send_buttons'
    | 'send_list'
    | 'send_message'
    | 'collect_input'
    | 'set_tag'
    | 'handoff'
    | 'end';
  position_x: number;
  position_y: number;
  config: Record<string, unknown>;
}

/**
 * Complete bilingual (Hindi & English) WhatsApp Button & Interactive List
 * Automation Flow for Gokuldas Sainik School, Khargone (MP) — AISSEE 2027
 * Class 9 Admissions.
 *
 * Triggered immediately when a parent taps any of the 4 quick-reply buttons
 * on template `gss_aissee_2027_application_status_v1`:
 *   1. `हाँ, भरा है` (`gss27_applied_hi`)       -> Hindi Step 1A
 *   2. `नहीं, नहीं भरा है` (`gss27_not_applied_hi`) -> Hindi Step 1B
 *   3. `Yes, Applied` (`gss27_applied_en`)     -> English Step 1A
 *   4. `No, Not Applied` (`gss27_not_applied_en`) -> English Step 1B
 *
 * Strictly enforces Global Rules 1–7 (no random/placeholder names, strict
 * language lock, opt-in before registration, no unverified dates/fees, no
 * false callback promises, STOP opt-out + Maya fallback in engine.ts).
 */
export function buildGssVisualFlowDefinition() {
  const nodes: VisualFlowNodeSpec[] = [
    // =========================================================================
    // ENTRY & TEMPLATE BUTTON ROUTING (STEP 0 -> STEP 1A / 1B IN HI OR EN)
    // =========================================================================
    {
      node_key: 'start_00',
      node_type: 'start',
      position_x: 60,
      position_y: 420,
      config: { next_node_key: 'cond_hi_yes_title' },
    },
    {
      node_key: 'cond_hi_yes_title',
      node_type: 'condition',
      position_x: 300,
      position_y: 120,
      config: {
        subject: 'var',
        subject_key: 'trigger_text_lower',
        operator: 'contains',
        value: 'हाँ, भरा है',
        true_next: 'hi_1a_optin',
        false_next: 'cond_hi_yes_id',
      },
    },
    {
      node_key: 'cond_hi_yes_id',
      node_type: 'condition',
      position_x: 300,
      position_y: 260,
      config: {
        subject: 'var',
        subject_key: 'trigger_text_lower',
        operator: 'contains',
        value: 'gss27_applied_hi',
        true_next: 'hi_1a_optin',
        false_next: 'cond_hi_no_title',
      },
    },
    {
      node_key: 'cond_hi_no_title',
      node_type: 'condition',
      position_x: 300,
      position_y: 400,
      config: {
        subject: 'var',
        subject_key: 'trigger_text_lower',
        operator: 'contains',
        value: 'नहीं, नहीं भरा है',
        true_next: 'hi_1b_not_applied',
        false_next: 'cond_hi_no_id',
      },
    },
    {
      node_key: 'cond_hi_no_id',
      node_type: 'condition',
      position_x: 300,
      position_y: 540,
      config: {
        subject: 'var',
        subject_key: 'trigger_text_lower',
        operator: 'contains',
        value: 'gss27_not_applied_hi',
        true_next: 'hi_1b_not_applied',
        false_next: 'cond_en_yes_title',
      },
    },
    {
      node_key: 'cond_en_yes_title',
      node_type: 'condition',
      position_x: 300,
      position_y: 680,
      config: {
        subject: 'var',
        subject_key: 'trigger_text_lower',
        operator: 'contains',
        value: 'yes, applied',
        true_next: 'en_1a_optin',
        false_next: 'cond_en_yes_id',
      },
    },
    {
      node_key: 'cond_en_yes_id',
      node_type: 'condition',
      position_x: 300,
      position_y: 820,
      config: {
        subject: 'var',
        subject_key: 'trigger_text_lower',
        operator: 'contains',
        value: 'gss27_applied_en',
        true_next: 'en_1a_optin',
        false_next: 'en_1b_not_applied',
      },
    },

    // =========================================================================
    // HINDI BRANCH (STRICT HINDI LOCK)
    // =========================================================================

    // STEP 1A (HI): Exam Updates Opt-In
    {
      node_key: 'hi_1a_optin',
      node_type: 'send_buttons',
      position_x: 640,
      position_y: 100,
      config: {
        text: 'बहुत बढ़िया! 🎉 क्या आप चाहेंगे कि हमारी टीम आपको परीक्षा से जुड़े सभी अपडेट्स, *एग्जाम पैटर्न और तैयारी* की जानकारी समय-समय पर व्हाट्सएप पर भेजती रहे?',
        buttons: [
          {
            reply_id: 'hi_optin_yes',
            title: '✅ हाँ, अपडेट भेजें',
            next_node_key: 'hi_2_intro_reg',
          },
          {
            reply_id: 'hi_optin_no',
            title: '❌ नहीं, धन्यवाद',
            next_node_key: 'hi_2_intro_dec',
          },
        ],
      },
    },

    // STEP 1B (HI): Not Applied Follow-Up
    {
      node_key: 'hi_1b_not_applied',
      node_type: 'send_buttons',
      position_x: 640,
      position_y: 400,
      config: {
        text: 'जी धन्यवाद। क्या फॉर्म भरना रह गया या बच्चा इस बार परीक्षा नहीं दे रहा?',
        buttons: [
          {
            reply_id: 'hi_missed_deadline',
            title: '⏳ फॉर्म भरना रह गया',
            next_node_key: 'hi_1b_missed',
          },
          {
            reply_id: 'hi_not_appearing',
            title: '❌ परीक्षा नहीं देगा',
            next_node_key: 'hi_1b_reason',
          },
          {
            reply_id: 'hi_already_sainik',
            title: 'सैनिक स्कूल में है',
            next_node_key: 'hi_close_closed',
          },
        ],
      },
    },
    {
      node_key: 'hi_1b_missed',
      node_type: 'send_buttons',
      position_x: 980,
      position_y: 340,
      config: {
        text: 'कोई बात नहीं जी! NTA की तारीखें बदलती रहती हैं — क्या हमारी टीम आपका नंबर रजिस्टर कर ले ताकि एग्जाम अपडेट्स, पैटर्न व तैयारी की जानकारी समय-समय पर मिलती रहे?',
        buttons: [
          {
            reply_id: 'hi_missed_reg_yes',
            title: 'हाँ, रजिस्टर करें',
            next_node_key: 'hi_close_updates',
          },
          {
            reply_id: 'hi_missed_reg_no',
            title: '❌ नहीं, धन्यवाद',
            next_node_key: 'hi_close_closed',
          },
        ],
      },
    },
    {
      node_key: 'hi_1b_reason',
      node_type: 'send_list',
      position_x: 980,
      position_y: 500,
      config: {
        text: 'जी ठीक है। अगर बताना चाहें, तो मुख्य कारण क्या है? (वैकल्पिक)',
        button_label: 'कारण चुनें',
        sections: [
          {
            title: 'मुख्य कारण (वैकल्पिक)',
            rows: [
              {
                reply_id: 'hi_rsn_school',
                title: 'वर्तमान स्कूल से संतुष्ट',
                next_node_key: 'hi_close_closed',
              },
              {
                reply_id: 'hi_rsn_fees',
                title: 'फीस ज़्यादा लगती है',
                next_node_key: 'hi_close_closed',
              },
              {
                reply_id: 'hi_rsn_hostel',
                title: 'हॉस्टल की चिंता',
                next_node_key: 'hi_close_closed',
              },
              {
                reply_id: 'hi_rsn_interest',
                title: 'बच्चे की रुचि नहीं',
                next_node_key: 'hi_close_closed',
              },
              {
                reply_id: 'hi_rsn_age',
                title: 'उम्र / पात्रता समस्या',
                next_node_key: 'hi_close_closed',
              },
              {
                reply_id: 'hi_rsn_skip',
                title: 'नहीं बताना चाहते',
                next_node_key: 'hi_close_closed',
              },
            ],
          },
        ],
      },
    },

    // STEP 2 (HI): GSS Intro — Registered Header (optin = Yes)
    {
      node_key: 'hi_2_intro_reg',
      node_type: 'send_list',
      position_x: 980,
      position_y: 20,
      config: {
        text: 'बढ़िया! ✅ *हमारी टीम ने आपका नंबर रजिस्टर कर लिया है* — अब आपको परीक्षा से जुड़े सभी अपडेट्स, *एग्जाम पैटर्न और तैयारी* की जानकारी समय-समय पर मिलती रहेगी।\n\nक्या आप इस बार *गोकुलदास सैनिक स्कूल, खरगोन* (भारत सरकार से मान्यता प्राप्त न्यू सैनिक स्कूल) में कक्षा 9वीं के प्रवेश के बारे में जानना चाहेंगे?',
        button_label: 'विकल्प चुनें',
        sections: [
          {
            title: 'गोकुलदास सैनिक स्कूल',
            rows: [
              {
                reply_id: 'hi_gss_interested_r',
                title: 'हाँ, जानना चाहते हैं',
                next_node_key: 'hi_3a_strengths',
              },
              {
                reply_id: 'hi_gss_old_only_r',
                title: 'केवल पुराना सैनिक स्कूल',
                next_node_key: 'hi_2_old_sainik_reg',
              },
              {
                reply_id: 'hi_gss_question_r',
                title: 'हमारा एक सवाल है',
                next_node_key: 'hi_2_faq_list',
              },
              {
                reply_id: 'hi_gss_not_now_r',
                title: 'अभी रुचि नहीं है',
                next_node_key: 'hi_close_updates',
              },
            ],
          },
        ],
      },
    },

    // STEP 2 (HI): GSS Intro — Declined Header (optin = No)
    {
      node_key: 'hi_2_intro_dec',
      node_type: 'send_list',
      position_x: 980,
      position_y: 180,
      config: {
        text: 'कोई बात नहीं जी! हम आपको अनावश्यक अपडेट्स नहीं भेजेंगे।\n\nक्या आप इस बार *गोकुलदास सैनिक स्कूल, खरगोन* (भारत सरकार से मान्यता प्राप्त न्यू सैनिक स्कूल) में कक्षा 9वीं के प्रवेश के बारे में जानना चाहेंगे?',
        button_label: 'विकल्प चुनें',
        sections: [
          {
            title: 'गोकुलदास सैनिक स्कूल',
            rows: [
              {
                reply_id: 'hi_gss_interested_d',
                title: 'हाँ, जानना चाहते हैं',
                next_node_key: 'hi_3a_strengths',
              },
              {
                reply_id: 'hi_gss_old_only_d',
                title: 'केवल पुराना सैनिक स्कूल',
                next_node_key: 'hi_2_old_sainik_dec',
              },
              {
                reply_id: 'hi_gss_question_d',
                title: 'हमारा एक सवाल है',
                next_node_key: 'hi_2_faq_list',
              },
              {
                reply_id: 'hi_gss_not_now_d',
                title: 'अभी रुचि नहीं है',
                next_node_key: 'hi_close_closed',
              },
            ],
          },
        ],
      },
    },

    // STEP 2 (HI): Old Sainik School Backup (Registered vs Declined)
    {
      node_key: 'hi_2_old_sainik_reg',
      node_type: 'send_buttons',
      position_x: 1320,
      position_y: 20,
      config: {
        text: 'जी, हम पुराने सैनिक स्कूलों की परंपरा का पूरा सम्मान करते हैं। लेकिन सीटें बहुत सीमित होने के कारण, क्या आप बैकअप विकल्प के रूप में गोकुलदास सैनिक स्कूल, खरगोन के बारे में जानना चाहेंगे?',
        buttons: [
          {
            reply_id: 'hi_old_yes_r',
            title: 'हाँ, जानकारी दें',
            next_node_key: 'hi_3a_strengths',
          },
          {
            reply_id: 'hi_old_faq_r',
            title: 'कुछ सवाल हैं',
            next_node_key: 'hi_2_faq_list',
          },
          {
            reply_id: 'hi_old_no_r',
            title: '❌ नहीं, धन्यवाद',
            next_node_key: 'hi_close_updates',
          },
        ],
      },
    },
    {
      node_key: 'hi_2_old_sainik_dec',
      node_type: 'send_buttons',
      position_x: 1320,
      position_y: 180,
      config: {
        text: 'जी, हम पुराने सैनिक स्कूलों की परंपरा का पूरा सम्मान करते हैं। लेकिन सीटें बहुत सीमित होने के कारण, क्या आप बैकअप विकल्प के रूप में गोकुलदास सैनिक स्कूल, खरगोन के बारे में जानना चाहेंगे?',
        buttons: [
          {
            reply_id: 'hi_old_yes_d',
            title: 'हाँ, जानकारी दें',
            next_node_key: 'hi_3a_strengths',
          },
          {
            reply_id: 'hi_old_faq_d',
            title: 'कुछ सवाल हैं',
            next_node_key: 'hi_2_faq_list',
          },
          {
            reply_id: 'hi_old_no_d',
            title: '❌ नहीं, धन्यवाद',
            next_node_key: 'hi_close_closed',
          },
        ],
      },
    },

    // STEP 2 (HI): 6-Topic FAQ Interactive List + Answers
    {
      node_key: 'hi_2_faq_list',
      node_type: 'send_list',
      position_x: 1320,
      position_y: 340,
      config: {
        text: 'जी बिल्कुल! आप गोकुलदास सैनिक स्कूल, खरगोन के बारे में किस विषय पर जानकारी चाहते हैं?',
        button_label: 'विषय चुनें',
        sections: [
          {
            title: 'प्रमुख सवाल',
            rows: [
              {
                reply_id: 'hi_faq_fees',
                title: 'फीस और स्कॉलरशिप',
                next_node_key: 'hi_faq_ans_fees',
              },
              {
                reply_id: 'hi_faq_model',
                title: 'न्यू सैनिक स्कूल मॉडल',
                next_node_key: 'hi_faq_ans_model',
              },
              {
                reply_id: 'hi_faq_legacy',
                title: 'स्कूल का अनुभव व नेतृत्व',
                next_node_key: 'hi_faq_ans_legacy',
              },
              {
                reply_id: 'hi_faq_hostel',
                title: 'हॉस्टल और सुरक्षा',
                next_node_key: 'hi_faq_ans_hostel',
              },
              {
                reply_id: 'hi_faq_english',
                title: 'स्पोकन इंग्लिश व तैयारी',
                next_node_key: 'hi_faq_ans_english',
              },
              {
                reply_id: 'hi_faq_campus',
                title: 'खरगोन कैंपस व लोकेशन',
                next_node_key: 'hi_faq_ans_campus',
              },
            ],
          },
        ],
      },
    },
    {
      node_key: 'hi_faq_ans_fees',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 20,
      config: {
        text: '💰 *फीस और स्कॉलरशिप:*\nसत्र 2027–28 की आधिकारिक फीस संरचना एवं स्कॉलरशिप की सटीक जानकारी हमारे सीनियर एडमिशन काउंसलर द्वारा आपके साथ साझा की जाएगी, ताकि आपको पूर्ण और सही विवरण मिले।',
        next_node_key: 'hi_3b_cta',
      },
    },
    {
      node_key: 'hi_faq_ans_model',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 120,
      config: {
        text: '🏛️ *न्यू सैनिक स्कूल मॉडल:*\nगोकुलदास सैनिक स्कूल, खरगोन भारत सरकार के रक्षा मंत्रालय के अधीन सैनिक स्कूल सोसाइटी से मान्यता प्राप्त न्यू सैनिक स्कूल है। इसमें प्रवेश AISSEE परीक्षा और आधिकारिक ई-काउंसलिंग के माध्यम से होता है।',
        next_node_key: 'hi_3b_cta',
      },
    },
    {
      node_key: 'hi_faq_ans_legacy',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 220,
      config: {
        text: '🎖️ *अनुभव और नेतृत्व:*\nगोकुलदास पब्लिक स्कूल 2004 से गुणवत्तापूर्ण शिक्षा दे रहा है। हमारे प्रिंसिपल *लेफ्टिनेंट कर्नल अवनीश त्यागी* (पूर्व RIMC देहरादून व पूर्व प्रिंसिपल, राष्ट्रीय मिलिट्री स्कूल अजमेर) हैं और हमारे डायरेक्टर *IIT बॉम्बे* से शिक्षित हैं।',
        next_node_key: 'hi_3b_cta',
      },
    },
    {
      node_key: 'hi_faq_ans_hostel',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 320,
      config: {
        text: '🏠 *हॉस्टल और सुरक्षा:*\nकैंपस में सुरक्षित आवासीय हॉस्टल, 24×7 देखरेख, अनुशासित दिनचर्या और पौष्टिक भोजन की संपूर्ण व्यवस्था है, जहाँ बच्चों का शारीरिक और मानसिक विकास होता है।',
        next_node_key: 'hi_3b_cta',
      },
    },
    {
      node_key: 'hi_faq_ans_english',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 420,
      config: {
        text: '🗣️ *स्पोकन इंग्लिश और तैयारी:*\nस्कूल में नियमित स्पोकन इंग्लिश, पर्सनैलिटी डेवलपमेंट, लीडरशिप, खेलकूद और NDA फाउंडेशन की व्यवस्थित तैयारी पर विशेष ध्यान दिया जाता है।',
        next_node_key: 'hi_3b_cta',
      },
    },
    {
      node_key: 'hi_faq_ans_campus',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 520,
      config: {
        text: '📍 *खरगोन कैंपस:*\nगोकुलदास सैनिक स्कूल, खरगोन (मध्य प्रदेश) का हरा-भरा और आधुनिक कैंपस स्मार्ट क्लासरूम, स्पोर्ट्स ग्राउंड और आवासीय सुविधाओं से सुसज्जित है। आप परिवार सहित कैंपस विज़िट भी कर सकते हैं।',
        next_node_key: 'hi_3b_cta',
      },
    },

    // STEP 3A (HI): Key Strengths -> STEP 3B (HI): Next Action CTAs
    {
      node_key: 'hi_3a_strengths',
      node_type: 'send_message',
      position_x: 2000,
      position_y: 120,
      config: {
        text: '🎖️ *गोकुलदास सैनिक स्कूल, खरगोन की प्रमुख विशेषताएँ:*\n\n• *अनुभवी नेतृत्व:* प्रिंसिपल *लेफ्टिनेंट कर्नल अवनीश त्यागी* (पूर्व RIMC देहरादून एवं पूर्व प्रिंसिपल, राष्ट्रीय मिलिट्री स्कूल, अजमेर) तथा *IIT बॉम्बे* से शिक्षित डायरेक्टर।\n• *2004 से शिक्षा में विश्वास:* मजबूत शैक्षणिक परंपरा और अनुशासन।\n• *सर्वांगीण विकास:* स्पोकन इंग्लिश, लीडरशिप, NDA फाउंडेशन तैयारी और खेलकूद।',
        next_node_key: 'hi_3b_cta',
      },
    },
    {
      node_key: 'hi_3b_cta',
      node_type: 'send_buttons',
      position_x: 2320,
      position_y: 220,
      config: {
        text: 'आप आगे किस प्रकार जानकारी लेना पसंद करेंगे? कृपया नीचे एक विकल्प चुनें:',
        buttons: [
          {
            reply_id: 'hi_cta_call',
            title: 'काउंसलर कॉल बुक करें',
            next_node_key: 'hi_3b_call_time',
          },
          {
            reply_id: 'hi_cta_visit',
            title: 'कैंपस विज़िट प्लान',
            next_node_key: 'hi_3b_visit_day',
          },
          {
            reply_id: 'hi_cta_brochure',
            title: 'ब्रोशर व फीस जानकारी',
            next_node_key: 'hi_close_brochure',
          },
        ],
      },
    },
    {
      node_key: 'hi_3b_call_time',
      node_type: 'send_list',
      position_x: 2660,
      position_y: 100,
      config: {
        text: 'कृपया हमारे सीनियर एडमिशन काउंसलर से बात करने के लिए अपनी सुविधा का समय चुनें:',
        button_label: 'समय चुनें',
        sections: [
          {
            title: 'कॉल के लिए समय',
            rows: [
              {
                reply_id: 'hi_slot_morn',
                title: 'सुबह (10 AM – 12 PM)',
                next_node_key: 'hi_close_booked',
              },
              {
                reply_id: 'hi_slot_noon',
                title: 'दोपहर (12 PM – 3 PM)',
                next_node_key: 'hi_close_booked',
              },
              {
                reply_id: 'hi_slot_eve',
                title: 'शाम (3 PM – 6 PM)',
                next_node_key: 'hi_close_booked',
              },
              {
                reply_id: 'hi_slot_any',
                title: 'किसी भी समय',
                next_node_key: 'hi_close_booked',
              },
            ],
          },
        ],
      },
    },
    {
      node_key: 'hi_3b_visit_day',
      node_type: 'send_buttons',
      position_x: 2660,
      position_y: 280,
      config: {
        text: 'आप गोकुलदास सैनिक स्कूल, खरगोन कैंपस विज़िट कब प्लान करना चाहेंगे?',
        buttons: [
          {
            reply_id: 'hi_visit_week',
            title: 'इस सप्ताह',
            next_node_key: 'hi_close_booked',
          },
          {
            reply_id: 'hi_visit_wknd',
            title: 'इस वीकेंड',
            next_node_key: 'hi_close_booked',
          },
          {
            reply_id: 'hi_visit_later',
            title: 'एग्जाम के बाद',
            next_node_key: 'hi_close_booked',
          },
        ],
      },
    },

    // STEP 4 (HI): 4 Exact Closing Messages
    {
      node_key: 'hi_close_booked',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 120,
      config: {
        text: 'धन्यवाद अभिभावक जी! 🙏 आपकी रिक्वेस्ट दर्ज कर ली गई है। हमारे सीनियर एडमिशन काउंसलर आपके चुने हुए समय के अनुसार जल्द ही आपसे संपर्क करेंगे। बच्चे की AISSEE 2027 परीक्षा के लिए ढेरों शुभकामनाएँ! 🎖️',
        next_node_key: 'end_flow',
      },
    },
    {
      node_key: 'hi_close_brochure',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 260,
      config: {
        text: 'धन्यवाद अभिभावक जी! 🙏 हमारी टीम जल्द ही आपको गोकुलदास सैनिक स्कूल, खरगोन का आधिकारिक ब्रोशर और प्रवेश विवरण व्हाट्सएप पर साझा करेगी। बच्चे की परीक्षा के लिए शुभकामनाएँ! 🎖️',
        next_node_key: 'end_flow',
      },
    },
    {
      node_key: 'hi_close_updates',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 400,
      config: {
        text: 'धन्यवाद अभिभावक जी! 🙏 आपका नंबर AISSEE 2027 एग्जाम अपडेट्स के लिए रजिस्टर है — हम आपको परीक्षा से जुड़ी उपयोगी जानकारी समय-समय पर भेजते रहेंगे। बच्चे के उज्ज्वल भविष्य की शुभकामनाएँ! 🎖️',
        next_node_key: 'end_flow',
      },
    },
    {
      node_key: 'hi_close_closed',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 540,
      config: {
        text: 'धन्यवाद अभिभावक जी! 🙏 जानकारी साझा करने के लिए आभार। हम आपके बच्चे के उज्ज्वल भविष्य की हार्दिक शुभकामनाएँ देते हैं।',
        next_node_key: 'end_flow',
      },
    },

    // =========================================================================
    // ENGLISH BRANCH (STRICT ENGLISH LOCK)
    // =========================================================================

    // STEP 1A (EN): Exam Updates Opt-In
    {
      node_key: 'en_1a_optin',
      node_type: 'send_buttons',
      position_x: 640,
      position_y: 780,
      config: {
        text: 'Wonderful! 🎉 Would you like our team to send you timely updates on the *exam, exam pattern, and preparation details* on WhatsApp?',
        buttons: [
          {
            reply_id: 'en_optin_yes',
            title: '✅ Yes, send updates',
            next_node_key: 'en_2_intro_reg',
          },
          {
            reply_id: 'en_optin_no',
            title: '❌ No, thanks',
            next_node_key: 'en_2_intro_dec',
          },
        ],
      },
    },

    // STEP 1B (EN): Not Applied Follow-Up
    {
      node_key: 'en_1b_not_applied',
      node_type: 'send_buttons',
      position_x: 640,
      position_y: 1080,
      config: {
        text: 'Thank you! Did you miss the form deadline, or is your child not appearing this year?',
        buttons: [
          {
            reply_id: 'en_missed_deadline',
            title: '⏳ Missed deadline',
            next_node_key: 'en_1b_missed',
          },
          {
            reply_id: 'en_not_appearing',
            title: '❌ Not appearing',
            next_node_key: 'en_1b_reason',
          },
          {
            reply_id: 'en_already_sainik',
            title: 'In Sainik School',
            next_node_key: 'en_close_closed',
          },
        ],
      },
    },
    {
      node_key: 'en_1b_missed',
      node_type: 'send_buttons',
      position_x: 980,
      position_y: 1020,
      config: {
        text: 'No worries! Official NTA dates keep changing — should our team register your number for exam updates, exam pattern & preparation tips on WhatsApp?',
        buttons: [
          {
            reply_id: 'en_missed_reg_yes',
            title: '✅ Yes, register me',
            next_node_key: 'en_close_updates',
          },
          {
            reply_id: 'en_missed_reg_no',
            title: '❌ No, thanks',
            next_node_key: 'en_close_closed',
          },
        ],
      },
    },
    {
      node_key: 'en_1b_reason',
      node_type: 'send_list',
      position_x: 980,
      position_y: 1180,
      config: {
        text: "No problem! If you don't mind sharing, what is the main reason? (Optional)",
        button_label: 'Select Reason',
        sections: [
          {
            title: 'Main Reason (Optional)',
            rows: [
              {
                reply_id: 'en_rsn_school',
                title: 'Current school is good',
                next_node_key: 'en_close_closed',
              },
              {
                reply_id: 'en_rsn_fees',
                title: 'Fees concern',
                next_node_key: 'en_close_closed',
              },
              {
                reply_id: 'en_rsn_hostel',
                title: 'Hostel concern',
                next_node_key: 'en_close_closed',
              },
              {
                reply_id: 'en_rsn_interest',
                title: 'Child not interested',
                next_node_key: 'en_close_closed',
              },
              {
                reply_id: 'en_rsn_age',
                title: 'Age / eligibility',
                next_node_key: 'en_close_closed',
              },
              {
                reply_id: 'en_rsn_skip',
                title: 'Skip',
                next_node_key: 'en_close_closed',
              },
            ],
          },
        ],
      },
    },

    // STEP 2 (EN): GSS Intro — Registered Header (optin = Yes)
    {
      node_key: 'en_2_intro_reg',
      node_type: 'send_list',
      position_x: 980,
      position_y: 700,
      config: {
        text: 'Great! ✅ *Our team has registered your number* — you will now receive timely updates on the *exam, exam pattern, and preparation details*.\n\nWould you like to know more about Class 9 admissions at *Gokuldas Sainik School, Khargone* (New Sainik School approved by the Govt. of India)?',
        button_label: 'Select Option',
        sections: [
          {
            title: 'Gokuldas Sainik School',
            rows: [
              {
                reply_id: 'en_gss_interested_r',
                title: 'Yes, I am interested',
                next_node_key: 'en_3a_strengths',
              },
              {
                reply_id: 'en_gss_old_only_r',
                title: 'Only Old Sainik School',
                next_node_key: 'en_2_old_sainik_reg',
              },
              {
                reply_id: 'en_gss_question_r',
                title: 'I have a question',
                next_node_key: 'en_2_faq_list',
              },
              {
                reply_id: 'en_gss_not_now_r',
                title: 'Not interested right now',
                next_node_key: 'en_close_updates',
              },
            ],
          },
        ],
      },
    },

    // STEP 2 (EN): GSS Intro — Declined Header (optin = No)
    {
      node_key: 'en_2_intro_dec',
      node_type: 'send_list',
      position_x: 980,
      position_y: 860,
      config: {
        text: 'No problem at all! We will not send you exam updates.\n\nWould you like to know more about Class 9 admissions at *Gokuldas Sainik School, Khargone* (New Sainik School approved by the Govt. of India)?',
        button_label: 'Select Option',
        sections: [
          {
            title: 'Gokuldas Sainik School',
            rows: [
              {
                reply_id: 'en_gss_interested_d',
                title: 'Yes, I am interested',
                next_node_key: 'en_3a_strengths',
              },
              {
                reply_id: 'en_gss_old_only_d',
                title: 'Only Old Sainik School',
                next_node_key: 'en_2_old_sainik_dec',
              },
              {
                reply_id: 'en_gss_question_d',
                title: 'I have a question',
                next_node_key: 'en_2_faq_list',
              },
              {
                reply_id: 'en_gss_not_now_d',
                title: 'Not interested right now',
                next_node_key: 'en_close_closed',
              },
            ],
          },
        ],
      },
    },

    // STEP 2 (EN): Old Sainik School Backup (Registered vs Declined)
    {
      node_key: 'en_2_old_sainik_reg',
      node_type: 'send_buttons',
      position_x: 1320,
      position_y: 700,
      config: {
        text: 'We completely respect the legacy of Old Sainik Schools. Since seats are very limited, would you like to explore Gokuldas Sainik School, Khargone as a strong backup option?',
        buttons: [
          {
            reply_id: 'en_old_yes_r',
            title: 'Yes, share details',
            next_node_key: 'en_3a_strengths',
          },
          {
            reply_id: 'en_old_faq_r',
            title: 'Have a question',
            next_node_key: 'en_2_faq_list',
          },
          {
            reply_id: 'en_old_no_r',
            title: '❌ No, thanks',
            next_node_key: 'en_close_updates',
          },
        ],
      },
    },
    {
      node_key: 'en_2_old_sainik_dec',
      node_type: 'send_buttons',
      position_x: 1320,
      position_y: 860,
      config: {
        text: 'We completely respect the legacy of Old Sainik Schools. Since seats are very limited, would you like to explore Gokuldas Sainik School, Khargone as a strong backup option?',
        buttons: [
          {
            reply_id: 'en_old_yes_d',
            title: 'Yes, share details',
            next_node_key: 'en_3a_strengths',
          },
          {
            reply_id: 'en_old_faq_d',
            title: 'Have a question',
            next_node_key: 'en_2_faq_list',
          },
          {
            reply_id: 'en_old_no_d',
            title: '❌ No, thanks',
            next_node_key: 'en_close_closed',
          },
        ],
      },
    },

    // STEP 2 (EN): 6-Topic FAQ Interactive List + Answers
    {
      node_key: 'en_2_faq_list',
      node_type: 'send_list',
      position_x: 1320,
      position_y: 1020,
      config: {
        text: 'Of course! What would you like to know about Gokuldas Sainik School, Khargone?',
        button_label: 'Select Topic',
        sections: [
          {
            title: 'Common Questions',
            rows: [
              {
                reply_id: 'en_faq_fees',
                title: 'Fees & Scholarships',
                next_node_key: 'en_faq_ans_fees',
              },
              {
                reply_id: 'en_faq_model',
                title: 'New School Model',
                next_node_key: 'en_faq_ans_model',
              },
              {
                reply_id: 'en_faq_legacy',
                title: 'School Legacy',
                next_node_key: 'en_faq_ans_legacy',
              },
              {
                reply_id: 'en_faq_hostel',
                title: 'Hostel & Safety',
                next_node_key: 'en_faq_ans_hostel',
              },
              {
                reply_id: 'en_faq_english',
                title: 'Spoken English & Prep',
                next_node_key: 'en_faq_ans_english',
              },
              {
                reply_id: 'en_faq_campus',
                title: 'Khargone Campus',
                next_node_key: 'en_faq_ans_campus',
              },
            ],
          },
        ],
      },
    },
    {
      node_key: 'en_faq_ans_fees',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 700,
      config: {
        text: '💰 *Fees & Scholarships:*\nThe official 2027–28 fee structure and eligible scholarship details will be shared directly by our Senior Admissions Counsellor so you receive accurate, up-to-date information.',
        next_node_key: 'en_3b_cta',
      },
    },
    {
      node_key: 'en_faq_ans_model',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 800,
      config: {
        text: '🏛️ *New Sainik School Model:*\nGokuldas Sainik School, Khargone is a New Sainik School approved by the Sainik Schools Society, Ministry of Defence, Govt. of India. Admissions follow the official AISSEE exam and e-counselling process.',
        next_node_key: 'en_3b_cta',
      },
    },
    {
      node_key: 'en_faq_ans_legacy',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 900,
      config: {
        text: '🎖️ *School Legacy & Leadership:*\nBacked by Gokuldas Public School since 2004, the school is led by Principal *Lt. Col. Avnish Tyagi* (ex-RIMC Dehradun & former Principal, RMS Ajmer) and an *IIT Bombay* alumnus Director.',
        next_node_key: 'en_3b_cta',
      },
    },
    {
      node_key: 'en_faq_ans_hostel',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 1000,
      config: {
        text: '🏠 *Hostel & Safety:*\nWe offer a secure residential campus with 24×7 supervision, disciplined cadet routines, nutritious vegetarian meals, and attentive pastoral care.',
        next_node_key: 'en_3b_cta',
      },
    },
    {
      node_key: 'en_faq_ans_english',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 1100,
      config: {
        text: '🗣️ *Spoken English & Preparation:*\nStudents receive daily Spoken English practice, leadership and personality development, structured NDA foundation preparation, and regular sports training.',
        next_node_key: 'en_3b_cta',
      },
    },
    {
      node_key: 'en_faq_ans_campus',
      node_type: 'send_message',
      position_x: 1660,
      position_y: 1200,
      config: {
        text: '📍 *Khargone Campus:*\nLocated in Khargone, Madhya Pradesh, our green residential campus features modern classrooms, dedicated sports grounds, and hostel facilities. Parents are welcome to plan a campus visit.',
        next_node_key: 'en_3b_cta',
      },
    },

    // STEP 3A (EN): Key Strengths -> STEP 3B (EN): Next Action CTAs
    {
      node_key: 'en_3a_strengths',
      node_type: 'send_message',
      position_x: 2000,
      position_y: 800,
      config: {
        text: '🎖️ *Key Strengths of Gokuldas Sainik School, Khargone:*\n\n• *Distinguished Leadership:* Principal *Lt. Col. Avnish Tyagi* (ex-RIMC Dehradun & former Principal, RMS Ajmer) and an *IIT Bombay* alumnus Director.\n• *Trusted Legacy Since 2004:* Strong academic foundation with Sainik School discipline.\n• *All-Round Grooming:* Spoken English, Leadership, NDA foundation prep, and Sports.',
        next_node_key: 'en_3b_cta',
      },
    },
    {
      node_key: 'en_3b_cta',
      node_type: 'send_buttons',
      position_x: 2320,
      position_y: 900,
      config: {
        text: 'How would you like to proceed? Please choose an option below:',
        buttons: [
          {
            reply_id: 'en_cta_call',
            title: 'Book Counsellor Call',
            next_node_key: 'en_3b_call_time',
          },
          {
            reply_id: 'en_cta_visit',
            title: 'Plan Campus Visit',
            next_node_key: 'en_3b_visit_day',
          },
          {
            reply_id: 'en_cta_brochure',
            title: 'Send Brochure',
            next_node_key: 'en_close_brochure',
          },
        ],
      },
    },
    {
      node_key: 'en_3b_call_time',
      node_type: 'send_list',
      position_x: 2660,
      position_y: 780,
      config: {
        text: 'Please select a convenient time slot for a callback from our Senior Admissions Counsellor:',
        button_label: 'Select Time',
        sections: [
          {
            title: 'Preferred Callback Time',
            rows: [
              {
                reply_id: 'en_slot_morn',
                title: 'Morning (10 AM – 12 PM)',
                next_node_key: 'en_close_booked',
              },
              {
                reply_id: 'en_slot_noon',
                title: 'Afternoon (12 PM – 3 PM)',
                next_node_key: 'en_close_booked',
              },
              {
                reply_id: 'en_slot_eve',
                title: 'Evening (3 PM – 6 PM)',
                next_node_key: 'en_close_booked',
              },
              {
                reply_id: 'en_slot_any',
                title: 'Anytime',
                next_node_key: 'en_close_booked',
              },
            ],
          },
        ],
      },
    },
    {
      node_key: 'en_3b_visit_day',
      node_type: 'send_buttons',
      position_x: 2660,
      position_y: 960,
      config: {
        text: 'When would you like to plan your visit to Gokuldas Sainik School, Khargone?',
        buttons: [
          {
            reply_id: 'en_visit_week',
            title: 'This Week',
            next_node_key: 'en_close_booked',
          },
          {
            reply_id: 'en_visit_wknd',
            title: 'This Weekend',
            next_node_key: 'en_close_booked',
          },
          {
            reply_id: 'en_visit_later',
            title: 'After the Exam',
            next_node_key: 'en_close_booked',
          },
        ],
      },
    },

    // STEP 4 (EN): 4 Exact Closing Messages
    {
      node_key: 'en_close_booked',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 800,
      config: {
        text: 'Thank you, Dear Parent! 🙏 Your request has been noted. Our Senior Admissions Counsellor will connect with you as per your chosen preference. Wishing your child the very best for AISSEE 2027! 🎖️',
        next_node_key: 'end_flow',
      },
    },
    {
      node_key: 'en_close_brochure',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 940,
      config: {
        text: 'Thank you, Dear Parent! 🙏 Our team will share the official Gokuldas Sainik School, Khargone brochure and admission details with you shortly on WhatsApp. Best wishes for your child’s exam! 🎖️',
        next_node_key: 'end_flow',
      },
    },
    {
      node_key: 'en_close_updates',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 1080,
      config: {
        text: 'Thank you, Dear Parent! 🙏 Your number is registered for AISSEE 2027 exam updates — we will share timely exam and preparation information with you. Wishing your child a bright future! 🎖️',
        next_node_key: 'end_flow',
      },
    },
    {
      node_key: 'en_close_closed',
      node_type: 'send_message',
      position_x: 3000,
      position_y: 1220,
      config: {
        text: 'Thank you, Dear Parent! 🙏 We appreciate your response and wish your child all the very best for a bright future.',
        next_node_key: 'end_flow',
      },
    },

    // SHARED TERMINAL NODE
    {
      node_key: 'end_flow',
      node_type: 'end',
      position_x: 3360,
      position_y: 660,
      config: {},
    },
  ];

  return {
    name: GSS_FLOW_NAME,
    description:
      'Gokuldas Sainik School, Khargone — Bilingual (Hindi & English) AISSEE 2027 Class 9 Admissions flow triggered after template gss_aissee_2027_application_status_v1.',
    status: 'active' as const,
    trigger_type: 'keyword' as const,
    trigger_config: {
      keywords: [
        'हाँ, भरा है',
        'नहीं, नहीं भरा है',
        'Yes, Applied',
        'No, Not Applied',
        'gss27_applied_hi',
        'gss27_not_applied_hi',
        'gss27_applied_en',
        'gss27_not_applied_en',
      ],
      match_type: 'contains' as const,
      case_sensitive: false,
    },
    entry_node_id: 'start_00',
    nodes,
  };
}

export function buildGssSkatingVisualFlowDefinition() {
  const nodes: VisualFlowNodeSpec[] = [
    {
      node_key: 'start_00',
      node_type: 'start',
      position_x: 100,
      position_y: 220,
      config: { next_node_key: 'msg_skating_followup' },
    },
    {
      node_key: 'msg_skating_followup',
      node_type: 'send_message',
      position_x: 420,
      position_y: 220,
      config: {
        text: [
          'धन्यवाद! 🙏',
          '',
          'गोकुलदास स्केटिंग अकादमी में आपकी रुचि के लिए आभार। हमारी स्केटिंग कोच टीम जल्द ही आपसे संपर्क करेगी और आपको रजिस्ट्रेशन व फीस से जुड़ी पूरी जानकारी देगी। ⛸️',
          '',
          'आप चाहें तो हमारे स्केटिंग कोच से सीधे भी बात कर सकते हैं:',
          '👤 अमन निगोले | स्केटिंग कोच',
          '📞 +91 76976 91157',
        ].join('\n'),
        next_node_key: 'end_skating',
      },
    },
    {
      node_key: 'end_skating',
      node_type: 'end',
      position_x: 740,
      position_y: 220,
      config: {},
    },
  ];

  return {
    name: GSS_SKATING_FLOW_NAME,
    description:
      'GPS Skating Academy auto-reply flow for Registration, Fees Information, and Coach Contact buttons.',
    status: 'active' as const,
    trigger_type: 'keyword' as const,
    trigger_config: {
      keywords: ['रजिस्ट्रेशन करें', 'फीस की जानकारी', 'कोच से संपर्क करें'],
      match_type: 'contains' as const,
      case_sensitive: false,
    },
    entry_node_id: 'start_00',
    nodes,
  };
}
