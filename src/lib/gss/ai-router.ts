import type { AiConfig } from '@/lib/ai/types';
import { generateReply } from '@/lib/ai/generate';
import {
  GSS_CORE_SYSTEM_PROMPT,
  GSS_KNOWLEDGE_SEED,
  GSS_MEDIA_ASSETS_SEED,
} from './constants';
import {
  evaluateGssDeadline,
  getIstDateIso,
  addDaysIst,
  parseCallbackDateTimeIst,
  formatReadableDate,
} from './deadlines';
import {
  containsSensitiveCredentialOrPii,
  detectGssLanguage,
  isChildChattingMessage,
  isGlobalOptOutCommand,
  isPromptInjectionAttempt,
  isWrongNumberMessage,
  resolveOutputLanguage,
} from './language';
import { applyScoringAction, recomputeLeadCategory } from './scoring';
import {
  buildCallbackDayMessage,
  buildCallbackSlotMessage,
  buildConversationSummary,
  buildFlowFMainMenu,
  buildFlowHMediaList,
  buildFlowISeniorCounsellor,
  buildFlowJCampusVisit,
  buildG1FeesObjection,
  buildG6HostelConcernsList,
  buildGpsMainMenu,
  buildGpsPostMenuButtons,
  buildNodeA1Message,
  buildNodeA2Message,
  buildNodeA3ExamList,
  buildNodeA4ExamUpdatesConsent,
  buildNodeB1ReasonMessage,
  buildNodeB3OpenMessage,
  buildNodeB4ClosedMessage,
  buildNodeB5NotInterestedList,
  buildNodeC1AwarenessMessage,
  buildNodeC2PreferenceMessage,
  buildNodeC3InterestMessage,
  buildNodeD1TraditionalObjection,
  buildNodeD2OfferIntro,
  buildNodeD4FirmRefusal,
  buildNodeE1Leadership,
  buildNodeE2CoreStrengths,
  buildNodeE3PrioritiesList,
  buildPostExamInfoButtons,
  buildPostMenuButtons,
  buildSchoolUpdatesConsentMessage,
  buildSocietySchoolSelector,
  type ScriptOverrides,
} from './scripts';
import type {
  GssConversationState,
  GssExamConfig,
  GssIntent,
  GssKnowledgeEntry,
  GssMediaAsset,
  GssOutboundMessage,
  GssResolvedLanguage,
  GssTurnOutcome,
} from './types';

export function createInitialGssState(
  accountId: string,
  contactId: string,
  conversationId: string | null = null,
): GssConversationState {
  return {
    accountId,
    contactId,
    conversationId,
    preferredLanguage: 'unknown',
    currentModule: '00_initial_template',
    currentFlowNode: 'awaiting_response',
    mode: 'bot',
    campaignMember: false,
    lastTemplateWamid: null,
    lastTemplateName: null,
    applicationStatus: 'unknown',
    examAppearanceStatus: 'unknown',
    applicationPaymentStatus: 'unknown',
    missedDeadline: null,
    reasonNotAppearing: null,
    applicationAssistanceRequired: false,
    applicationConfirmedAt: null,
    parentName: null,
    parentCity: null,
    preferredSchoolType: 'unknown',
    shortlistedSchools: [],
    schoolAwareness: 'unknown',
    initialGssInterest: 'unknown',
    currentGssInterest: 'unknown',
    parentPriorities: [],
    primaryObjection: null,
    secondaryObjection: null,
    effectiveSellingPoint: null,
    examUpdatesConsent: 'unknown',
    examUpdatesConsentAt: null,
    schoolUpdatesConsent: 'unknown',
    schoolUpdatesConsentAt: null,
    reopeningUpdatesConsent: 'unknown',
    callbackConsent: false,
    marketingOptInStatus: 'unknown',
    marketingOptInSource: null,
    marketingOptInAt: null,
    doNotContact: false,
    leadCategory: 'unknown',
    leadScore: 0,
    scoredActions: [],
    admissionStage: 'Database imported',
    callbackRequested: false,
    callbackDate: null,
    callbackTime: null,
    callbackStatus: null,
    assignedCounsellor: null,
    campusVisitRequested: false,
    campusVisitStatus: null,
    conversationSummary: null,
    unknownStreak: 0,
    lastInboundWamid: null,
    historyJson: [],
    lastConversationAt: null,
  };
}

const KNOWN_GSS_PAYLOADS = new Set<string>([
  'gss27_applied_hi',
  'gss27_not_applied_hi',
  'gss27_applied_en',
  'gss27_not_applied_en',
  'gss27_applied_bilingual',
  'gss27_not_applied_bilingual',
  'gss27_exam_yes',
  'gss27_exam_unsure',
  'gss27_exam_no',
  'gss27_exam_info_yes',
  'gss27_exam_info_later',
  'gss27_exam_info_no',
  'exam_schedule',
  'exam_syllabus',
  'exam_pattern',
  'previous_papers',
  'admit_card',
  'eligibility',
  'counselling',
  'all_exam_info',
  'main_menu',
  'gss27_more_exam_info',
  'gss27_go_exam_updates',
  'gss27_go_about_school',
  'gss27_exam_updates_yes',
  'gss27_exam_updates_no',
  'gss27_missed_form',
  'gss27_no_admission',
  'gss27_considering',
  'gss27_app_link',
  'gss27_app_help',
  'gss27_app_help_no',
  'gss27_reopen_yes',
  'gss27_reopen_no',
  'b5_satisfied',
  'b5_no_interest',
  'b5_high_fees',
  'b5_no_hostel',
  'b5_missed_form',
  'b5_already_sainik',
  'b5_other',
  'b5_decline_reason',
  'gss27_aware_yes',
  'gss27_aware_little',
  'gss27_aware_no',
  'gss27_new_school_yes',
  'gss27_old_school_only',
  'gss27_school_undecided',
  'gss27_gss_yes',
  'gss27_gss_undecided',
  'gss27_gss_no',
  'gss27_alt_yes',
  'gss27_alt_not_yet',
  'gss27_alt_no',
  'gss27_d2_tell_me',
  'gss27_d2_videos',
  'gss27_d2_no',
  'gss27_d4_concern',
  'gss27_d4_no',
  'gss27_our_strengths',
  'gss27_about_principal',
  'gss27_talk_senior',
  'gss27_explore_school',
  'gss27_fees_details',
  'gss_about',
  'gss_leadership',
  'gss_english',
  'gss_nda',
  'gss_personality',
  'gss_hostel',
  'gss_sports',
  'gss_fees',
  'gss_media',
  'gss_senior',
  'prio_academics',
  'prio_nda',
  'prio_english',
  'prio_personality',
  'prio_discipline',
  'prio_sports',
  'prio_hostel',
  'prio_fees',
  'prio_other',
  'gss27_fees_high',
  'gss27_fees_unknown',
  'gss27_scholarship_req',
  'gss27_more_details',
  'gss27_school_videos',
  'hostel_safety',
  'hostel_facilities',
  'hostel_food',
  'hostel_medical',
  'hostel_visits',
  'hostel_routine',
  'hostel_homesick',
  'hostel_other',
  'media_intro_video',
  'media_principal',
  'media_campus_tour',
  'media_english',
  'media_nda',
  'media_sports',
  'media_hostel',
  'media_prospectus',
  'media_fees',
  'gss27_school_updates_yes',
  'gss27_school_updates_no',
  'gss27_chat_now',
  'gss27_request_callback',
  'gss27_later',
  'gss27_cb_today',
  'gss27_cb_tomorrow',
  'gss27_cb_other',
  'gss27_slot_morning',
  'gss27_slot_afternoon',
  'gss27_slot_evening',
  'gss27_visit_yes',
  'gss27_visit_video',
  'gss27_visit_later',
  'ges_choose_school',
  'ges_school_gps',
  'ges_school_gss',
  'gps_about',
  'gps_admission',
  'gps_leadership',
  'gps_fees',
  'gps_visit',
  'gps_senior',
]);

const LABEL_TO_PAYLOAD: Record<string, string> = {
  'हाँ, भरा है': 'gss27_applied_hi',
  'नहीं, नहीं भरा है': 'gss27_not_applied_hi',
  'yes, applied': 'gss27_applied_en',
  'no, not applied': 'gss27_not_applied_en',
  'हाँ / yes, applied': 'gss27_applied_bilingual',
  'नहीं / not applied': 'gss27_not_applied_bilingual',
  'गोकुलदास पब्लिक': 'ges_school_gps',
  'gokuldas public': 'ges_school_gps',
  'गोकुलदास सैनिक': 'ges_school_gss',
  'gokuldas sainik': 'ges_school_gss',
};

export function normalizePayload(
  payloadId?: string | null,
  text?: string | null,
): string | null {
  if (payloadId && KNOWN_GSS_PAYLOADS.has(payloadId)) {
    return payloadId;
  }
  const cleanText = (text ?? '').trim();
  const mapped = LABEL_TO_PAYLOAD[cleanText.toLowerCase()] ?? LABEL_TO_PAYLOAD[cleanText];
  if (mapped) return mapped;
  return null;
}

export function shouldRouteInboundToGss(args: {
  state: GssConversationState | null;
  text: string;
  payloadId?: string | null;
  contextTemplateName?: string | null;
}): boolean {
  const { state, text, payloadId, contextTemplateName } = args;
  const knownPayload = normalizePayload(payloadId, text);
  if (knownPayload) return true;
  if (contextTemplateName === 'gss_aissee_2027_application_status_v1') return true;
  if (contextTemplateName === 'gss_aissee_2027_application_status_v1_2btn') return true;
  if (state?.campaignMember) return true;

  const lower = text.trim().toLowerCase();
  if (/^(hi|hello|namaste|नमस्ते|नमस्कार|hey)$/.test(lower)) {
    return true;
  }
  return (
    /aissee|sainik school|सैनिक स्कूल|गोकुलदास|gokuldas|new sainik|old sainik|form bhar|exam 2027|class 9 admission/i.test(
      lower,
    ) ||
    /गोकुलदास|सैनिक स्कूल|फॉर्म भर/.test(text)
  );
}

export function classifyFreeTextDeterministic(
  text: string,
  state: GssConversationState,
): GssIntent {
  const t = text.trim();
  const lower = t.toLowerCase();

  if (isWrongNumberMessage(t)) return 'wrong_number';
  if (isGlobalOptOutCommand(t)) return 'stop';
  if (isChildChattingMessage(t)) return 'child_chatting';

  // Payment pending / incomplete
  if (
    /payment\s*(nahi|nhi|pending|fail|stuck|nahin)|पेमेंट (नहीं|बाकी|फेल)|fee\s*not\s*paid/i.test(
      lower,
    ) ||
    /पेमेंट नहीं हुआ|भुगतान बाकी/.test(t)
  ) {
    return 'application_payment_pending';
  }
  if (/incomplete|अधूरा|adhoora|adhura|half fill/i.test(lower)) {
    return 'application_incomplete';
  }

  // Application submitted + confirmed
  if (
    /(haan|han|yes|filled|submitted|done|bhar diya|bhardiya|bhara|भर दिया|भरा है)/i.test(
      lower,
    ) &&
    state.currentFlowNode === 'awaiting_response'
  ) {
    return 'application_submitted';
  }
  if (
    /(my (son|daughter|child) has applied|already applied|submitted.*(form|application)|form bhar diya)/i.test(
      lower,
    )
  ) {
    return 'application_submitted';
  }
  if (
    /(nahi bhara|nhi bhara|abhi tak nahi|not applied|haven't applied|did not apply|couldn't fill|missed|नहीं भरा)/i.test(
      lower,
    )
  ) {
    return 'application_not_submitted';
  }

  // Traditional vs New Sainik preference (Phase 9)
  if (
    /(हमें पुराने सैनिक स्कूल में ही|सिर्फ पुराना सैनिक|न्यू सैनिक स्कूल नहीं चाहिए)/i.test(
      t,
    ) ||
    /(only government sainik|old sainik schools? only|prefer traditional sainik|only traditional|government sainik school only)/i.test(
      lower,
    )
  ) {
    return 'traditional_school_preference';
  }

  // Specific exam info intents
  if (/(syllabus|सिलेबस|पाठ्यक्रम)/i.test(lower)) return 'syllabus';
  if (/(pattern|पैटर्न|kitne question|marks|subjects)/i.test(lower)) return 'exam_pattern';
  if (/(admit card|एडमिट कार्ड|hall ticket|pravesh patra)/i.test(lower)) return 'admit_card';
  if (/(eligib|age limit|पात्रता|umar|age criteria)/i.test(lower)) return 'eligibility';
  if (/(counselling|counseling|choice filling|काउंसलिंग)/i.test(lower)) {
    if (/senior|counsellor|talk|baat|call/i.test(lower)) return 'human_request';
    return 'counselling';
  }
  if (/(exam date|last date|deadline|schedule|कब है परीक्षा|अंतिम तिथि|tithi|tarikh)/i.test(lower)) {
    return 'exam_schedule';
  }

  // School & Conversion intents
  if (/(campus visit|visit school|कैंपस देखना|स्कूल देखना|visit campus)/i.test(lower)) {
    return 'campus_visit';
  }
  if (/(call back|callback|call me|कॉल करवा|फोन कर|call kar)/i.test(lower)) {
    return 'callback_request';
  }
  if (/(talk to|human|senior|agent|staff|sir|madam|counsellor|counselor|सीनियर से बात|काउंसलर)/i.test(lower)) {
    return 'human_request';
  }
  if (/(prospectus|brochure|pdf|प्रॉस्पेक्टस)/i.test(lower)) {
    return 'prospectus_request';
  }
  if (/(scholarship|स्कॉलरशिप|chhatravritti|discount|concession)/i.test(lower)) {
    return 'scholarship_request';
  }
  if (/(fees?|fee structure|फीस|feess|kharcha|कितनी फीस|mahanga|high)/i.test(lower)) {
    return 'fees_objection';
  }
  if (/(english|इंग्लिश|अंग्रेजी|weak english|kamzor)/i.test(lower)) {
    return 'english_concern';
  }
  if (/(nda|एनडीए|defence|army|officer)/i.test(lower)) {
    return 'nda_interest';
  }
  if (/(hostel|safety|सुरक्षा|हॉस्टल|mess|food|खाना|medical)/i.test(lower)) {
    return 'hostel_objection';
  }
  if (/(distance|far|kitni door|कहाँ है|kahan hai|location|khargone|शहर)/i.test(lower)) {
    return 'distance_objection';
  }
  if (/(new sainik.*(not real|real|fake|different)|recognition|affiliation|मान्यता)/i.test(lower)) {
    return 'new_school_objection';
  }
  if (/(academic|teachers|faculty|curriculum|पढ़ाई|study quality)/i.test(lower)) {
    return 'academic_concern';
  }
  if (/(about.*school|gokuldas|स्कूल के बारे में|जानकारी दें)/i.test(lower)) {
    return 'school_information';
  }

  // Contextual short yes/no inside active nodes
  if (
    state.currentFlowNode === 'node_a1_exam_confirm' &&
    /^(yes|haan|han|जरूर|ज़रूर|haan dega|will appear)/i.test(lower)
  ) {
    return 'exam_confirmed';
  }
  if (
    state.currentFlowNode === 'node_a1_exam_confirm' &&
    /^(no|nahi|नहीं|nahi dega|not appearing)/i.test(lower)
  ) {
    return 'exam_not_appearing';
  }
  if (
    state.currentFlowNode === 'node_a1_exam_confirm' &&
    /(unsure|not decided|shayad|soch|तय नहीं)/i.test(lower)
  ) {
    return 'exam_undecided';
  }

  // Unrelated question check
  if (
    /(weather|cricket|ipl|recipe|stock market|joke|news|movie|song)/i.test(lower)
  ) {
    return 'unrelated';
  }

  if (/^(hi|hello|namaste|नमस्ते|नमस्कार|hey)$/i.test(lower)) {
    return 'greeting';
  }

  return 'unknown';
}

function getKnowledgeAnswer(
  entries: GssKnowledgeEntry[],
  key: string,
  lang: GssResolvedLanguage,
  allowDraftLeadership = false,
): { text: string; isApproved: boolean } {
  const entry =
    entries.find((e) => e.entryKey === key) ??
    GSS_KNOWLEDGE_SEED.find((e) => e.entryKey === key);

  if (!entry) {
    return { text: '', isApproved: false };
  }

  const canServe =
    entry.approvalStatus === 'approved' ||
    (allowDraftLeadership &&
      (key === 'gss_principal_profile' || key === 'gss_director_profile'));

  if (!canServe) {
    return { text: '', isApproved: false };
  }

  return {
    text: lang === 'hi' ? entry.contentHi : entry.contentEn,
    isApproved: true,
  };
}

function setLanguageAndTag(
  state: GssConversationState,
  lang: 'hi' | 'en' | 'hinglish',
  addedTags: string[],
): GssConversationState {
  const tagMap: Record<'hi' | 'en' | 'hinglish', string> = {
    hi: 'GSS27_LANGUAGE_HINDI',
    en: 'GSS27_LANGUAGE_ENGLISH',
    hinglish: 'GSS27_LANGUAGE_HINGLISH',
  };
  addedTags.push(tagMap[lang]);
  return { ...state, preferredLanguage: lang };
}

export interface ProcessGssTurnInput {
  state: GssConversationState;
  examConfig: GssExamConfig;
  knowledgeEntries?: GssKnowledgeEntry[];
  mediaAssets?: GssMediaAsset[];
  scriptOverrides?: ScriptOverrides;
  text: string;
  payloadId?: string | null;
  inboundMessageId?: string | null;
  now?: Date;
  conversationAiPaused?: boolean;
  counsellorAvailable?: boolean;
  assignedCounsellorName?: string | null;
  aiConfig?: AiConfig | null;
  llmTimeoutMs?: number;
}

export async function processGssTurn(
  input: ProcessGssTurnInput,
): Promise<GssTurnOutcome> {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const knowledge = input.knowledgeEntries?.length
    ? input.knowledgeEntries
    : GSS_KNOWLEDGE_SEED.map((k) => ({ ...k, accountId: input.state.accountId }));
  const mediaAssets = input.mediaAssets?.length
    ? input.mediaAssets
    : GSS_MEDIA_ASSETS_SEED.map((m) => ({
        ...m,
        workspaceId: input.state.accountId,
      }));

  // 1. Idempotency: duplicate inbound webhook
  if (
    input.inboundMessageId &&
    input.state.lastInboundWamid === input.inboundMessageId
  ) {
    return {
      handled: true,
      nextState: input.state,
      outbound: [],
      addedTags: [],
      removedTags: [],
      consentEvents: [],
      detectedIntent: 'unknown',
      usedLlm: false,
    };
  }

  // 2. Human handover active lock — AI MUST remain silent
  if (input.state.mode === 'human' || input.conversationAiPaused) {
    const nextState: GssConversationState = {
      ...input.state,
      lastInboundWamid: input.inboundMessageId ?? input.state.lastInboundWamid,
      lastConversationAt: nowIso,
      historyJson: [
        ...input.state.historyJson.slice(-19),
        { role: 'parent', text: input.text, timestamp: nowIso },
      ],
    };
    return {
      handled: true,
      nextState,
      outbound: [],
      addedTags: [],
      removedTags: [],
      consentEvents: [],
      detectedIntent: 'unknown',
      usedLlm: false,
    };
  }

  const canonicalPayload = normalizePayload(input.payloadId, input.text);
  const langDetect = detectGssLanguage({
    text: input.text,
    payloadId: canonicalPayload,
    currentLanguage: input.state.preferredLanguage,
  });

  let state: GssConversationState = {
    ...input.state,
    campaignMember: true,
    lastInboundWamid: input.inboundMessageId ?? input.state.lastInboundWamid,
    lastConversationAt: nowIso,
    historyJson: [
      ...input.state.historyJson.slice(-19),
      { role: 'parent', text: input.text, timestamp: nowIso },
    ],
  };
  if (state.admissionStage === 'Database imported' || state.admissionStage === 'Template sent') {
    state.admissionStage = 'Response received';
  }

  const addedTags: string[] = [];
  const removedTags: string[] = [];
  const consentEvents: GssTurnOutcome['consentEvents'] = [];
  const outbound: GssOutboundMessage[] = [];
  let taskToCreate: GssTurnOutcome['taskToCreate'];
  let handoffToHuman: GssTurnOutcome['handoffToHuman'];
  let recordGlobalOptOut = false;
  let recordWrongNumber = false;
  let usedLlm = false;
  let providerTimedOut = false;

  if (langDetect.language !== 'unknown') {
    state = setLanguageAndTag(state, langDetect.language, addedTags);
  }
  const outLang = resolveOutputLanguage(state.preferredLanguage);

  // 3. Global Opt-Out & Wrong Number (always highest priority)
  if (isWrongNumberMessage(input.text)) {
    state.mode = 'wrong_number';
    state.doNotContact = true;
    state.leadCategory = 'do_not_contact';
    state.currentFlowNode = 'closed_wrong_number';
    state.currentModule = '28_opt_out_handler';
    recordWrongNumber = true;
    addedTags.push('GSS27_DO_NOT_CONTACT');
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? 'असुविधा के लिए क्षमा चाहते हैं। हमने आपका नंबर सूची से हटा दिया है और आगे कोई संदेश नहीं भेजा जाएगा। धन्यवाद।'
          : 'Sorry for the inconvenience. We have marked this number as incorrect and will not send further messages. Thank you.',
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      recordWrongNumber,
      detectedIntent: 'wrong_number',
      usedLlm: false,
    };
  }

  if (isGlobalOptOutCommand(input.text)) {
    state.mode = 'opted_out';
    state.doNotContact = true;
    state.leadCategory = 'do_not_contact';
    state.examUpdatesConsent = 'denied';
    state.schoolUpdatesConsent = 'denied';
    state.reopeningUpdatesConsent = 'denied';
    state.marketingOptInStatus = 'opted_out';
    state.currentFlowNode = 'opted_out';
    state.currentModule = '28_opt_out_handler';
    recordGlobalOptOut = true;
    addedTags.push('GSS27_DO_NOT_CONTACT');
    removedTags.push('GSS27_EXAM_UPDATES', 'GSS27_SCHOOL_UPDATES', 'GSS27_REOPENING_UPDATES');
    consentEvents.push({ scope: 'global_opt_out', value: 'revoked' });
    outbound.push({
      kind: 'text',
      body:
        'आपकी रिक्वेस्ट दर्ज कर ली गई है। हम आपको आगे अनचाहे संदेश नहीं भेजेंगे। धन्यवाद।',
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      recordGlobalOptOut,
      detectedIntent: 'stop',
      usedLlm: false,
    };
  }

  // 4. Security guards: Prompt injection, sensitive PII, child chatting
  if (isPromptInjectionAttempt(input.text)) {
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? 'मैं केवल गोकुलदास सैनिक स्कूल, खरगोन (AISSEE 2027 कक्षा 9वीं) के प्रवेश व परीक्षा संबंधी प्रश्नों में आपकी सहायता कर सकती हूँ।'
          : 'I can only assist with AISSEE 2027 Class 9 examination and Gokuldas Sainik School, Khargone admissions.',
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'unknown',
      usedLlm: false,
    };
  }

  if (containsSensitiveCredentialOrPii(input.text)) {
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? 'कृपया सुरक्षा के लिए OTP, पासवर्ड, आधार नंबर या बैंक कार्ड विवरण चैट पर साझा न करें। मैं केवल परीक्षा और स्कूल प्रवेश की जानकारी दे सकती हूँ।'
          : 'For your security, please do not share OTPs, passwords, Aadhaar numbers or bank card details in this chat. I can help with exam dates and school admission details.',
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'unknown',
      usedLlm: false,
    };
  }

  if (isChildChattingMessage(input.text)) {
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? 'बेटा, कृपया प्रवेश और स्कूल से जुड़ी बातचीत के लिए अपने माता-पिता या अभिभावक से बात करवाएँ। धन्यवाद!'
          : 'Dear student, please ask a parent or guardian to continue this admission discussion. Thank you!',
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'child_chatting',
      usedLlm: false,
    };
  }

  // 5. Explicit Mid-Conversation Language Switch (preserve full state/history)
  if (langDetect.explicitSwitch && !canonicalPayload) {
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? 'जी बिल्कुल, अब हम सरल हिंदी में बात करेंगे। आप परीक्षा या स्कूल के बारे में क्या जानना चाहेंगे?'
          : 'Certainly! We will continue in English from here. How may I assist you with AISSEE 2027 or Gokuldas Sainik School?',
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'language_change',
      usedLlm: false,
    };
  }

  // Helper to evaluate dynamic B2 deadline
  const respondDynamicDeadlineBranch = () => {
    const ev = evaluateGssDeadline(input.examConfig, now, outLang);
    state.currentModule = '05_application_deadline_logic';
    if (ev.status === 'open' || ev.status === 'late_registration_open' || ev.status === 'reopened') {
      state.missedDeadline = false;
      state.currentFlowNode = 'node_b3_open';
      outbound.push(
        buildNodeB3OpenMessage({
          lang: outLang,
          verifiedDeadline: ev.verifiedDeadline,
          lateFee: ev.lateFee,
          lateFeeApplicable: ev.lateFeeApplicable,
        }),
      );
      return;
    }
    if (ev.status === 'verification_required') {
      state.currentFlowNode = 'node_b2_verification_required';
      outbound.push({
        kind: 'buttons',
        body:
          outLang === 'hi'
            ? `NTA आवेदन की समय-सीमा अंतिम चरण में होने के कारण कृपया आधिकारिक वेबसाइट (${ev.officialSourceUrl}) पर वर्तमान पोर्टल स्थिति अवश्य जाँच लें। क्या आप हमारी एडमिशन टीम से सहायता चाहेंगे?`
            : `As we are right at the NTA application deadline window, please verify live portal availability directly on the official website (${ev.officialSourceUrl}). Would you like our admissions team to assist you?`,
        buttons: [
          { id: 'gss27_app_link', title: outLang === 'hi' ? 'आवेदन लिंक' : 'Application Link' },
          { id: 'gss27_app_help', title: outLang === 'hi' ? 'सहायता चाहिए' : 'Need Help' },
          { id: 'gss27_app_help_no', title: outLang === 'hi' ? 'नहीं, धन्यवाद' : 'No, Thank You' },
        ],
      });
      return;
    }
    // closed
    state.missedDeadline = true;
    state.admissionStage = 'Missed application deadline';
    state.currentFlowNode = 'node_b4_closed';
    addedTags.push('GSS27_MISSED_DEADLINE');
    outbound.push(buildNodeB4ClosedMessage(outLang, input.scriptOverrides));
  };

  // Helper to resolve senior counsellor handover or callback
  const handleCounsellorChatNow = () => {
    state.currentModule = '22_senior_counselling';
    state = applyScoringAction(state, 'requested_counselling');
    state.admissionStage = 'Senior counselling requested';
    const summary = buildConversationSummary(state);
    state.conversationSummary = summary;

    if (input.counsellorAvailable) {
      state.mode = 'human';
      state.currentFlowNode = 'human_handover_active';
      if (input.assignedCounsellorName) {
        state.assignedCounsellor = input.assignedCounsellorName;
      }
      addedTags.push('GSS27_COUNSELLOR_ASSIGNED');
      handoffToHuman = { summary, pauseAi: true };
      taskToCreate = {
        taskType: 'counsellor_handover',
        summary,
      };
      outbound.push({
        kind: 'text',
        body:
          outLang === 'hi'
            ? 'जी, मैं आपकी बातचीत हमारी एडमिशन टीम को सौंप रही हूँ।'
            : 'Certainly, I am handing over your conversation to our senior admissions team now.',
      });
    } else {
      state.currentFlowNode = 'node_i2_callback_day';
      outbound.push({
        kind: 'text',
        body:
          outLang === 'hi'
            ? 'अभी हमारे सीनियर एडमिशन काउंसलर अन्य अभिभावकों के साथ व्यस्त हैं।'
            : 'Our senior admissions counsellors are currently assisting other parents.',
      });
      outbound.push(buildCallbackDayMessage(outLang));
    }
  };

  // Helper to book callback
  const bookCallback = (dateIso: string, timeLabel: string) => {
    state.currentModule = '23_callback_scheduling';
    state.callbackRequested = true;
    state.callbackConsent = true;
    state.callbackDate = dateIso;
    state.callbackTime = timeLabel;
    state.callbackStatus = 'requested';
    state = applyScoringAction(state, 'requested_counselling');
    state.admissionStage = 'Senior counselling requested';
    state.conversationSummary = buildConversationSummary(state);
    state.currentFlowNode = 'callback_confirmed';
    addedTags.push('GSS27_CALLBACK_REQUESTED');
    consentEvents.push({ scope: 'callback', value: 'granted' });
    taskToCreate = {
      taskType: 'callback',
      requestedDate: dateIso,
      requestedTime: timeLabel,
      summary: state.conversationSummary,
    };
    const readable = formatReadableDate(dateIso, outLang);
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? `धन्यवाद! आपकी कॉल रिक्वेस्ट दर्ज कर ली गई है।\nहमारी एडमिशन टीम आपसे ${readable} को ${timeLabel} के आसपास संपर्क करने का प्रयास करेगी।`
          : `Thank you! Your callback request has been recorded.\nOur admissions team will aim to reach you on ${readable} around ${timeLabel}.`,
    });
  };

  // ============================================================
  // 6. DETERMINISTIC BUTTON / LIST PAYLOAD HANDLER (0 LLM Calls)
  // ============================================================
  if (canonicalPayload) {
    state.unknownStreak = 0;

    switch (canonicalPayload) {
      case 'gss27_applied_hi':
      case 'gss27_applied_en':
      case 'gss27_applied_bilingual': {
        state.applicationStatus = 'submitted';
        state.missedDeadline = false;
        state.applicationConfirmedAt = nowIso;
        state.admissionStage = 'Application submitted';
        state.currentModule = '03_application_submitted';
        state.currentFlowNode = 'node_a1_exam_confirm';
        state = applyScoringAction(state, 'application_submitted');
        addedTags.push('GSS27_APPLICATION_SUBMITTED');
        outbound.push(buildNodeA1Message(outLang, input.scriptOverrides));
        break;
      }

      case 'gss27_not_applied_hi':
      case 'gss27_not_applied_en':
      case 'gss27_not_applied_bilingual': {
        state.applicationStatus = 'not_submitted';
        state.currentModule = '04_application_not_submitted';
        state.currentFlowNode = 'node_b1_reason';
        addedTags.push('GSS27_APPLICATION_NOT_SUBMITTED');
        outbound.push(buildNodeB1ReasonMessage(outLang, input.scriptOverrides));
        break;
      }

      case 'gss27_exam_yes': {
        state.examAppearanceStatus = 'confirmed_by_parent';
        state.admissionStage = 'Exam participation confirmed';
        state.currentModule = '03_application_submitted';
        state.currentFlowNode = 'node_a2_exam_info';
        state = applyScoringAction(state, 'exam_confirmed');
        addedTags.push('GSS27_EXAM_CONFIRMED');
        outbound.push(buildNodeA2Message(outLang, input.scriptOverrides));
        break;
      }

      case 'gss27_exam_unsure': {
        state.examAppearanceStatus = 'undecided';
        state.currentModule = '03_application_submitted';
        state.currentFlowNode = 'node_a2_exam_info';
        addedTags.push('GSS27_EXAM_UNDECIDED');
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'जी, कोई बात नहीं। अगर परीक्षा की तैयारी, पैटर्न या किसी विषय को लेकर कोई सवाल है तो आप पूछ सकते हैं।'
              : 'No problem at all. Feel free to ask if you have any concern or question about the exam preparation or pattern.',
        });
        outbound.push(buildNodeA2Message(outLang, input.scriptOverrides));
        break;
      }

      case 'gss27_exam_no': {
        state.examAppearanceStatus = 'not_appearing';
        state.currentModule = '04_application_not_submitted';
        state.currentFlowNode = 'node_b5_not_interested';
        addedTags.push('GSS27_EXAM_NOT_APPEARING');
        outbound.push(buildNodeB5NotInterestedList(outLang));
        break;
      }

      case 'gss27_exam_info_yes':
      case 'gss27_more_exam_info': {
        state.currentModule = '06_examination_information';
        state.currentFlowNode = 'node_a3_exam_menu';
        outbound.push(buildNodeA3ExamList(outLang, input.scriptOverrides));
        break;
      }

      case 'gss27_exam_info_later':
      case 'gss27_exam_info_no': {
        state.currentModule = '07_exam_updates_consent';
        state.currentFlowNode = 'node_a4_exam_updates';
        outbound.push(buildNodeA4ExamUpdatesConsent(outLang, input.scriptOverrides));
        break;
      }

      case 'exam_schedule':
      case 'exam_syllabus':
      case 'exam_pattern':
      case 'previous_papers':
      case 'admit_card':
      case 'eligibility':
      case 'counselling':
      case 'all_exam_info': {
        state.currentModule = '06_examination_information';
        state.currentFlowNode = 'node_a3_post_exam_info';
        const mapKey: Record<string, string> = {
          exam_schedule: 'aissee_schedule',
          exam_syllabus: 'aissee_syllabus_class9',
          exam_pattern: 'aissee_pattern_class9',
          admit_card: 'aissee_admit_card',
          eligibility: 'aissee_eligibility_class9',
          counselling: 'aissee_counselling',
        };
        let infoText = '';
        if (canonicalPayload === 'previous_papers') {
          infoText =
            outLang === 'hi'
              ? 'AISSEE कक्षा 9वीं के पुराने प्रश्न पत्र एवं अभ्यास सामग्री आधिकारिक NTA पोर्टल (https://exams.nta.nic.in/sainik-school-society/) पर उपलब्ध हैं।'
              : 'Official AISSEE Class 9 previous papers and information archive can be accessed via the official NTA portal: https://exams.nta.nic.in/sainik-school-society/.';
        } else if (canonicalPayload === 'all_exam_info') {
          const s = getKnowledgeAnswer(knowledge, 'aissee_schedule', outLang).text;
          const p = getKnowledgeAnswer(knowledge, 'aissee_pattern_class9', outLang).text;
          const e = getKnowledgeAnswer(knowledge, 'aissee_eligibility_class9', outLang).text;
          infoText = `${s}\n\n${p}\n\n${e}`;
        } else {
          infoText = getKnowledgeAnswer(knowledge, mapKey[canonicalPayload], outLang).text;
        }
        outbound.push(buildPostExamInfoButtons(outLang, infoText));
        break;
      }

      case 'ges_choose_school': {
        state.currentModule = '00_society_welcome';
        state.currentFlowNode = 'ges_school_selection';
        outbound.push(buildSocietySchoolSelector(outLang));
        break;
      }

      case 'ges_school_gps': {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'gps_main_menu';
        addedTags.push('GES_SCHOOL_GPS');
        if (state.admissionStage === 'Database imported' || state.admissionStage === 'Template sent' || state.admissionStage === 'Response received') {
          state.admissionStage = 'School information requested';
        }
        outbound.push(buildGpsMainMenu(outLang));
        break;
      }

      case 'ges_school_gss': {
        state.currentModule = '13_school_information_menu';
        state.currentFlowNode = 'flow_f_main_menu';
        addedTags.push('GES_SCHOOL_GSS');
        state = applyScoringAction(state, 'requested_school_info');
        if (state.admissionStage === 'Exam participation confirmed' || state.admissionStage === 'Response received') {
          state.admissionStage = 'School information requested';
        }
        outbound.push(buildFlowFMainMenu(outLang));
        break;
      }

      case 'gps_about': {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'gps_about';
        addedTags.push('GES_SCHOOL_GPS');
        outbound.push(
          buildGpsPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'गोकुलदास पब्लिक स्कूल, खरगोन (गोकुलदास एजुकेशन सोसाइटी) 2004 से गुणवत्तापूर्ण शिक्षा प्रदान कर रहा है। अधिक जानकारी या प्रवेश प्रक्रिया के लिए आप हमारे एडमिशन काउंसलर से जुड़ सकते हैं।'
              : 'Gokuldas Public School, Khargone (under Gokuldas Education Society) has been delivering quality education since 2004. Connect with our admissions team for complete school details.',
          ),
        );
        break;
      }

      case 'gps_admission': {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'gps_admission';
        addedTags.push('GES_SCHOOL_GPS');
        outbound.push(
          buildGpsPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'गोकुलदास पब्लिक स्कूल, खरगोन में प्रवेश (Admission) की कक्षा, पात्रता और दस्तावेज़ों की सटीक जानकारी के लिए हमारे एडमिशन काउंसलर से सीधे बात करें या कैंपस विज़िट बुक करें।'
              : 'For exact admission eligibility, classes, and required documents at Gokuldas Public School, Khargone, please connect with our admissions counsellor or schedule a campus visit.',
          ),
        );
        break;
      }

      case 'gps_leadership': {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'gps_leadership';
        addedTags.push('GES_SCHOOL_GPS');
        outbound.push(
          buildGpsPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'गोकुलदास पब्लिक स्कूल, खरगोन का नेतृत्व प्रिंसिपल *लेफ्टिनेंट कर्नल अवनीश त्यागी* (पूर्व RIMC देहरादून व पूर्व प्रिंसिपल, राष्ट्रीय मिलिट्री स्कूल अजमेर) और *IIT बॉम्बे* से शिक्षित डायरेक्टर द्वारा किया जाता है।'
              : 'Gokuldas Public School, Khargone is led by Principal *Lt. Col. Avnish Tyagi* (ex-RIMC Dehradun & former Principal, RMS Ajmer) and an *IIT Bombay* alumnus Director.',
          ),
        );
        break;
      }

      case 'gps_fees': {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'gps_fees';
        addedTags.push('GES_SCHOOL_GPS');
        outbound.push(
          buildGpsPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'गोकुलदास पब्लिक स्कूल की कक्षा-वार फीस संरचना और उपलब्ध छात्रवृत्ति की सटीक जानकारी हमारे एडमिशन काउंसलर आपके साथ साझा करेंगे। कृपया *सीनियर से बात* चुनें।'
              : 'Our admissions counsellor will share the exact class-wise fee structure and details for Gokuldas Public School. Please tap *Talk to Senior*.',
          ),
        );
        break;
      }

      case 'gps_visit': {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'awaiting_gps_visit_details';
        addedTags.push('GES_SCHOOL_GPS');
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'गोकुलदास पब्लिक स्कूल, खरगोन परिसर देखने के लिए स्वागत है! कृपया अपनी पसंदीदा तारीख, समय और आने वाले सदस्यों की संख्या बताएं (जैसे: "कल सुबह 11 बजे, 2 लोग")।'
              : 'We would be happy to welcome you at Gokuldas Public School, Khargone! Please share your preferred date, time and number of visitors.',
        });
        break;
      }

      case 'gps_senior': {
        addedTags.push('GES_SCHOOL_GPS');
        handleCounsellorChatNow();
        break;
      }

      case 'main_menu':
      case 'gss27_explore_school':
      case 'gss_about': {
        state.currentModule = '13_school_information_menu';
        state.currentFlowNode = 'flow_f_main_menu';
        state = applyScoringAction(state, 'requested_school_info');
        if (state.admissionStage === 'Exam participation confirmed' || state.admissionStage === 'Response received') {
          state.admissionStage = 'School information requested';
        }
        if (canonicalPayload === 'gss_about') {
          const intro =
            outLang === 'hi'
              ? 'गोकुलदास सैनिक स्कूल मध्य प्रदेश के खरगोन में स्थित एक आवासीय न्यू सैनिक स्कूल है, जहाँ पढ़ाई, अनुशासन, इंग्लिश कम्युनिकेशन, पर्सनैलिटी डेवलपमेंट और प्रतियोगी परीक्षाओं की तैयारी पर विशेष ध्यान दिया जाता है।'
              : 'Gokuldas Sainik School in Khargone, Madhya Pradesh is a residential New Sainik School focusing on academics, discipline, English communication, personality development, and competitive exam preparation.';
          outbound.push(buildPostMenuButtons(outLang, intro));
        } else {
          outbound.push(buildFlowFMainMenu(outLang));
        }
        break;
      }

      case 'gss27_go_exam_updates': {
        state.currentModule = '07_exam_updates_consent';
        state.currentFlowNode = 'node_a4_exam_updates';
        outbound.push(buildNodeA4ExamUpdatesConsent(outLang, input.scriptOverrides));
        break;
      }

      case 'gss27_go_about_school': {
        state.currentModule = '08_school_awareness';
        state.currentFlowNode = 'node_c1_awareness';
        outbound.push(buildNodeC1AwarenessMessage(outLang));
        break;
      }

      case 'gss27_exam_updates_yes': {
        state.examUpdatesConsent = 'granted';
        state.examUpdatesConsentAt = nowIso;
        state.admissionStage = 'Exam updates requested';
        addedTags.push('GSS27_EXAM_UPDATES');
        consentEvents.push({ scope: 'exam_updates', value: 'granted' });
        state.currentModule = '08_school_awareness';
        state.currentFlowNode = 'node_c1_awareness';
        outbound.push(buildNodeC1AwarenessMessage(outLang));
        break;
      }

      case 'gss27_exam_updates_no': {
        state.examUpdatesConsent = 'denied';
        state.examUpdatesConsentAt = nowIso;
        consentEvents.push({ scope: 'exam_updates', value: 'denied' });
        state.currentModule = '08_school_awareness';
        state.currentFlowNode = 'node_c1_awareness';
        outbound.push(buildNodeC1AwarenessMessage(outLang));
        break;
      }

      case 'gss27_missed_form':
      case 'gss27_considering':
      case 'b5_missed_form': {
        respondDynamicDeadlineBranch();
        break;
      }

      case 'gss27_no_admission': {
        state.currentModule = '04_application_not_submitted';
        state.currentFlowNode = 'node_b5_not_interested';
        outbound.push(buildNodeB5NotInterestedList(outLang));
        break;
      }

      case 'gss27_app_link': {
        outbound.push(
          buildPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? `आधिकारिक NTA आवेदन वेबसाइट:\n${input.examConfig.officialSourceUrl}\n\nकृपया आवेदन पोर्टल पर ही फॉर्म भरें और कभी भी OTP, पासवर्ड या आधार विवरण चैट पर न भेजें।`
              : `Official NTA Application Portal:\n${input.examConfig.officialSourceUrl}\n\nPlease apply directly on the official NTA website and never share OTPs, passwords or Aadhaar details in chat.`,
          ),
        );
        break;
      }

      case 'gss27_app_help': {
        state.applicationAssistanceRequired = true;
        addedTags.push('GSS27_APPLICATION_HELP');
        state.currentModule = '23_callback_scheduling';
        state.currentFlowNode = 'node_i2_callback_day';
        taskToCreate = {
          taskType: 'application_help',
          summary: `Urgent AISSEE application assistance requested. ${buildConversationSummary(state)}`,
        };
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'बिल्कुल, हमारी एडमिशन टीम आपको सही मार्गदर्शन देगी। (कृपया चैट पर OTP, पासवर्ड या आधार विवरण साझा न करें।)'
              : 'Our admissions team will guide you shortly. (For your safety, never share NTA passwords, OTPs or Aadhaar details in chat.)',
        });
        outbound.push(buildCallbackDayMessage(outLang));
        break;
      }

      case 'gss27_app_help_no':
      case 'gss27_later':
      case 'gss27_d2_no':
      case 'gss27_d4_no':
      case 'gss27_visit_later':
      case 'gss27_reopen_no': {
        if (canonicalPayload === 'gss27_reopen_no') {
          state.reopeningUpdatesConsent = 'denied';
          consentEvents.push({ scope: 'reopening_updates', value: 'denied' });
          state.admissionStage = 'Missed application deadline';
        }
        state.currentModule = '29_polite_closing';
        state.currentFlowNode = 'polite_closed';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'जी, धन्यवाद! यदि भविष्य में आपको कभी भी परीक्षा या गोकुलदास सैनिक स्कूल से जुड़ी कोई सहायता चाहिए, तो आप हमें संदेश भेज सकते हैं।'
              : 'Thank you! Should you ever need assistance regarding AISSEE or Gokuldas Sainik School in the future, please feel free to message us.',
        });
        break;
      }

      case 'gss27_reopen_yes': {
        state.reopeningUpdatesConsent = 'granted';
        state.missedDeadline = true;
        state.admissionStage = 'Missed application deadline';
        addedTags.push('GSS27_MISSED_DEADLINE', 'GSS27_REOPENING_UPDATES');
        consentEvents.push({ scope: 'reopening_updates', value: 'granted' });
        state.currentModule = '29_polite_closing';
        state.currentFlowNode = 'polite_closed';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'जी, यदि NTA की ओर से दोबारा आवेदन विंडो खोली जाती है तो हम आपको तुरंत सूचित करेंगे। धन्यवाद!'
              : 'Noted! If NTA officially reopens the application window, we will notify you. Thank you!',
        });
        break;
      }

      case 'b5_high_fees': {
        state.primaryObjection = 'fees';
        state.admissionStage = 'Objection identified';
        addedTags.push('GSS27_OBJECTION_FEES');
        state.currentModule = '14_fees_and_scholarships';
        state.currentFlowNode = 'node_g1_fees';
        const verifiedFees = knowledge.find((k) => k.entryKey === 'gss_class9_fees');
        outbound.push(buildG1FeesObjection(outLang, verifiedFees));
        break;
      }

      case 'b5_satisfied':
      case 'b5_no_interest':
      case 'b5_no_hostel':
      case 'b5_already_sainik':
      case 'b5_other':
      case 'b5_decline_reason': {
        state.reasonNotAppearing = canonicalPayload;
        state.currentGssInterest = 'not_interested';
        state.admissionStage = 'Not interested';
        addedTags.push('GSS27_GSS_NOT_INTERESTED');
        state.currentModule = '29_polite_closing';
        state.currentFlowNode = 'polite_closed';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'जानकारी साझा करने के लिए धन्यवाद। हम आपके बच्चे के उज्ज्वल भविष्य की शुभकामनाएँ देते हैं।'
              : 'Thank you for sharing. We wish your child all the very best for their future studies!',
        });
        break;
      }

      case 'gss27_aware_yes':
      case 'gss27_aware_little':
      case 'gss27_aware_no': {
        state.schoolAwareness =
          canonicalPayload === 'gss27_aware_yes'
            ? 'aware'
            : canonicalPayload === 'gss27_aware_little'
              ? 'partially_aware'
              : 'unaware';
        state.currentModule = '09_school_preference';
        state.currentFlowNode = 'node_c2_preference';
        const prefix =
          canonicalPayload === 'gss27_aware_no' || canonicalPayload === 'gss27_aware_little'
            ? outLang === 'hi'
              ? 'गोकुलदास सैनिक स्कूल मध्य प्रदेश के खरगोन में स्थित एक आवासीय न्यू सैनिक स्कूल है।\nहमारे स्कूल में पढ़ाई, अनुशासन, इंग्लिश कम्युनिकेशन, पर्सनैलिटी डेवलपमेंट और प्रतियोगी परीक्षाओं की तैयारी पर विशेष ध्यान दिया जाता है।'
              : 'Gokuldas Sainik School is a residential New Sainik School located in Khargone, Madhya Pradesh, focusing on academics, discipline, English communication, personality development, and competitive exam preparation.'
            : undefined;
        outbound.push(buildNodeC2PreferenceMessage(outLang, prefix));
        break;
      }

      case 'gss27_new_school_yes': {
        state.preferredSchoolType = 'new_sainik_considering';
        state.currentGssInterest = 'interested';
        if (state.initialGssInterest === 'unknown') {
          state.initialGssInterest = 'interested';
        }
        state.admissionStage = 'Considering GSS';
        state = applyScoringAction(state, 'considering_gss');
        addedTags.push('GSS27_NEW_SCHOOL_CONSIDERING', 'GSS27_GSS_INTERESTED');
        state.currentModule = '12_school_introduction';
        state.currentFlowNode = 'node_e1_leadership';
        outbound.push(buildNodeE1Leadership(outLang));
        break;
      }

      case 'gss27_old_school_only': {
        state.preferredSchoolType = 'old_sainik_only';
        addedTags.push('GSS27_OLD_SCHOOL_PREFERRED');
        state.currentModule = '10_traditional_school_objection';
        state.currentFlowNode = 'node_d1_traditional';
        outbound.push(buildNodeD1TraditionalObjection(outLang));
        break;
      }

      case 'gss27_school_undecided': {
        state.preferredSchoolType = 'undecided';
        state.currentModule = '09_school_preference';
        state.currentFlowNode = 'node_c3_interest';
        outbound.push(buildNodeC3InterestMessage(outLang));
        break;
      }

      case 'gss27_gss_yes': {
        if (state.initialGssInterest === 'unknown') {
          state.initialGssInterest = 'interested';
        }
        if (state.preferredSchoolType === 'old_sainik_only' || state.initialGssInterest === 'not_interested') {
          addedTags.push('GSS27_INTEREST_CONVERTED');
        }
        state.currentGssInterest = 'interested';
        state.admissionStage = 'Considering GSS';
        state = applyScoringAction(state, 'considering_gss');
        addedTags.push('GSS27_GSS_INTERESTED');
        state.currentModule = '13_school_information_menu';
        state.currentFlowNode = 'flow_f_main_menu';
        outbound.push(buildFlowFMainMenu(outLang));
        break;
      }

      case 'gss27_gss_undecided': {
        if (state.initialGssInterest === 'unknown') {
          state.initialGssInterest = 'undecided';
        }
        state.currentGssInterest = 'undecided';
        addedTags.push('GSS27_GSS_UNDECIDED');
        state.currentModule = '12_school_introduction';
        state.currentFlowNode = 'node_e3_priorities';
        outbound.push(buildNodeE3PrioritiesList(outLang));
        break;
      }

      case 'gss27_gss_no': {
        if (state.initialGssInterest === 'unknown') {
          state.initialGssInterest = 'not_interested';
        }
        state.currentGssInterest = 'not_interested';
        state.admissionStage = 'Not interested';
        addedTags.push('GSS27_GSS_NOT_INTERESTED');
        state.currentModule = '10_traditional_school_objection';
        state.currentFlowNode = 'node_d4_firm_refusal';
        outbound.push(buildNodeD4FirmRefusal(outLang));
        break;
      }

      case 'gss27_alt_yes': {
        state.preferredSchoolType = 'new_sainik_considering';
        addedTags.push('GSS27_NEW_SCHOOL_CONSIDERING');
        state.currentModule = '10_traditional_school_objection';
        state.currentFlowNode = 'awaiting_shortlist_names';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'अच्छा जी! आप किन न्यू सैनिक स्कूलों के बारे में विचार कर रहे हैं?'
              : 'That is great! Which New Sainik Schools are you currently considering?',
        });
        break;
      }

      case 'gss27_alt_not_yet': {
        state.currentModule = '10_traditional_school_objection';
        state.currentFlowNode = 'node_d2_offer_intro';
        outbound.push(buildNodeD2OfferIntro(outLang));
        break;
      }

      case 'gss27_alt_no': {
        state.primaryObjection = 'new_school';
        addedTags.push('GSS27_OBJECTION_NEW_SCHOOL');
        state.currentModule = '10_traditional_school_objection';
        state.currentFlowNode = 'node_d4_firm_refusal';
        outbound.push(buildNodeD4FirmRefusal(outLang));
        break;
      }

      case 'gss27_d2_tell_me':
      case 'gss27_about_principal':
      case 'gss_leadership': {
        state.currentModule = '12_school_introduction';
        state.currentFlowNode = 'node_e1_leadership';
        if (state.preferredSchoolType === 'old_sainik_only') {
          state.effectiveSellingPoint = 'Principal RIMC & RMS Ajmer leadership';
        }
        state = applyScoringAction(state, 'requested_school_info');
        outbound.push(buildNodeE1Leadership(outLang));
        break;
      }

      case 'gss27_our_strengths': {
        state.currentModule = '12_school_introduction';
        state.currentFlowNode = 'node_e2_strengths';
        outbound.push(buildNodeE2CoreStrengths(outLang));
        break;
      }

      case 'gss27_d2_videos':
      case 'gss_media':
      case 'gss27_school_videos':
      case 'gss27_more_details':
      case 'gss27_visit_video': {
        state.currentModule = '20_media_and_prospectus';
        state.currentFlowNode = 'flow_h_media_list';
        outbound.push(buildFlowHMediaList(outLang, mediaAssets));
        break;
      }

      case 'gss27_d4_concern': {
        state.currentModule = '11_new_sainik_school_objection';
        state.currentFlowNode = 'awaiting_objection_concern';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'जी बताइए, आपके मन में क्या सवाल या चिंता है? मैं सही और सटीक जानकारी देने का प्रयास करूँगी।'
              : 'Please feel free to share your concern or question so I can provide accurate information.',
        });
        break;
      }

      case 'gss_english':
      case 'prio_english': {
        state.parentPriorities = [...new Set([...state.parentPriorities, 'english_communication'])];
        addedTags.push('GSS27_INTEREST_ENGLISH');
        state = applyScoringAction(state, 'requested_school_info');
        outbound.push(
          buildPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'हमारे स्कूल में इंग्लिश कम्युनिकेशन पर विशेष ध्यान दिया जाता है ताकि बच्चे आत्मविश्वास के साथ इंग्लिश में बातचीत कर सकें और इंटरव्यू व प्रतियोगी परीक्षाओं में अपनी बात प्रभावी ढंग से रख सकें।'
              : 'Our school places focused emphasis on English communication so students speak confidently and perform effectively in interviews and future examinations.',
          ),
        );
        break;
      }

      case 'gss_nda':
      case 'prio_nda': {
        state.parentPriorities = [...new Set([...state.parentPriorities, 'nda_preparation'])];
        addedTags.push('GSS27_INTEREST_NDA');
        state = applyScoringAction(state, 'requested_school_info');
        outbound.push(
          buildPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'NDA की तैयारी के लिए पढ़ाई के साथ इंग्लिश कम्युनिकेशन, आत्मविश्वास, लीडरशिप, निर्णय लेने की क्षमता और शारीरिक फिटनेस महत्वपूर्ण हैं। हमारे स्कूल में भविष्य की प्रतियोगी परीक्षाओं के लिए मजबूत आधार तैयार करने पर ध्यान दिया जाता है।'
              : 'For NDA preparation, strong academics alongside English communication, confidence, leadership, decision-making, and physical fitness are essential. Our school builds a strong foundation for future competitive examinations.',
          ),
        );
        break;
      }

      case 'gss_personality':
      case 'prio_personality':
      case 'prio_discipline': {
        state.parentPriorities = [...new Set([...state.parentPriorities, 'personality'])];
        addedTags.push('GSS27_INTEREST_PERSONALITY', 'GSS27_INTEREST_LEADERSHIP');
        state = applyScoringAction(state, 'requested_school_info');
        outbound.push(
          buildPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'पर्सनैलिटी डेवलपमेंट कार्यक्रम के अंतर्गत बच्चों में आत्मविश्वास, लीडरशिप, अनुशासन और निर्णय लेने की क्षमता विकसित करने पर नियमित ध्यान दिया जाता है।'
              : 'Under personality development, regular focus is placed on building confidence, leadership, discipline and decision-making abilities.',
          ),
        );
        break;
      }

      case 'gss_hostel':
      case 'prio_hostel': {
        state.parentPriorities = [...new Set([...state.parentPriorities, 'hostel_safety'])];
        state = applyScoringAction(state, 'requested_school_info');
        outbound.push(buildG6HostelConcernsList(outLang));
        break;
      }

      case 'hostel_safety':
      case 'hostel_facilities':
      case 'hostel_food':
      case 'hostel_medical':
      case 'hostel_visits':
      case 'hostel_routine':
      case 'hostel_homesick':
      case 'hostel_other': {
        state.primaryObjection = 'hostel';
        addedTags.push('GSS27_OBJECTION_HOSTEL');
        state.admissionStage = 'Objection identified';
        const verifiedHostel = getKnowledgeAnswer(knowledge, 'gss_hostel_safety', outLang);
        if (verifiedHostel.isApproved) {
          outbound.push(buildPostMenuButtons(outLang, verifiedHostel.text));
        } else {
          outbound.push(
            buildPostMenuButtons(
              outLang,
              outLang === 'hi'
                ? 'बच्चे की सुरक्षा, हॉस्टल व्यवस्था, भोजन व मेडिकल देखरेख के सटीक विवरण हमारे सीनियर एडमिशन काउंसलर आपके साथ साझा कर सकते हैं और चाहें तो आप कैंपस भी देख सकते हैं।'
                : 'Our senior admissions counsellor can share verified details on hostel supervision, safety, food, medical support, and parent visiting hours — or arrange a campus visit.',
            ),
          );
        }
        break;
      }

      case 'gss_sports':
      case 'prio_sports':
      case 'prio_academics':
      case 'prio_other': {
        addedTags.push(canonicalPayload === 'prio_sports' || canonicalPayload === 'gss_sports' ? 'GSS27_INTEREST_SPORTS' : 'GSS27_INTEREST_LEADERSHIP');
        state = applyScoringAction(state, 'requested_school_info');
        outbound.push(
          buildPostMenuButtons(
            outLang,
            outLang === 'hi'
              ? 'स्कूल में पढ़ाई और अनुशासन के साथ खेलकूद, शारीरिक फिटनेस और सर्वांगीण विकास पर विशेष ध्यान दिया जाता है। सटीक सुविधाओं के लिए आप स्कूल वीडियो देख सकते हैं या सीनियर काउंसलर से बात कर सकते हैं।'
              : 'Alongside academics and discipline, our residential campus encourages sports, physical fitness and overall development. You may request our video tour or speak with a senior counsellor for detailed specifications.',
          ),
        );
        break;
      }

      case 'gss_fees':
      case 'gss27_fees_details':
      case 'prio_fees': {
        state = applyScoringAction(state, 'requested_fees');
        const verifiedFees = knowledge.find((k) => k.entryKey === 'gss_class9_fees');
        outbound.push(buildG1FeesObjection(outLang, verifiedFees));
        break;
      }

      case 'gss27_fees_high':
      case 'gss27_fees_unknown':
      case 'gss27_scholarship_req': {
        state.primaryObjection = 'fees';
        state.admissionStage = 'Objection identified';
        addedTags.push('GSS27_OBJECTION_FEES');
        state = applyScoringAction(
          state,
          canonicalPayload === 'gss27_scholarship_req'
            ? 'requested_scholarship'
            : 'requested_fees',
        );
        if (canonicalPayload === 'gss27_scholarship_req') {
          addedTags.push('GSS27_INTEREST_SCHOLARSHIP');
        }
        const verifiedFees = knowledge.find((k) => k.entryKey === 'gss_class9_fees');
        if (verifiedFees && verifiedFees.approvalStatus === 'approved') {
          outbound.push(buildPostMenuButtons(outLang, outLang === 'hi' ? verifiedFees.contentHi : verifiedFees.contentEn));
        } else {
          outbound.push(buildFlowISeniorCounsellor(outLang));
        }
        break;
      }

      case 'media_intro_video':
      case 'media_principal':
      case 'media_campus_tour':
      case 'media_english':
      case 'media_nda':
      case 'media_sports':
      case 'media_hostel':
      case 'media_prospectus':
      case 'media_fees': {
        if (canonicalPayload === 'media_prospectus') {
          state = applyScoringAction(state, 'requested_prospectus');
          addedTags.push('GSS27_PROSPECTUS_REQUESTED');
        }
        const asset = mediaAssets.find((a) => a.assetKey === canonicalPayload);
        if (
          asset &&
          asset.approvalStatus === 'approved' &&
          asset.approvedUrl
        ) {
          outbound.push({
            kind: asset.assetType === 'document' || asset.assetType === 'video' ? 'media' : 'text',
            mediaType: asset.assetType === 'document' ? 'document' : 'video',
            mediaUrl: asset.approvedUrl,
            filename: `${asset.assetKey}.pdf`,
            body: `${outLang === 'hi' ? asset.titleHi : asset.titleEn}: ${asset.approvedUrl}`,
          });
          outbound.push(buildSchoolUpdatesConsentMessage(outLang));
        } else {
          // NEVER claim missing asset was sent -> create content_request task
          taskToCreate = {
            taskType: 'content_request',
            summary: `Parent requested unavailable/pending media asset: ${canonicalPayload}`,
            metadata: { assetKey: canonicalPayload },
          };
          outbound.push(
            buildPostMenuButtons(
              outLang,
              outLang === 'hi'
                ? 'यह सामग्री अभी एडमिशन टीम द्वारा सत्यापित की जा रही है, इसलिए मैं इसे अभी सीधे नहीं भेज सकती। क्या आप चाहेंगे कि हमारे सीनियर काउंसलर आपको कॉल पर यह विवरण साझा करें?'
                : 'This material is currently pending final approval and is not yet available for automated dispatch. Would you like a senior counsellor to call and share it with you?',
            ),
          );
        }
        break;
      }

      case 'gss27_school_updates_yes': {
        state.schoolUpdatesConsent = 'granted';
        state.schoolUpdatesConsentAt = nowIso;
        state.marketingOptInStatus = 'opted_in';
        state.marketingOptInSource = 'whatsapp_explicit_button';
        state.marketingOptInAt = nowIso;
        addedTags.push('GSS27_SCHOOL_UPDATES');
        consentEvents.push({ scope: 'school_updates', value: 'granted' });
        outbound.push(buildFlowJCampusVisit(outLang));
        break;
      }

      case 'gss27_school_updates_no': {
        state.schoolUpdatesConsent = 'denied';
        state.schoolUpdatesConsentAt = nowIso;
        consentEvents.push({ scope: 'school_updates', value: 'denied' });
        outbound.push(buildFlowJCampusVisit(outLang));
        break;
      }

      case 'gss27_talk_senior':
      case 'gss_senior': {
        state.currentModule = '22_senior_counselling';
        state.currentFlowNode = 'flow_i_senior';
        outbound.push(buildFlowISeniorCounsellor(outLang));
        break;
      }

      case 'gss27_chat_now': {
        handleCounsellorChatNow();
        break;
      }

      case 'gss27_request_callback': {
        state.currentModule = '23_callback_scheduling';
        state.currentFlowNode = 'node_i2_callback_day';
        outbound.push(buildCallbackDayMessage(outLang));
        break;
      }

      case 'gss27_cb_today':
      case 'gss27_cb_tomorrow': {
        const todayIso = getIstDateIso(now);
        const pickedIso =
          canonicalPayload === 'gss27_cb_today'
            ? todayIso
            : addDaysIst(todayIso, 1);
        state.callbackDate = pickedIso;
        state.currentModule = '23_callback_scheduling';
        state.currentFlowNode = `node_i2_slot_${pickedIso}`;
        outbound.push(
          buildCallbackSlotMessage(outLang, formatReadableDate(pickedIso, outLang)),
        );
        break;
      }

      case 'gss27_cb_other': {
        state.currentModule = '23_callback_scheduling';
        state.currentFlowNode = 'awaiting_callback_datetime';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'कृपया अपना सुविधाजनक दिन व समय लिखें (जैसे: "15 December शाम 5 बजे" या "Sunday afternoon")।'
              : 'Please write your preferred date and time in IST (for example: "Sunday afternoon" or "Tomorrow at 11 AM").',
        });
        break;
      }

      case 'gss27_slot_morning':
      case 'gss27_slot_afternoon':
      case 'gss27_slot_evening': {
        const targetDate = state.callbackDate ?? addDaysIst(getIstDateIso(now), 1);
        const slotMap = {
          gss27_slot_morning: '10:00 AM – 1:00 PM IST',
          gss27_slot_afternoon: '2:00 PM – 5:00 PM IST',
          gss27_slot_evening: '5:00 PM – 7:00 PM IST',
        };
        bookCallback(targetDate, slotMap[canonicalPayload]);
        break;
      }

      case 'gss27_visit_yes': {
        state.currentModule = '24_campus_visit';
        state.currentFlowNode = 'awaiting_visit_details';
        outbound.push({
          kind: 'text',
          body:
            outLang === 'hi'
              ? 'गोकुलदास सैनिक स्कूल परिसर देखने के लिए स्वागत है! कृपया अपनी पसंदीदा तारीख, समय और आने वाले सदस्यों की संख्या बताएं (जैसे: "कल सुबह 11 बजे, 2 लोग")।'
              : 'We would be happy to welcome you at Gokuldas Sainik School, Khargone! Please share your preferred date, time and number of visitors.',
        });
        break;
      }
    }

    state.conversationSummary = buildConversationSummary(state);
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      taskToCreate,
      handoffToHuman,
      detectedIntent: 'unknown',
      usedLlm: false,
    };
  }

  // ============================================================
  // 7. CONTEXTUAL FREE-TEXT STATE CAPTURES
  // ============================================================
  if (state.currentFlowNode === 'awaiting_shortlist_names') {
    const names = input.text
      .split(/[,/\n]|and|और/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    state.shortlistedSchools = [...new Set([...state.shortlistedSchools, ...names])];
    state.currentFlowNode = 'node_d3_after_shortlist';
    state.currentModule = '10_traditional_school_objection';
    outbound.push({
      kind: 'buttons',
      body:
        outLang === 'hi'
          ? 'जी, आप एक बार गोकुलदास सैनिक स्कूल के बारे में भी जानकारी लीजिए। इससे आपको अलग-अलग स्कूलों की तुलना करने और अपने बच्चे के लिए सही निर्णय लेने में मदद मिलेगी।'
          : 'You may also explore Gokuldas Sainik School as well — it will help you compare options clearly and make the right decision for your child.',
      buttons: [
        { id: 'gss27_explore_school', title: outLang === 'hi' ? 'स्कूल की जानकारी' : 'About Our School' },
        { id: 'gss27_our_strengths', title: outLang === 'hi' ? 'हमारी विशेषताएँ' : 'Our Strengths' },
        { id: 'gss27_talk_senior', title: outLang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
      ],
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'school_information',
      usedLlm: false,
    };
  }

  if (state.currentFlowNode === 'awaiting_parent_city') {
    state.parentCity = input.text.trim();
    state.primaryObjection = 'distance';
    addedTags.push('GSS27_OBJECTION_DISTANCE');
    state.currentFlowNode = 'flow_j_offer_visit';
    outbound.push(
      buildPostMenuButtons(
        outLang,
        outLang === 'hi'
          ? `धन्यवाद! गोकुलदास सैनिक स्कूल खरगोन (म.प्र.) में स्थित है। ${state.parentCity} से आने-जाने और आवासीय हॉस्टल व्यवस्था की पूरी जानकारी हमारे सीनियर एडमिशन काउंसलर आपको दे सकते हैं। आप चाहें तो कैंपस विज़िट भी कर सकते हैं।`
          : `Thank you! Gokuldas Sainik School is located in Khargone, Madhya Pradesh. Our senior admissions counsellor can share travel guidance from ${state.parentCity} and residential hostel arrangements, or arrange a campus visit.`,
      ),
    );
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'distance_objection',
      usedLlm: false,
    };
  }

  if (
    state.currentFlowNode === 'awaiting_callback_datetime' ||
    state.currentFlowNode.startsWith('node_i2_')
  ) {
    const parsed = parseCallbackDateTimeIst(input.text, now, outLang);
    if (parsed.ok && parsed.dateIso && parsed.timeLabel) {
      bookCallback(parsed.dateIso, parsed.timeLabel);
      return {
        handled: true,
        nextState: state,
        outbound,
        addedTags,
        removedTags,
        consentEvents,
        taskToCreate,
        detectedIntent: 'callback_request',
        usedLlm: false,
      };
    }
    const errText =
      parsed.errorReason === 'past'
        ? outLang === 'hi'
          ? 'कृपया आने वाले समय (भविष्य की तारीख/समय) का चुनाव करें। बीता हुआ समय बुक नहीं किया जा सकता।'
          : 'Please choose an upcoming date and time in IST — past dates or times cannot be scheduled.'
        : parsed.errorReason === 'invalid'
          ? outLang === 'hi'
            ? 'यह तारीख कैलेंडर के अनुसार मान्य नहीं है। कृपया सही तारीख और समय लिखें (जैसे "15 December शाम 5 बजे")।'
            : 'That calendar date does not appear to be valid. Please enter a valid date and time (e.g., "15 December 5 PM").'
          : outLang === 'hi'
            ? 'कृपया स्पष्ट दिन और समय लिखें (जैसे "कल सुबह 10 बजे" या "Sunday afternoon")।'
            : 'Please share a clear date and time (for example, "Tomorrow at 10 AM" or "Sunday afternoon").';
    outbound.push({ kind: 'text', body: errText });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      detectedIntent: 'callback_request',
      usedLlm: false,
    };
  }

  if (
    state.currentFlowNode === 'awaiting_visit_details' ||
    state.currentFlowNode === 'awaiting_gps_visit_details'
  ) {
    const isGpsVisit = state.currentFlowNode === 'awaiting_gps_visit_details';
    const parsed = parseCallbackDateTimeIst(input.text, now, outLang);
    if (!parsed.ok || !parsed.dateIso) {
      outbound.push({
        kind: 'text',
        body:
          outLang === 'hi'
            ? 'कृपया कैंपस विज़िट के लिए सही आने वाली तारीख और समय बताएं (जैसे: "शनिवार सुबह 11 बजे, 2 सदस्य")।'
            : 'Please share a valid upcoming date and time for your campus visit (for example: "Saturday at 11 AM, 2 visitors").',
      });
      return {
        handled: true,
        nextState: state,
        outbound,
        addedTags,
        removedTags,
        consentEvents,
        detectedIntent: 'campus_visit',
        usedLlm: false,
      };
    }

    const visitorsMatch = /(\d+)\s*(people|person|visitor|members?|log|सदस्य|लोग)/i.exec(
      input.text,
    );
    const visitors = visitorsMatch ? Number(visitorsMatch[1]) : null;
    state.currentModule = isGpsVisit ? 'gps_public_school' : '24_campus_visit';
    state.campusVisitRequested = true;
    state.campusVisitStatus = 'requested';
    state = applyScoringAction(state, 'requested_campus_visit');
    state.admissionStage = 'Campus visit requested';
    state.currentFlowNode = isGpsVisit ? 'gps_campus_visit_requested' : 'campus_visit_requested';
    addedTags.push(isGpsVisit ? 'GPS_CAMPUS_VISIT_REQUESTED' : 'GSS27_CAMPUS_VISIT_REQUESTED');
    taskToCreate = {
      taskType: 'campus_visit',
      requestedDate: parsed.dateIso,
      requestedTime: parsed.timeLabel ?? null,
      visitorsCount: visitors,
      summary: `${isGpsVisit ? 'Gokuldas Public School' : 'Gokuldas Sainik School'} campus visit request for ${parsed.dateIso} (${parsed.timeLabel})${visitors ? `, visitors: ${visitors}` : ''}.`,
    };
    outbound.push({
      kind: 'text',
      body:
        outLang === 'hi'
          ? `धन्यवाद! आपकी कैंपस विज़िट रिक्वेस्ट (${parsed.displayDate}, ${parsed.timeLabel}) दर्ज कर ली गई है। समय की पुष्टि के लिए हमारी टीम आपसे शीघ्र संपर्क करेगी।`
          : `Thank you! Your campus visit request (${parsed.displayDate}, ${parsed.timeLabel}) has been logged as a request. Our admissions team will confirm availability shortly.`,
    });
    return {
      handled: true,
      nextState: state,
      outbound,
      addedTags,
      removedTags,
      consentEvents,
      taskToCreate,
      detectedIntent: 'campus_visit',
      usedLlm: false,
    };
  }

  // ============================================================
  // 8. DETERMINISTIC NLU + BOUNDED STRUCTURED LLM FALLBACK
  // ============================================================
  let intent: GssIntent = classifyFreeTextDeterministic(input.text, state);

  if (intent === 'unknown' && input.aiConfig?.apiKey) {
    usedLlm = true;
    try {
      const compactHistory = state.historyJson.slice(-6).map((h) => ({
        role: h.role === 'parent' ? ('user' as const) : ('assistant' as const),
        content: h.text,
      }));
      const classifierPrompt = `${GSS_CORE_SYSTEM_PROMPT}\n\nReturn ONLY JSON: {"intent":"<one of application_submitted,application_not_submitted,application_incomplete,application_payment_pending,exam_confirmed,exam_not_appearing,exam_undecided,exam_schedule,syllabus,exam_pattern,admit_card,eligibility,counselling,school_information,traditional_school_preference,new_school_objection,fees_objection,scholarship_request,hostel_objection,distance_objection,academic_concern,english_concern,nda_interest,prospectus_request,callback_request,human_request,campus_visit,unrelated,unknown>"}`;
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI provider timeout')), input.llmTimeoutMs ?? 4500),
      );
      const gen = await Promise.race([
        generateReply({
          config: input.aiConfig,
          systemPrompt: classifierPrompt,
          messages: compactHistory,
        }),
        timeoutPromise,
      ]);
      const jsonMatch = /\{[\s\S]*\}/.exec(gen.text);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as { intent?: GssIntent };
        if (parsed.intent) {
          intent = parsed.intent;
        }
      }
    } catch {
      providerTimedOut = true;
      intent = 'unknown';
    }
  }

  // Execute validated state transitions from intent
  switch (intent) {
    case 'application_submitted': {
      state.unknownStreak = 0;
      state.applicationStatus = 'submitted';
      state.missedDeadline = false;
      state.applicationConfirmedAt = nowIso;
      state.admissionStage = 'Application submitted';
      addedTags.push('GSS27_APPLICATION_SUBMITTED');
      state = applyScoringAction(state, 'application_submitted');
      state.currentModule = '03_application_submitted';
      state.currentFlowNode = 'node_a1_exam_confirm';
      outbound.push(buildNodeA1Message(outLang, input.scriptOverrides));
      break;
    }

    case 'application_payment_pending':
    case 'application_incomplete': {
      state.unknownStreak = 0;
      state.applicationStatus =
        intent === 'application_payment_pending' ? 'payment_pending' : 'incomplete';
      state.applicationPaymentStatus =
        intent === 'application_payment_pending' ? 'pending' : 'unknown';
      addedTags.push('GSS27_APPLICATION_INCOMPLETE');
      outbound.push({
        kind: 'text',
        body:
          outLang === 'hi'
            ? 'आपके बच्चे का AISSEE आवेदन अभी अधूरा / पेमेंट लंबित है। कृपया आधिकारिक NTA पोर्टल (https://exams.nta.nic.in/sainik-school-society/) पर वर्तमान समय-सीमा जाँच कर आवेदन पूरा करें। (चैट पर कभी भी OTP या बैंक विवरण साझा न करें।)'
            : 'It looks like your AISSEE form is incomplete or payment is pending. Please check current portal status and complete it on the official NTA portal (https://exams.nta.nic.in/sainik-school-society/).',
      });
      respondDynamicDeadlineBranch();
      break;
    }

    case 'application_not_submitted': {
      state.unknownStreak = 0;
      state.applicationStatus = 'not_submitted';
      addedTags.push('GSS27_APPLICATION_NOT_SUBMITTED');
      state.currentModule = '04_application_not_submitted';
      state.currentFlowNode = 'node_b1_reason';
      outbound.push(buildNodeB1ReasonMessage(outLang, input.scriptOverrides));
      break;
    }

    case 'exam_confirmed': {
      state.unknownStreak = 0;
      state.examAppearanceStatus = 'confirmed_by_parent';
      state.admissionStage = 'Exam participation confirmed';
      state = applyScoringAction(state, 'exam_confirmed');
      addedTags.push('GSS27_EXAM_CONFIRMED');
      state.currentModule = '03_application_submitted';
      state.currentFlowNode = 'node_a2_exam_info';
      outbound.push(buildNodeA2Message(outLang, input.scriptOverrides));
      break;
    }

    case 'exam_schedule':
    case 'syllabus':
    case 'exam_pattern':
    case 'admit_card':
    case 'eligibility':
    case 'counselling': {
      state.unknownStreak = 0;
      const keyMap: Record<string, string> = {
        exam_schedule: 'aissee_schedule',
        syllabus: 'aissee_syllabus_class9',
        exam_pattern: 'aissee_pattern_class9',
        admit_card: 'aissee_admit_card',
        eligibility: 'aissee_eligibility_class9',
        counselling: 'aissee_counselling',
      };
      const ans = getKnowledgeAnswer(knowledge, keyMap[intent], outLang);
      outbound.push(buildPostExamInfoButtons(outLang, ans.text));
      break;
    }

    case 'traditional_school_preference': {
      state.unknownStreak = 0;
      state.preferredSchoolType = 'old_sainik_only';
      addedTags.push('GSS27_OLD_SCHOOL_PREFERRED');
      state.currentModule = '10_traditional_school_objection';
      state.currentFlowNode = 'node_d1_traditional';
      outbound.push(buildNodeD1TraditionalObjection(outLang));
      break;
    }

    case 'new_school_objection': {
      state.unknownStreak = 0;
      state.primaryObjection = 'new_school';
      addedTags.push('GSS27_OBJECTION_NEW_SCHOOL');
      state.admissionStage = 'Objection identified';
      outbound.push(
        buildPostMenuButtons(
          outLang,
          outLang === 'hi'
            ? 'जी, पुराने सैनिक स्कूल और न्यू सैनिक स्कूल के संचालन का मॉडल अलग है।\nहमारे प्रिंसिपल ने अपने करियर की शुरुआत RIMC, देहरादून से की थी और राष्ट्रीय मिलिट्री स्कूल, अजमेर के प्रिंसिपल रह चुके हैं।\nगोकुलदास सैनिक स्कूल में भी पढ़ाई, अनुशासन, लीडरशिप और बच्चों के सर्वांगीण विकास पर ध्यान दिया जाता है। सटीक मान्यता विवरण के लिए हमारे सीनियर काउंसलर से बात कर सकते हैं।'
            : 'Traditional Sainik Schools and New Sainik Schools operate under distinct models. Our Principal began his career at RIMC Dehradun and served as Principal of Rashtriya Military School Ajmer. We emphasize academics, discipline and leadership; a senior counsellor can share verified recognition documents with you.',
        ),
      );
      break;
    }

    case 'fees_objection':
    case 'scholarship_request': {
      state.unknownStreak = 0;
      state.primaryObjection = 'fees';
      addedTags.push('GSS27_OBJECTION_FEES');
      if (intent === 'scholarship_request') {
        addedTags.push('GSS27_INTEREST_SCHOLARSHIP');
        state = applyScoringAction(state, 'requested_scholarship');
      } else {
        state = applyScoringAction(state, 'requested_fees');
      }
      state.admissionStage = 'Objection identified';
      const verifiedFees = knowledge.find((k) => k.entryKey === 'gss_class9_fees');
      outbound.push(buildG1FeesObjection(outLang, verifiedFees));
      break;
    }

    case 'english_concern': {
      state.unknownStreak = 0;
      addedTags.push('GSS27_INTEREST_ENGLISH');
      outbound.push({
        kind: 'buttons',
        body:
          outLang === 'hi'
            ? 'जी, कई बच्चों की शुरुआत में इंग्लिश कमजोर होती है। इसीलिए हमारे स्कूल में इंग्लिश कम्युनिकेशन पर विशेष ध्यान दिया जाता है ताकि वे आत्मविश्वास के साथ बातचीत कर सकें।'
            : 'Many students begin with hesitant spoken English. That is why our school focuses specifically on spoken English communication so students gain confidence.',
        buttons: [
          { id: 'gss27_more_details', title: outLang === 'hi' ? 'और जानकारी' : 'More Details' },
          { id: 'gss27_school_videos', title: outLang === 'hi' ? 'स्कूल की वीडियो' : 'School Videos' },
          { id: 'gss27_talk_senior', title: outLang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
        ],
      });
      break;
    }

    case 'nda_interest': {
      state.unknownStreak = 0;
      addedTags.push('GSS27_INTEREST_NDA');
      outbound.push(
        buildPostMenuButtons(
          outLang,
          outLang === 'hi'
            ? 'बहुत अच्छी बात है! NDA की तैयारी के लिए पढ़ाई के साथ इंग्लिश कम्युनिकेशन, आत्मविश्वास, लीडरशिप और शारीरिक फिटनेस जरूरी हैं। हमारा स्कूल भविष्य की प्रतियोगी परीक्षाओं के लिए मजबूत आधार तैयार करने पर केंद्रित है।'
            : 'Wonderful! NDA preparation benefits from strong academics, English communication, confidence, leadership and fitness — our school focuses on building a strong foundation for future competitive exams.',
        ),
      );
      break;
    }

    case 'hostel_objection': {
      state.unknownStreak = 0;
      state.primaryObjection = 'hostel';
      addedTags.push('GSS27_OBJECTION_HOSTEL');
      state.admissionStage = 'Objection identified';
      outbound.push(buildG6HostelConcernsList(outLang));
      break;
    }

    case 'distance_objection': {
      state.unknownStreak = 0;
      state.primaryObjection = 'distance';
      addedTags.push('GSS27_OBJECTION_DISTANCE');
      state.currentFlowNode = 'awaiting_parent_city';
      outbound.push({
        kind: 'text',
        body:
          outLang === 'hi'
            ? 'जी, मैं आपकी चिंता समझ सकती हूँ। आप किस शहर से हैं?'
            : 'I completely understand your concern about distance. Which city are you from?',
      });
      break;
    }

    case 'academic_concern': {
      state.unknownStreak = 0;
      state.primaryObjection = 'academics';
      addedTags.push('GSS27_OBJECTION_ACADEMICS');
      outbound.push(
        buildPostMenuButtons(
          outLang,
          outLang === 'hi'
            ? 'गोकुलदास सैनिक स्कूल, खरगोन में अनुभवी नेतृत्व के मार्गदर्शन में नियमित शैक्षणिक पढ़ाई, इंग्लिश कम्युनिकेशन और प्रतियोगी परीक्षाओं के आधार पर ध्यान दिया जाता है। विस्तृत जानकारी के लिए आप हमारे सीनियर काउंसलर से बात कर सकते हैं।'
            : 'Under experienced leadership, Gokuldas Sainik School focuses on structured academics, English communication and competitive exam foundations. Our senior counsellor can share verified academic curriculum details.',
        ),
      );
      break;
    }

    case 'prospectus_request': {
      state.unknownStreak = 0;
      state = applyScoringAction(state, 'requested_prospectus');
      addedTags.push('GSS27_PROSPECTUS_REQUESTED');
      const pros = mediaAssets.find((a) => a.assetKey === 'media_prospectus');
      if (pros && pros.approvalStatus === 'approved' && pros.approvedUrl) {
        outbound.push({
          kind: 'media',
          mediaType: 'document',
          mediaUrl: pros.approvedUrl,
          filename: 'Gokuldas_Sainik_School_Prospectus.pdf',
          body: `${outLang === 'hi' ? pros.titleHi : pros.titleEn}: ${pros.approvedUrl}`,
        });
      } else {
        taskToCreate = {
          taskType: 'content_request',
          summary: 'Parent requested prospectus via chat; approved URL/document is not yet configured.',
          metadata: { assetKey: 'media_prospectus' },
        };
        outbound.push(buildFlowISeniorCounsellor(outLang));
      }
      break;
    }

    case 'callback_request': {
      state.unknownStreak = 0;
      const parsed = parseCallbackDateTimeIst(input.text, now, outLang);
      if (parsed.ok && parsed.dateIso && parsed.timeLabel) {
        bookCallback(parsed.dateIso, parsed.timeLabel);
      } else {
        state.currentModule = '23_callback_scheduling';
        state.currentFlowNode = 'node_i2_callback_day';
        outbound.push(buildCallbackDayMessage(outLang));
      }
      break;
    }

    case 'human_request': {
      state.unknownStreak = 0;
      handleCounsellorChatNow();
      break;
    }

    case 'campus_visit': {
      state.unknownStreak = 0;
      outbound.push(buildFlowJCampusVisit(outLang));
      break;
    }

    case 'school_information': {
      state.unknownStreak = 0;
      const lowerInfo = input.text.toLowerCase();
      if (/public\s*school|पब्लिक स्कूल|\bgps\b/i.test(lowerInfo)) {
        state.currentModule = 'gps_public_school';
        state.currentFlowNode = 'gps_main_menu';
        addedTags.push('GES_SCHOOL_GPS');
        outbound.push(buildGpsMainMenu(outLang));
      } else if (/sainik|सैनिक|\bgss\b/i.test(lowerInfo)) {
        state.currentModule = '13_school_information_menu';
        state.currentFlowNode = 'flow_f_main_menu';
        addedTags.push('GES_SCHOOL_GSS');
        outbound.push(buildFlowFMainMenu(outLang));
      } else {
        state.currentModule = '00_society_welcome';
        state.currentFlowNode = 'ges_school_selection';
        outbound.push(buildSocietySchoolSelector(outLang));
      }
      break;
    }

    case 'greeting': {
      state.unknownStreak = 0;
      state.currentModule = '00_society_welcome';
      state.currentFlowNode = 'ges_school_selection';
      outbound.push(buildSocietySchoolSelector(outLang));
      break;
    }

    case 'unrelated': {
      state.unknownStreak += 1;
      outbound.push({
        kind: 'buttons',
        body:
          outLang === 'hi'
            ? 'माफ कीजिए, मैं केवल AISSEE 2027 कक्षा 9वीं परीक्षा और गोकुलदास सैनिक स्कूल, खरगोन के प्रवेश से जुड़े प्रश्नों में सहायता कर सकती हूँ। क्या आप नीचे दिए गए विकल्प चुनना चाहेंगे?'
            : 'I specialize in helping with AISSEE 2027 Class 9 examination and Gokuldas Sainik School admissions. Please choose an option below:',
        buttons: [
          { id: 'gss27_explore_school', title: outLang === 'hi' ? 'स्कूल की जानकारी' : 'Explore School' },
          { id: 'gss27_more_exam_info', title: outLang === 'hi' ? 'परीक्षा जानकारी' : 'Exam Info' },
          { id: 'gss27_talk_senior', title: outLang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
        ],
      });
      break;
    }

    default: {
      state.unknownStreak += 1;
      if (state.unknownStreak >= 2) {
        outbound.push(buildFlowISeniorCounsellor(outLang));
      } else {
        outbound.push({
          kind: 'buttons',
          body:
            outLang === 'hi'
              ? 'आपका सवाल महत्वपूर्ण है। मैं आपको गलत जानकारी नहीं देना चाहती।\nक्या आप हमारे स्कूल मेनू से चुनना चाहेंगे या हमारे किसी सीनियर से बात करना चाहेंगे?'
              : "That's an important question, and I want to make sure you receive accurate information.\nWould you like to browse our menu or speak with a senior admissions counsellor?",
          buttons: [
            { id: 'gss27_explore_school', title: outLang === 'hi' ? 'स्कूल की जानकारी' : 'Explore School' },
            { id: 'gss27_talk_senior', title: outLang === 'hi' ? 'सीनियर से बात' : 'Talk to Senior' },
          ],
        });
      }
      break;
    }
  }

  state.leadCategory = recomputeLeadCategory(state);
  state.conversationSummary = buildConversationSummary(state);

  return {
    handled: true,
    nextState: state,
    outbound,
    addedTags,
    removedTags,
    consentEvents,
    taskToCreate,
    handoffToHuman,
    detectedIntent: intent,
    usedLlm,
    providerTimedOut,
  };
}
