import type {
  GssConversationState,
  GssKnowledgeEntry,
  GssMediaAsset,
  GssOutboundMessage,
  GssResolvedLanguage,
} from './types';

export type ScriptOverrides = Record<string, { hi?: string; en?: string }>;

function pickText(
  lang: GssResolvedLanguage,
  hi: string,
  en: string,
  key?: string,
  overrides?: ScriptOverrides,
): string {
  if (key && overrides?.[key]) {
    const custom = lang === 'hi' ? overrides[key].hi : overrides[key].en;
    if (custom && custom.trim()) return custom.trim();
  }
  return lang === 'hi' ? hi : en;
}

export function clampButtonTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length <= 20) return trimmed;
  return `${trimmed.slice(0, 19).trimEnd()}…`;
}

export function clampListTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length <= 24) return trimmed;
  return `${trimmed.slice(0, 23).trimEnd()}…`;
}

export function buildNodeA1Message(
  lang: GssResolvedLanguage,
  overrides?: ScriptOverrides,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body: pickText(
      lang,
      'बहुत बढ़िया! 😊\nक्या आपका बच्चा इस बार सैनिक स्कूल की कक्षा 9वीं की प्रवेश परीक्षा देने वाला है?',
      "That's great! 😊\nIs your child planning to appear for the Class 9 Sainik School Entrance Examination this year?",
      'node_a1_body',
      overrides,
    ),
    buttons: [
      { id: 'gss27_exam_yes', title: lang === 'hi' ? 'हाँ, जरूर' : 'Yes, definitely' },
      { id: 'gss27_exam_unsure', title: lang === 'hi' ? 'अभी तय नहीं है' : 'Not decided' },
      { id: 'gss27_exam_no', title: lang === 'hi' ? 'नहीं देगा' : 'Not appearing' },
    ],
  };
}

export function buildNodeA2Message(
  lang: GssResolvedLanguage,
  overrides?: ScriptOverrides,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body: pickText(
      lang,
      'हम आपके बच्चे की सैनिक स्कूल प्रवेश परीक्षा की तैयारी में उपयोगी जानकारी साझा करना चाहते हैं।\nक्या आप परीक्षा की तारीख, सिलेबस, एग्जाम पैटर्न और एडमिट कार्ड से जुड़ी जानकारी प्राप्त करना चाहेंगे?',
      "We would be happy to share useful information for your child's Sainik School entrance examination.\nWould you like to receive the examination schedule, syllabus, exam pattern and admit card information?",
      'node_a2_body',
      overrides,
    ),
    buttons: [
      { id: 'gss27_exam_info_yes', title: lang === 'hi' ? 'हाँ, जानकारी भेजें' : 'Yes, Send Details' },
      { id: 'gss27_exam_info_later', title: lang === 'hi' ? 'बाद में' : 'Maybe Later' },
      { id: 'gss27_exam_info_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildNodeA3ExamList(
  lang: GssResolvedLanguage,
  overrides?: ScriptOverrides,
): GssOutboundMessage {
  return {
    kind: 'list',
    body: pickText(
      lang,
      'आप परीक्षा से जुड़ी कौन-सी जानकारी प्राप्त करना चाहते हैं?',
      'Which examination information would you like to receive?',
      'node_a3_body',
      overrides,
    ),
    buttonLabel: lang === 'hi' ? 'जानकारी देखें' : 'View Information',
    sections: [
      {
        title: lang === 'hi' ? 'AISSEE 2027 जानकारी' : 'AISSEE 2027 Details',
        rows: [
          { id: 'exam_schedule', title: lang === 'hi' ? 'परीक्षा की तारीख' : 'Exam Schedule' },
          { id: 'exam_syllabus', title: lang === 'hi' ? 'परीक्षा का सिलेबस' : 'Exam Syllabus' },
          { id: 'exam_pattern', title: lang === 'hi' ? 'एग्जाम पैटर्न' : 'Exam Pattern' },
          { id: 'previous_papers', title: lang === 'hi' ? 'पुराने प्रश्न पत्र' : 'Previous Papers' },
          { id: 'admit_card', title: lang === 'hi' ? 'एडमिट कार्ड' : 'Admit Card' },
          { id: 'eligibility', title: lang === 'hi' ? 'पात्रता की जानकारी' : 'Eligibility' },
          { id: 'counselling', title: lang === 'hi' ? 'काउंसलिंग प्रक्रिया' : 'Counselling' },
          { id: 'all_exam_info', title: lang === 'hi' ? 'पूरी जानकारी' : 'All Exam Details' },
          { id: 'main_menu', title: lang === 'hi' ? 'मुख्य मेनू' : 'Main Menu' },
        ],
      },
    ],
  };
}

export function buildPostExamInfoButtons(
  lang: GssResolvedLanguage,
  answerText: string,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body: answerText,
    buttons: [
      { id: 'gss27_more_exam_info', title: lang === 'hi' ? 'और जानकारी' : 'More Details' },
      { id: 'gss27_go_exam_updates', title: lang === 'hi' ? 'परीक्षा अपडेट्स' : 'Exam Updates' },
      { id: 'gss27_go_about_school', title: lang === 'hi' ? 'स्कूल के बारे में' : 'About Our School' },
    ],
  };
}

export function buildNodeA4ExamUpdatesConsent(
  lang: GssResolvedLanguage,
  overrides?: ScriptOverrides,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body: pickText(
      lang,
      'क्या आप चाहेंगे कि हम आपको AISSEE परीक्षा से जुड़े जरूरी अपडेट, जैसे एडमिट कार्ड, परीक्षा और रिजल्ट की जानकारी WhatsApp पर भेजते रहें?',
      'Would you like to receive important AISSEE updates, including admit card, examination and result announcements, on WhatsApp?',
      'node_a4_body',
      overrides,
    ),
    buttons: [
      { id: 'gss27_exam_updates_yes', title: lang === 'hi' ? 'हाँ, अपडेट भेजें' : 'Yes, Send Updates' },
      { id: 'gss27_exam_updates_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildNodeB1ReasonMessage(
  lang: GssResolvedLanguage,
  overrides?: ScriptOverrides,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body: pickText(
      lang,
      'जी, कोई बात नहीं।\nक्या आप अपने बच्चे को सैनिक स्कूल की परीक्षा दिलाना चाहते थे, लेकिन फॉर्म नहीं भर पाए, या इस वर्ष सैनिक स्कूल में एडमिशन लेने का विचार नहीं है?',
      'Understood.\nDid you want your child to appear for the Sainik School examination but could not complete the application, or are you not considering Sainik School admission this year?',
      'node_b1_body',
      overrides,
    ),
    buttons: [
      { id: 'gss27_missed_form', title: lang === 'hi' ? 'फॉर्म नहीं भर पाए' : 'Missed Application' },
      { id: 'gss27_no_admission', title: lang === 'hi' ? 'एडमिशन नहीं चाहिए' : 'Not Interested' },
      { id: 'gss27_considering', title: lang === 'hi' ? 'अभी सोच रहे हैं' : 'Still Considering' },
    ],
  };
}

export function buildNodeB3OpenMessage(args: {
  lang: GssResolvedLanguage;
  verifiedDeadline: string;
  lateFee: number;
  lateFeeApplicable: boolean;
}): GssOutboundMessage {
  const { lang, verifiedDeadline, lateFee, lateFeeApplicable } = args;
  const hiLateLine = lateFeeApplicable
    ? ` लेट फीस लागू होने पर अतिरिक्त शुल्क ₹${lateFee} है।`
    : '';
  const enLateLine = lateFeeApplicable
    ? ` An additional late fee of ₹${lateFee} applies during the late registration period.`
    : '';

  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? `अभी आपके बच्चे के पास सैनिक स्कूल प्रवेश परीक्षा का फॉर्म भरने का अवसर है।\nNTA की वर्तमान जानकारी के अनुसार अंतिम तारीख ${verifiedDeadline} है।${hiLateLine}\nक्या आपको फॉर्म भरने में सहायता चाहिए?`
        : `Your child may still have an opportunity to apply for the Sainik School Entrance Examination.\nAccording to the current NTA schedule, the application deadline is ${verifiedDeadline}.${enLateLine}\nWould you like assistance with the application?`,
    buttons: [
      { id: 'gss27_app_link', title: lang === 'hi' ? 'आवेदन लिंक' : 'Application Link' },
      { id: 'gss27_app_help', title: lang === 'hi' ? 'सहायता चाहिए' : 'Need Help' },
      { id: 'gss27_app_help_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildNodeB4ClosedMessage(
  lang: GssResolvedLanguage,
  overrides?: ScriptOverrides,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body: pickText(
      lang,
      'जी, फिलहाल सैनिक स्कूल की प्रवेश परीक्षा के लिए नया फॉर्म भरने की अंतिम तारीख निकल चुकी है।\nअगर NTA की ओर से दोबारा आवेदन करने का अवसर दिया जाता है, तो क्या आप चाहेंगे कि हम आपको इसकी जानकारी दें?',
      'The current application window for the Sainik School Entrance Examination has closed.\nWould you like us to inform you if NTA officially reopens the application window?',
      'node_b4_body',
      overrides,
    ),
    buttons: [
      { id: 'gss27_reopen_yes', title: lang === 'hi' ? 'हाँ, जानकारी दें' : 'Yes, Inform Me' },
      { id: 'gss27_reopen_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildNodeB5NotInterestedList(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'list',
    body:
      lang === 'hi'
        ? 'जी, कोई बात नहीं। अगर आप बताना चाहें, तो क्या कोई विशेष कारण है कि इस बार आपका बच्चा सैनिक स्कूल की परीक्षा नहीं दे रहा है?'
        : 'Understood, no problem at all. If you would like to share, is there any specific reason your child is not appearing for the Sainik School exam this year?',
    buttonLabel: lang === 'hi' ? 'कारण चुनें' : 'Select Reason',
    sections: [
      {
        title: lang === 'hi' ? 'वैकल्पिक कारण' : 'Optional Reasons',
        rows: [
          { id: 'b5_satisfied', title: lang === 'hi' ? 'वर्तमान स्कूल से संतुष्ट' : 'Happy with current school' },
          { id: 'b5_no_interest', title: lang === 'hi' ? 'बच्चे की रुचि नहीं है' : 'Child not interested' },
          { id: 'b5_high_fees', title: lang === 'hi' ? 'फीस ज्यादा है' : 'Fees seem high' },
          { id: 'b5_no_hostel', title: lang === 'hi' ? 'हॉस्टल नहीं चाहते' : 'Do not prefer hostel' },
          { id: 'b5_missed_form', title: lang === 'hi' ? 'फॉर्म नहीं भर पाए' : 'Could not fill form' },
          { id: 'b5_already_sainik', title: lang === 'hi' ? 'पहले से सैनिक स्कूल में' : 'Already in Sainik School' },
          { id: 'b5_other', title: lang === 'hi' ? 'अन्य कारण' : 'Other reason' },
          { id: 'b5_decline_reason', title: lang === 'hi' ? 'नहीं बताना चाहते' : 'Prefer not to say' },
        ],
      },
    ],
  };
}

export function buildNodeC1AwarenessMessage(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'क्या आपको गोकुलदास सैनिक स्कूल, खरगोन के बारे में जानकारी है?'
        : 'Have you heard about Gokuldas Sainik School, Khargone?',
    buttons: [
      { id: 'gss27_aware_yes', title: lang === 'hi' ? 'हाँ, जानकारी है' : 'Yes, I Know' },
      { id: 'gss27_aware_little', title: lang === 'hi' ? 'थोड़ी जानकारी है' : 'Know a Little' },
      { id: 'gss27_aware_no', title: lang === 'hi' ? 'जानकारी नहीं है' : "No, I Haven't" },
    ],
  };
}

export function buildNodeC2PreferenceMessage(
  lang: GssResolvedLanguage,
  introPrefix?: string,
): GssOutboundMessage {
  const q =
    lang === 'hi'
      ? 'क्या आप इस बार अपने बच्चे के एडमिशन के लिए न्यू सैनिक स्कूलों के बारे में भी विचार कर रहे हैं?'
      : "Are you also considering New Sainik Schools for your child's admission this year?";
  return {
    kind: 'buttons',
    body: introPrefix ? `${introPrefix}\n\n${q}` : q,
    buttons: [
      { id: 'gss27_new_school_yes', title: lang === 'hi' ? 'हाँ, विचार कर रहे' : 'Yes, Considering' },
      { id: 'gss27_old_school_only', title: lang === 'hi' ? 'सिर्फ पुराने स्कूल' : 'Old Schools Only' },
      { id: 'gss27_school_undecided', title: lang === 'hi' ? 'अभी तय नहीं है' : 'Not Decided' },
    ],
  };
}

export function buildNodeC3InterestMessage(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'क्या आप अपने बच्चे के एडमिशन के लिए गोकुलदास सैनिक स्कूल के बारे में और जानकारी लेना चाहेंगे?'
        : 'Would you like to learn more about Gokuldas Sainik School as an admission option for your child?',
    buttons: [
      { id: 'gss27_gss_yes', title: lang === 'hi' ? 'हाँ, जानकारी दें' : 'Yes, Tell Me More' },
      { id: 'gss27_gss_undecided', title: lang === 'hi' ? 'अभी तय नहीं है' : 'Not Decided' },
      { id: 'gss27_gss_no', title: lang === 'hi' ? 'रुचि नहीं है' : 'Not Interested' },
    ],
  };
}

export function buildNodeD1TraditionalObjection(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'जी, मैं आपकी बात समझ सकती हूँ। पुराने सैनिक स्कूलों की एक लंबी परंपरा और पहचान है।\nलेकिन अगर किसी कारण से आपके बच्चे का एडमिशन पुराने सैनिक स्कूल में नहीं हो पाता है, तो क्या आपने किसी न्यू सैनिक स्कूल को भी एक विकल्प के रूप में सोचा है?'
        : 'I understand your preference. Traditional Sainik Schools have a long-established reputation and legacy.\nHowever, if your child is unable to secure admission to a traditional Sainik School, have you considered any New Sainik Schools as an alternative?',
    buttons: [
      { id: 'gss27_alt_yes', title: lang === 'hi' ? 'हाँ, सोचा है' : 'Yes, I Have' },
      { id: 'gss27_alt_not_yet', title: lang === 'hi' ? 'अभी नहीं सोचा' : 'Not Yet' },
      { id: 'gss27_alt_no', title: lang === 'hi' ? 'रुचि नहीं है' : 'Not Interested' },
    ],
  };
}

export function buildNodeD2OfferIntro(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'जी, ऐसे में आप एक बार गोकुलदास सैनिक स्कूल के बारे में भी जानकारी ले सकते हैं।\nहमारे स्कूल की कुछ खास बातें हैं, जो आपको अपने बच्चे के लिए स्कूल का सही विकल्प चुनने में मदद कर सकती हैं।\nक्या मैं आपको हमारे स्कूल के बारे में थोड़ा बताऊँ?'
        : 'In that case, you may consider exploring Gokuldas Sainik School as an option.\nOur school has key strengths that can help you evaluate the right choice for your child.\nMay I share a brief overview about our school?',
    buttons: [
      { id: 'gss27_d2_tell_me', title: lang === 'hi' ? 'हाँ, बताइए' : 'Yes, Tell Me' },
      { id: 'gss27_d2_videos', title: lang === 'hi' ? 'स्कूल की वीडियो' : 'School Videos' },
      { id: 'gss27_d2_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildNodeD4FirmRefusal(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'जी, ठीक है। अगर आप बताना चाहें, तो क्या न्यू सैनिक स्कूलों को लेकर आपके मन में कोई विशेष सवाल या चिंता है?'
        : 'Understood, completely fine. If you would like to share, is there any particular question or concern you have about New Sainik Schools?',
    buttons: [
      { id: 'gss27_d4_concern', title: lang === 'hi' ? 'कारण बताना है' : 'Share Concern' },
      { id: 'gss27_d4_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildNodeE1Leadership(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'गोकुलदास सैनिक स्कूल की एक महत्वपूर्ण विशेषता इसका अनुभवी नेतृत्व है।\nहमारे प्रिंसिपल ने अपने करियर की शुरुआत RIMC, देहरादून से की थी, जो भारत के प्रतिष्ठित मिलिट्री शिक्षण संस्थानों में से एक है।\nवे राष्ट्रीय मिलिट्री स्कूल, अजमेर के प्रिंसिपल भी रह चुके हैं।\nइसके साथ ही हमारे एक डायरेक्टर IIT से पढ़े हुए हैं।'
        : "One of the important strengths of Gokuldas Sainik School is its experienced leadership.\nOur Principal began his career at RIMC, Dehradun, one of India's respected military educational institutions, and has also served as Principal of Rashtriya Military School, Ajmer.\nOne of our Directors is also an IIT alumnus.",
    buttons: [
      { id: 'gss27_our_strengths', title: lang === 'hi' ? 'हमारी विशेषताएँ' : 'Our Strengths' },
      { id: 'gss27_explore_school', title: lang === 'hi' ? 'स्कूल देखें' : 'Explore School' },
      { id: 'gss27_talk_senior', title: lang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
    ],
  };
}

export function buildNodeE2CoreStrengths(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'हमारे स्कूल में अच्छी पढ़ाई और अनुशासन के साथ तीन महत्वपूर्ण क्षेत्रों पर विशेष ध्यान दिया जाता है:\n\n1. English Communication — बच्चे इंग्लिश में आत्मविश्वास के साथ बातचीत कर सकें और अपनी बात प्रभावी तरीके से रख सकें।\n2. Personality Development — बच्चों में आत्मविश्वास, लीडरशिप, अनुशासन और निर्णय लेने की क्षमता विकसित हो।\n3. Competitive Exam Preparation — बच्चे भविष्य में NDA और अन्य प्रतियोगी परीक्षाओं के लिए बेहतर तैयारी कर सकें।\n\nहमारा उद्देश्य बच्चों को केवल परीक्षा के लिए नहीं, बल्कि उनके भविष्य के लिए तैयार करना है।'
        : 'Alongside academics and discipline, our school places special emphasis on three important areas:\n\n1. English Communication — Helping students communicate confidently and express themselves effectively.\n2. Personality Development — Developing confidence, leadership, discipline and decision-making skills.\n3. Competitive Exam Preparation — Building a strong foundation for future competitive examinations, including NDA.\n\nOur aim is to prepare children not only for examinations but also for their future.',
    buttons: [
      { id: 'gss27_explore_school', title: lang === 'hi' ? 'स्कूल देखें' : 'Explore School' },
      { id: 'gss27_fees_details', title: lang === 'hi' ? 'फीस की जानकारी' : 'Fees Details' },
      { id: 'gss27_talk_senior', title: lang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
    ],
  };
}

export function buildNodeE3PrioritiesList(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'list',
    body:
      lang === 'hi'
        ? 'आप अपने बच्चे के लिए स्कूल चुनते समय सबसे ज्यादा किस बात पर ध्यान देते हैं?'
        : "What do you prioritize most when choosing a school for your child?",
    buttonLabel: lang === 'hi' ? 'प्राथमिकता चुनें' : 'Select Priority',
    sections: [
      {
        title: lang === 'hi' ? 'शैक्षणिक प्राथमिकताएँ' : 'Educational Priorities',
        rows: [
          { id: 'prio_academics', title: lang === 'hi' ? 'अच्छी पढ़ाई' : 'Strong Academics' },
          { id: 'prio_nda', title: lang === 'hi' ? 'NDA की तैयारी' : 'NDA Preparation' },
          { id: 'prio_english', title: lang === 'hi' ? 'इंग्लिश कम्युनिकेशन' : 'English Communication' },
          { id: 'prio_personality', title: lang === 'hi' ? 'पर्सनैलिटी डेवलपमेंट' : 'Personality Development' },
          { id: 'prio_discipline', title: lang === 'hi' ? 'अनुशासन' : 'Discipline' },
          { id: 'prio_sports', title: lang === 'hi' ? 'खेलकूद' : 'Sports' },
          { id: 'prio_hostel', title: lang === 'hi' ? 'हॉस्टल और सुरक्षा' : 'Hostel & Safety' },
          { id: 'prio_fees', title: lang === 'hi' ? 'फीस और स्कॉलरशिप' : 'Fees & Scholarship' },
          { id: 'prio_other', title: lang === 'hi' ? 'अन्य' : 'Other' },
        ],
      },
    ],
  };
}

export function buildSocietySchoolSelector(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'नमस्कार! 🙏\n*गोकुलदास एजुकेशन सोसाइटी, खरगोन* में आपका स्वागत है।\n\nकृपया चुनें आप किस स्कूल के बारे में जानकारी चाहते हैं:\n1️⃣ गोकुलदास पब्लिक स्कूल (GPS)\n2️⃣ गोकुलदास सैनिक स्कूल (GSS)'
        : 'Hello! 🙏\nWelcome to *Gokuldas Education Society, Khargone*.\n\nPlease choose which school you would like to enquire about:\n1️⃣ Gokuldas Public School (GPS)\n2️⃣ Gokuldas Sainik School (GSS)',
    buttons: [
      {
        id: 'ges_school_gps',
        title: lang === 'hi' ? 'गोकुलदास पब्लिक' : 'Gokuldas Public',
      },
      {
        id: 'ges_school_gss',
        title: lang === 'hi' ? 'गोकुलदास सैनिक' : 'Gokuldas Sainik',
      },
    ],
  };
}

export function buildGpsMainMenu(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'list',
    body:
      lang === 'hi'
        ? 'आप *गोकुलदास पब्लिक स्कूल, खरगोन* के बारे में क्या जानना चाहेंगे?'
        : 'What would you like to know about *Gokuldas Public School, Khargone*?',
    buttonLabel: lang === 'hi' ? 'GPS जानकारी' : 'Explore GPS',
    sections: [
      {
        title: lang === 'hi' ? 'गोकुलदास पब्लिक स्कूल' : 'Gokuldas Public School',
        rows: [
          { id: 'gps_about', title: lang === 'hi' ? 'स्कूल के बारे में' : 'About GPS' },
          { id: 'gps_admission', title: lang === 'hi' ? 'एडमिशन जानकारी' : 'Admission Enquiry' },
          { id: 'gps_leadership', title: lang === 'hi' ? 'प्रिंसिपल और नेतृत्व' : 'Principal & Leadership' },
          { id: 'gps_fees', title: lang === 'hi' ? 'फीस की जानकारी' : 'Fee Details' },
          { id: 'gps_visit', title: lang === 'hi' ? 'कैंपस विज़िट' : 'Campus Visit' },
          { id: 'gps_senior', title: lang === 'hi' ? 'सीनियर से बात करें' : 'Talk to Counsellor' },
          { id: 'ges_choose_school', title: lang === 'hi' ? 'स्कूल बदलें' : 'Switch School' },
        ],
      },
    ],
  };
}

export function buildGpsPostMenuButtons(
  lang: GssResolvedLanguage,
  body: string,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body,
    buttons: [
      { id: 'ges_school_gps', title: lang === 'hi' ? 'GPS मेनू' : 'GPS Menu' },
      { id: 'gps_senior', title: lang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
      { id: 'ges_choose_school', title: lang === 'hi' ? 'स्कूल बदलें' : 'Switch School' },
    ],
  };
}

export function buildFlowFMainMenu(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'list',
    body:
      lang === 'hi'
        ? 'आप गोकुलदास सैनिक स्कूल के बारे में क्या जानना चाहेंगे?'
        : 'What would you like to know about Gokuldas Sainik School?',
    buttonLabel: lang === 'hi' ? 'स्कूल की जानकारी' : 'Explore Our School',
    sections: [
      {
        title: lang === 'hi' ? 'गोकुलदास सैनिक स्कूल' : 'Gokuldas Sainik School',
        rows: [
          { id: 'gss_about', title: lang === 'hi' ? 'स्कूल के बारे में' : 'About Our School' },
          { id: 'gss_leadership', title: lang === 'hi' ? 'प्रिंसिपल और मैनेजमेंट' : 'School Leadership' },
          { id: 'gss_english', title: lang === 'hi' ? 'इंग्लिश कम्युनिकेशन' : 'English Communication' },
          { id: 'gss_nda', title: lang === 'hi' ? 'NDA और प्रतियोगी परीक्षा' : 'NDA & Competitive Exams' },
          { id: 'gss_personality', title: lang === 'hi' ? 'पर्सनैलिटी डेवलपमेंट' : 'Personality Development' },
          { id: 'gss_hostel', title: lang === 'hi' ? 'हॉस्टल और सुरक्षा' : 'Hostel & Safety' },
          { id: 'gss_sports', title: lang === 'hi' ? 'खेलकूद और सुविधाएँ' : 'Sports & Facilities' },
          { id: 'gss_fees', title: lang === 'hi' ? 'फीस और स्कॉलरशिप' : 'Fees & Scholarships' },
          { id: 'gss_media', title: lang === 'hi' ? 'वीडियो और प्रॉस्पेक्टस' : 'Videos & Prospectus' },
          { id: 'gss_senior', title: lang === 'hi' ? 'सीनियर से बात करें' : 'Talk to Counsellor' },
        ],
      },
    ],
  };
}

export function buildPostMenuButtons(
  lang: GssResolvedLanguage,
  body: string,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body,
    buttons: [
      { id: 'gss27_explore_school', title: lang === 'hi' ? 'मुख्य मेनू' : 'Main Menu' },
      { id: 'gss27_school_videos', title: lang === 'hi' ? 'अन्य जानकारी' : 'More Details' },
      { id: 'gss27_talk_senior', title: lang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
    ],
  };
}

export function buildFlowHMediaList(
  lang: GssResolvedLanguage,
  assets: GssMediaAsset[],
): GssOutboundMessage {
  const rows =
    assets.length > 0
      ? assets.slice(0, 9).map((a) => ({
          id: a.assetKey,
          title: clampListTitle(lang === 'hi' ? a.titleHi : a.titleEn),
          description:
            a.approvalStatus === 'approved' && (a.approvedUrl || a.mediaId)
              ? lang === 'hi'
                ? 'उपलब्ध'
                : 'Available'
              : lang === 'hi'
                ? 'काउंसलर से अनुरोध करें'
                : 'Request via counsellor',
        }))
      : [];

  rows.push({
    id: 'gss27_explore_school',
    title: lang === 'hi' ? 'मुख्य मेनू' : 'Main Menu',
    description: lang === 'hi' ? 'स्कूल जानकारी मेनू' : 'Return to School Menu',
  });

  return {
    kind: 'list',
    body:
      lang === 'hi'
        ? 'आप हमारे स्कूल की कौन-सी जानकारी देखना चाहेंगे?'
        : 'Which information about our school would you like to view?',
    buttonLabel: lang === 'hi' ? 'सामग्री देखें' : 'View Material',
    sections: [
      {
        title: lang === 'hi' ? 'मीडिया व प्रॉस्पेक्टस' : 'Media & Prospectus',
        rows,
      },
    ],
  };
}

export function buildSchoolUpdatesConsentMessage(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'क्या आप भविष्य में भी गोकुलदास सैनिक स्कूल के एडमिशन, सुविधाओं और अन्य कार्यक्रमों की जानकारी WhatsApp पर प्राप्त करना चाहेंगे?'
        : 'Would you also like to receive future updates about Gokuldas Sainik School admissions, facilities and events on WhatsApp?',
    buttons: [
      { id: 'gss27_school_updates_yes', title: lang === 'hi' ? 'हाँ, जानकारी भेजें' : 'Yes, Send Updates' },
      { id: 'gss27_school_updates_no', title: lang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
    ],
  };
}

export function buildFlowISeniorCounsellor(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'क्या मैं आपकी बात हमारे किसी सीनियर एडमिशन काउंसलर से करवा दूँ?\nवे आपको हमारे स्कूल के बारे में विस्तार से बता पाएँगे और आपके सभी सवालों के जवाब दे पाएँगे।'
        : 'May I connect you with one of our senior admissions counsellors?\nThey can explain everything about our school in detail and answer all your questions.',
    buttons: [
      { id: 'gss27_chat_now', title: lang === 'hi' ? 'अभी बात करें' : 'Chat Now' },
      { id: 'gss27_request_callback', title: lang === 'hi' ? 'कॉल करवाएँ' : 'Request Callback' },
      { id: 'gss27_later', title: lang === 'hi' ? 'बाद में' : 'Maybe Later' },
    ],
  };
}

export function buildCallbackDayMessage(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'आपसे बात करने के लिए कौन-सा समय सुविधाजनक रहेगा? आप चाहें तो दिन व समय टाइप भी कर सकते हैं (जैसे "कल सुबह 10 बजे")।'
        : 'Which day works best for a callback? You may also type a preferred date and time directly (for example, "Tomorrow at 5 PM").',
    buttons: [
      { id: 'gss27_cb_today', title: lang === 'hi' ? 'आज' : 'Today' },
      { id: 'gss27_cb_tomorrow', title: lang === 'hi' ? 'कल' : 'Tomorrow' },
      { id: 'gss27_cb_other', title: lang === 'hi' ? 'अन्य दिन' : 'Another Day' },
    ],
  };
}

export function buildCallbackSlotMessage(
  lang: GssResolvedLanguage,
  dayLabel: string,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? `${dayLabel} किस समय कॉल करना सुविधाजनक रहेगा?`
        : `What time works best on ${dayLabel}?`,
    buttons: [
      { id: 'gss27_slot_morning', title: lang === 'hi' ? 'सुबह' : 'Morning' },
      { id: 'gss27_slot_afternoon', title: lang === 'hi' ? 'दोपहर' : 'Afternoon' },
      { id: 'gss27_slot_evening', title: lang === 'hi' ? 'शाम' : 'Evening' },
    ],
  };
}

export function buildFlowJCampusVisit(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'क्या आप गोकुलदास सैनिक स्कूल का कैंपस देखना चाहेंगे?'
        : 'Would you like to visit the Gokuldas Sainik School campus?',
    buttons: [
      { id: 'gss27_visit_yes', title: lang === 'hi' ? 'हाँ, कैंपस देखना है' : 'Yes, Visit Campus' },
      { id: 'gss27_visit_video', title: lang === 'hi' ? 'पहले वीडियो देखें' : 'Watch Video First' },
      { id: 'gss27_visit_later', title: lang === 'hi' ? 'बाद में' : 'Maybe Later' },
    ],
  };
}

export function buildG1FeesObjection(
  lang: GssResolvedLanguage,
  verifiedFees?: GssKnowledgeEntry | null,
): GssOutboundMessage {
  if (verifiedFees && verifiedFees.approvalStatus === 'approved') {
    const content = lang === 'hi' ? verifiedFees.contentHi : verifiedFees.contentEn;
    return buildPostMenuButtons(
      lang,
      lang === 'hi'
        ? `कक्षा 9वीं (2027–28) की सत्यापित फीस जानकारी:\n${content}\n\nयदि आप स्कॉलरशिप या विस्तृत जानकारी चाहते हैं, तो हमारे सीनियर काउंसलर आपकी सहायता कर सकते हैं।`
        : `Verified Class 9 (2027-28) fee details:\n${content}\n\nOur senior counsellor can also guide you on scholarships or payment plans.`,
    );
  }

  return {
    kind: 'buttons',
    body:
      lang === 'hi'
        ? 'जी, मैं समझ सकती हूँ कि बच्चे की पढ़ाई में फीस एक महत्वपूर्ण विषय है।\nक्या आपको गोकुलदास सैनिक स्कूल की फीस की जानकारी है, या आपको सामान्य तौर पर न्यू सैनिक स्कूलों की फीस अधिक लगती है?'
        : "I understand that school fees are an important consideration for your child's education.\nHave you seen Gokuldas Sainik School's fee details, or do New Sainik School fees in general feel high?",
    buttons: [
      { id: 'gss27_fees_high', title: lang === 'hi' ? 'फीस ज्यादा है' : 'Fees Are High' },
      { id: 'gss27_fees_unknown', title: lang === 'hi' ? 'फीस पता नहीं है' : "Don't Know Fees" },
      { id: 'gss27_scholarship_req', title: lang === 'hi' ? 'स्कॉलरशिप चाहिए' : 'Need Scholarship' },
    ],
  };
}

export function buildG6HostelConcernsList(
  lang: GssResolvedLanguage,
): GssOutboundMessage {
  return {
    kind: 'list',
    body:
      lang === 'hi'
        ? 'जी, बच्चे को घर से दूर भेजना माता-पिता के लिए एक बड़ा निर्णय होता है।\nआपकी चिंता मुख्य रूप से किस बारे में है?'
        : 'Sending a child away from home is indeed a big decision for parents.\nWhat is your primary concern regarding hostel life?',
    buttonLabel: lang === 'hi' ? 'चिंता चुनें' : 'Select Concern',
    sections: [
      {
        title: lang === 'hi' ? 'हॉस्टल व सुरक्षा विषय' : 'Hostel & Welfare Topics',
        rows: [
          { id: 'hostel_safety', title: lang === 'hi' ? 'बच्चे की सुरक्षा' : 'Child Safety' },
          { id: 'hostel_facilities', title: lang === 'hi' ? 'हॉस्टल की सुविधाएँ' : 'Hostel Facilities' },
          { id: 'hostel_food', title: lang === 'hi' ? 'खाना और मेस' : 'Food & Mess' },
          { id: 'hostel_medical', title: lang === 'hi' ? 'मेडिकल सुविधाएँ' : 'Medical Support' },
          { id: 'hostel_visits', title: lang === 'hi' ? 'बच्चों से मिलने की व्यवस्था' : 'Parent Visiting Rules' },
          { id: 'hostel_routine', title: lang === 'hi' ? 'दैनिक दिनचर्या' : 'Daily Routine' },
          { id: 'hostel_homesick', title: lang === 'hi' ? 'घर से दूर रहना' : 'Staying Away From Home' },
          { id: 'hostel_other', title: lang === 'hi' ? 'अन्य' : 'Other' },
        ],
      },
    ],
  };
}

export function buildConversationSummary(state: GssConversationState): string {
  const parts: string[] = [];
  parts.push(
    `Application: ${state.applicationStatus} | Exam participation: ${state.examAppearanceStatus}.`,
  );
  parts.push(`Preferred language: ${state.preferredLanguage}.`);
  if (state.preferredSchoolType !== 'unknown') {
    parts.push(`School preference: ${state.preferredSchoolType}.`);
  }
  if (state.shortlistedSchools.length > 0) {
    parts.push(`Shortlisted schools: ${state.shortlistedSchools.join(', ')}.`);
  }
  if (state.primaryObjection) {
    parts.push(`Primary concern/objection: ${state.primaryObjection}.`);
  }
  parts.push(`Current GSS interest: ${state.currentGssInterest} (Lead: ${state.leadCategory}, score ${state.leadScore}/100).`);
  if (state.parentPriorities.length > 0) {
    parts.push(`Priorities: ${state.parentPriorities.join(', ')}.`);
  }
  if (state.callbackRequested) {
    parts.push(
      `Callback requested (${state.callbackStatus ?? 'pending'}) for ${state.callbackDate ?? 'TBD'} ${state.callbackTime ?? ''}.`,
    );
  }
  if (state.campusVisitRequested) {
    parts.push(`Campus visit requested (${state.campusVisitStatus ?? 'pending'}).`);
  }
  return parts.join(' ');
}
