import {
  GSS_FLOW_NAME,
  GSS_INITIAL_TEMPLATE_NAME,
  GSS_SKATING_FLOW_NAME,
} from './constants';

export interface VisualFlowNodeSpec {
  node_key: string;
  node_type:
    | 'start'
    | 'send_template'
    | 'send_buttons'
    | 'send_list'
    | 'send_message'
    | 'collect_input'
    | 'handoff'
    | 'end';
  position_x: number;
  position_y: number;
  config: Record<string, unknown>;
}

/**
 * Generates an organized, visually editable native B4U.chat Flow graph
 * representing the core GSS AISSEE 2027–28 admission branches for the Flow Builder.
 * Runtime intelligence, multilingual switching, AI NLU, dynamic deadlines,
 * scoring, and consent audits run through the hybrid GSS runtime engine.
 */
export function buildGssVisualFlowDefinition() {
  const nodes: VisualFlowNodeSpec[] = [
    {
      node_key: 'start_00',
      node_type: 'start',
      position_x: 80,
      position_y: 260,
      config: { next_node_key: 'tpl_00_initial' },
    },
    {
      node_key: 'tpl_00_initial',
      node_type: 'send_template',
      position_x: 340,
      position_y: 260,
      config: {
        template_name: GSS_INITIAL_TEMPLATE_NAME,
        language: 'hi',
        next_node_key: 'node_a1_exam_confirm',
      },
    },
    {
      node_key: 'node_a1_exam_confirm',
      node_type: 'send_buttons',
      position_x: 640,
      position_y: 100,
      config: {
        text: 'बहुत बढ़िया! 😊\nक्या आपका बच्चा इस बार सैनिक स्कूल की कक्षा 9वीं की प्रवेश परीक्षा देने वाला है?',
        buttons: [
          { reply_id: 'gss27_exam_yes', title: 'हाँ, जरूर', next_node_key: 'node_a2_exam_assist' },
          { reply_id: 'gss27_exam_unsure', title: 'अभी तय नहीं है', next_node_key: 'node_a2_exam_assist' },
          { reply_id: 'gss27_exam_no', title: 'नहीं देगा', next_node_key: 'node_b5_not_interested' },
        ],
      },
    },
    {
      node_key: 'node_b1_reason',
      node_type: 'send_buttons',
      position_x: 640,
      position_y: 440,
      config: {
        text: 'जी, कोई बात नहीं।\nक्या आप अपने बच्चे को सैनिक स्कूल की परीक्षा दिलाना चाहते थे, लेकिन फॉर्म नहीं भर पाए, या इस वर्ष सैनिक स्कूल में एडमिशन लेने का विचार नहीं है?',
        buttons: [
          { reply_id: 'gss27_missed_form', title: 'फॉर्म नहीं भर पाए', next_node_key: 'node_b4_closed' },
          { reply_id: 'gss27_no_admission', title: 'एडमिशन नहीं चाहिए', next_node_key: 'node_b5_not_interested' },
          { reply_id: 'gss27_considering', title: 'अभी सोच रहे हैं', next_node_key: 'node_b4_closed' },
        ],
      },
    },
    {
      node_key: 'node_a2_exam_assist',
      node_type: 'send_buttons',
      position_x: 960,
      position_y: 100,
      config: {
        text: 'क्या आप परीक्षा की तारीख, सिलेबस, एग्जाम पैटर्न और एडमिट कार्ड से जुड़ी जानकारी प्राप्त करना चाहेंगे?',
        buttons: [
          { reply_id: 'gss27_exam_info_yes', title: 'हाँ, जानकारी भेजें', next_node_key: 'node_a3_exam_list' },
          { reply_id: 'gss27_exam_info_later', title: 'बाद में', next_node_key: 'node_a4_exam_updates' },
          { reply_id: 'gss27_exam_info_no', title: 'नहीं, धन्यवाद', next_node_key: 'node_a4_exam_updates' },
        ],
      },
    },
    {
      node_key: 'node_a3_exam_list',
      node_type: 'send_list',
      position_x: 1280,
      position_y: 60,
      config: {
        text: 'आप परीक्षा से जुड़ी कौन-सी जानकारी प्राप्त करना चाहते हैं?',
        button_label: 'जानकारी देखें',
        sections: [
          {
            title: 'AISSEE 2027 जानकारी',
            rows: [
              { reply_id: 'exam_schedule', title: 'परीक्षा की तारीख', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'exam_syllabus', title: 'परीक्षा का सिलेबस', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'exam_pattern', title: 'एग्जाम पैटर्न', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'previous_papers', title: 'पुराने प्रश्न पत्र', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'admit_card', title: 'एडमिट कार्ड', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'eligibility', title: 'पात्रता की जानकारी', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'counselling', title: 'काउंसलिंग प्रक्रिया', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'all_exam_info', title: 'पूरी जानकारी', next_node_key: 'node_a4_exam_updates' },
              { reply_id: 'main_menu', title: 'मुख्य मेनू', next_node_key: 'flow_f_school_menu' },
            ],
          },
        ],
      },
    },
    {
      node_key: 'node_a4_exam_updates',
      node_type: 'send_buttons',
      position_x: 1580,
      position_y: 120,
      config: {
        text: 'क्या आप चाहेंगे कि हम आपको AISSEE परीक्षा से जुड़े जरूरी अपडेट WhatsApp पर भेजते रहें?',
        buttons: [
          { reply_id: 'gss27_exam_updates_yes', title: 'हाँ, अपडेट भेजें', next_node_key: 'node_c1_awareness' },
          { reply_id: 'gss27_exam_updates_no', title: 'नहीं, धन्यवाद', next_node_key: 'node_c1_awareness' },
        ],
      },
    },
    {
      node_key: 'node_b4_closed',
      node_type: 'send_buttons',
      position_x: 960,
      position_y: 440,
      config: {
        text: 'फिलहाल सैनिक स्कूल की प्रवेश परीक्षा का आवेदन बंद है। यदि NTA द्वारा आवेदन दोबारा खोला जाए, तो क्या हम आपको सूचित करें?',
        buttons: [
          { reply_id: 'gss27_reopen_yes', title: 'हाँ, जानकारी दें', next_node_key: 'end_polite' },
          { reply_id: 'gss27_reopen_no', title: 'नहीं, धन्यवाद', next_node_key: 'end_polite' },
        ],
      },
    },
    {
      node_key: 'node_b5_not_interested',
      node_type: 'send_message',
      position_x: 960,
      position_y: 620,
      config: {
        text: 'जानकारी साझा करने के लिए धन्यवाद। हम आपके बच्चे के उज्ज्वल भविष्य की शुभकामनाएँ देते हैं।',
        next_node_key: 'end_polite',
      },
    },
    {
      node_key: 'node_c1_awareness',
      node_type: 'send_buttons',
      position_x: 1880,
      position_y: 120,
      config: {
        text: 'क्या आपको गोकुलदास सैनिक स्कूल, खरगोन के बारे में जानकारी है?',
        buttons: [
          { reply_id: 'gss27_aware_yes', title: 'हाँ, जानकारी है', next_node_key: 'node_c2_preference' },
          { reply_id: 'gss27_aware_little', title: 'थोड़ी जानकारी है', next_node_key: 'node_c2_preference' },
          { reply_id: 'gss27_aware_no', title: 'जानकारी नहीं है', next_node_key: 'node_c2_preference' },
        ],
      },
    },
    {
      node_key: 'node_c2_preference',
      node_type: 'send_buttons',
      position_x: 2180,
      position_y: 120,
      config: {
        text: 'क्या आप इस बार अपने बच्चे के एडमिशन के लिए न्यू सैनिक स्कूलों के बारे में भी विचार कर रहे हैं?',
        buttons: [
          { reply_id: 'gss27_new_school_yes', title: 'हाँ, विचार कर रहे', next_node_key: 'node_e1_leadership' },
          { reply_id: 'gss27_old_school_only', title: 'सिर्फ पुराने स्कूल', next_node_key: 'node_d1_traditional' },
          { reply_id: 'gss27_school_undecided', title: 'अभी तय नहीं है', next_node_key: 'node_e1_leadership' },
        ],
      },
    },
    {
      node_key: 'node_d1_traditional',
      node_type: 'send_buttons',
      position_x: 2180,
      position_y: 360,
      config: {
        text: 'पुराने सैनिक स्कूलों की परंपरा हम समझते हैं। लेकिन यदि किसी कारण से वहाँ प्रवेश न हो पाए, तो क्या आपने न्यू सैनिक स्कूल को विकल्प के रूप में सोचा है?',
        buttons: [
          { reply_id: 'gss27_alt_yes', title: 'हाँ, सोचा है', next_node_key: 'flow_f_school_menu' },
          { reply_id: 'gss27_alt_not_yet', title: 'अभी नहीं सोचा', next_node_key: 'node_e1_leadership' },
          { reply_id: 'gss27_alt_no', title: 'रुचि नहीं है', next_node_key: 'end_polite' },
        ],
      },
    },
    {
      node_key: 'node_e1_leadership',
      node_type: 'send_buttons',
      position_x: 2480,
      position_y: 120,
      config: {
        text: 'हमारे प्रिंसिपल ने अपने करियर की शुरुआत RIMC, देहरादून से की थी और वे राष्ट्रीय मिलिट्री स्कूल, अजमेर के प्रिंसिपल भी रह चुके हैं। हमारे एक डायरेक्टर IIT से पढ़े हुए हैं।',
        buttons: [
          { reply_id: 'gss27_our_strengths', title: 'हमारी विशेषताएँ', next_node_key: 'flow_f_school_menu' },
          { reply_id: 'gss27_explore_school', title: 'स्कूल देखें', next_node_key: 'flow_f_school_menu' },
          { reply_id: 'gss27_talk_senior', title: 'सीनियर से बात', next_node_key: 'flow_i_senior' },
        ],
      },
    },
    {
      node_key: 'flow_f_school_menu',
      node_type: 'send_list',
      position_x: 2780,
      position_y: 120,
      config: {
        text: 'आप गोकुलदास सैनिक स्कूल के बारे में क्या जानना चाहेंगे?',
        button_label: 'स्कूल की जानकारी',
        sections: [
          {
            title: 'गोकुलदास सैनिक स्कूल',
            rows: [
              { reply_id: 'gss_about', title: 'स्कूल के बारे में', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_leadership', title: 'प्रिंसिपल और मैनेजमेंट', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_english', title: 'इंग्लिश कम्युनिकेशन', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_nda', title: 'NDA और प्रतियोगी परीक्षा', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_personality', title: 'पर्सनैलिटी डेवलपमेंट', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_hostel', title: 'हॉस्टल और सुरक्षा', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_sports', title: 'खेलकूद और सुविधाएँ', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_fees', title: 'फीस और स्कॉलरशिप', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_media', title: 'वीडियो और प्रॉस्पेक्टस', next_node_key: 'flow_i_senior' },
              { reply_id: 'gss_senior', title: 'सीनियर से बात करें', next_node_key: 'flow_i_senior' },
            ],
          },
        ],
      },
    },
    {
      node_key: 'flow_i_senior',
      node_type: 'handoff',
      position_x: 3100,
      position_y: 120,
      config: {
        note: 'GSS Senior Admissions Counsellor Handover — AI paused until staff resumes.',
      },
    },
    {
      node_key: 'end_polite',
      node_type: 'end',
      position_x: 3100,
      position_y: 440,
      config: {},
    },
  ];

  return {
    name: GSS_FLOW_NAME,
    description:
      'Gokuldas Sainik School, Khargone — AISSEE 2027 Class 9 Admissions bilingual interactive flow (Modules 00–30).',
    status: 'draft' as const,
    trigger_type: 'manual' as const,
    trigger_config: {},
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
