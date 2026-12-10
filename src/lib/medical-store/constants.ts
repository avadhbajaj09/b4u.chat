import type { TemplatePayload } from '@/lib/whatsapp/template-validators';
import type { MedicalStoreButtonPayload, MedicalStoreLeadStatus } from './types';

export const MEDICAL_STORE_TARGET = {
  accountEmail: 'thebiryanistudio1@gmail.com',
  authorizedWhatsappNumber: '+918878933778',
  authorizedWhatsappDigits: '918878933778',
  automationName: 'Medical Store Website Automation',
  automationIdentifier: 'medical_store_website_up_v1',
  language: 'hi',
  timezone: 'Asia/Kolkata',
  templateName: 'medical_website_request_update',
} as const;

export const MEDICAL_STORE_PRIVATE_BUCKET = 'medical-store-docs';
export const MEDICAL_STORE_MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export const MEDICAL_STORE_ALLOWED_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export const MEDICAL_STORE_ALLOWED_EXTENSIONS = new Set<string>([
  'jpg',
  'jpeg',
  'png',
  'pdf',
  'csv',
  'xls',
  'xlsx',
]);

export const MEDICAL_STORE_TAGS = [
  { name: 'medical-store', color: '#0ea5e9' },
  { name: 'up-pharmacy', color: '#10b981' },
  { name: 'website-enquiry', color: '#6366f1' },
] as const;

export const MEDICAL_STORE_PIPELINE_NAME = 'Medical Store Website Pipeline';

export const MEDICAL_STORE_LEAD_STATUSES: readonly MedicalStoreLeadStatus[] = [
  'New Enquiry',
  'Information Requested',
  'Website Interested',
  'Qualified',
  'Pricing Requested',
  'Documents Pending',
  'Documents Received — Pending Review',
  'Documents Received',
  'Support Requested',
  'Human Handover',
  'Converted',
  'Closed',
] as const;

export const MEDICAL_STORE_STAGE_COLORS: Record<MedicalStoreLeadStatus, string> = {
  'New Enquiry': '#64748b',
  'Information Requested': '#3b82f6',
  'Website Interested': '#6366f1',
  Qualified: '#10b981',
  'Pricing Requested': '#f59e0b',
  'Documents Pending': '#f97316',
  'Documents Received — Pending Review': '#06b6d4',
  'Documents Received': '#14b8a6',
  'Support Requested': '#8b5cf6',
  'Human Handover': '#ec4899',
  Converted: '#16a34a',
  Closed: '#94a3b8',
};

export const MEDICAL_STORE_CUSTOM_FIELDS = [
  { field_name: 'ms_store_name', field_type: 'text' },
  { field_name: 'ms_store_location', field_type: 'text' },
  { field_name: 'ms_document_status', field_type: 'text' },
  { field_name: 'ms_lead_interest', field_type: 'text' },
  { field_name: 'ms_lead_status', field_type: 'text' },
] as const;

export const MEDICAL_WEBSITE_TEMPLATE_BODY = [
  'मेडिकल स्टोर वेबसाइट संबंधी सूचना',
  'नमस्कार 🙏',
  'आपके द्वारा मेडिकल स्टोर की वेबसाइट के संबंध में मांगी गई जानकारी के अनुसार, वेबसाइट में निम्नलिखित सुविधाएँ शामिल की जा सकती हैं:',
  '✅ ड्रग लाइसेंस की जानकारी',
  '✅ फार्मासिस्ट की जानकारी',
  '✅ दवाइयों का स्टॉक अपडेट',
  '✅ मेडिकल स्टोर का पता',
  '✅ वेबसाइट QR Code',
  'वेबसाइट संबंधी अपनी आवश्यक जानकारी प्राप्त करने के लिए नीचे दिए गए विकल्प का चयन करें।',
].join('\n');

export const MEDICAL_WEBSITE_TEMPLATE_PAYLOAD: TemplatePayload = {
  name: MEDICAL_STORE_TARGET.templateName,
  category: 'Utility',
  language: 'hi',
  body_text: MEDICAL_WEBSITE_TEMPLATE_BODY,
  footer_text: 'धन्यवाद।',
  buttons: [
    { type: 'QUICK_REPLY', text: 'जानकारी प्राप्त करें' },
    { type: 'QUICK_REPLY', text: 'आवश्यक दस्तावेज' },
    { type: 'QUICK_REPLY', text: 'सहायता प्राप्त करें' },
  ],
};

export const MEDICAL_BUTTON_LABELS: Record<MedicalStoreButtonPayload, string> = {
  MS_INFO: 'जानकारी प्राप्त करें',
  MS_DOCUMENTS: 'आवश्यक दस्तावेज',
  MS_SUPPORT: 'सहायता प्राप्त करें',
  MS_CREATE: 'वेबसाइट बनवाएं',
  MS_PRICE: 'कीमत जानें',
  MS_MENU: 'मुख्य मेनू',
  MS_UPLOAD: 'दस्तावेज जमा करें',
  MS_HUMAN: 'टीम से बात करें',
  MS_QUOTE: 'कीमत के लिए संपर्क',
  MS_LATER: 'बाद में भेजेंगे',
  MS_UPLOAD_DONE: 'सभी भेज दिए',
  MS_RULES: 'सरकारी नियम',
  MS_TECH: 'तकनीकी सहायता',
};

export const MEDICAL_LABEL_TO_PAYLOAD: Record<string, MedicalStoreButtonPayload> = {
  // Exact payloads
  MS_INFO: 'MS_INFO',
  MS_DOCUMENTS: 'MS_DOCUMENTS',
  MS_SUPPORT: 'MS_SUPPORT',
  MS_CREATE: 'MS_CREATE',
  MS_PRICE: 'MS_PRICE',
  MS_MENU: 'MS_MENU',
  MS_UPLOAD: 'MS_UPLOAD',
  MS_HUMAN: 'MS_HUMAN',
  MS_QUOTE: 'MS_QUOTE',
  MS_LATER: 'MS_LATER',
  MS_UPLOAD_DONE: 'MS_UPLOAD_DONE',
  MS_RULES: 'MS_RULES',
  MS_TECH: 'MS_TECH',
  // Exact Hindi button titles (in case Meta mirrors title into button.payload)
  'जानकारी प्राप्त करें': 'MS_INFO',
  'आवश्यक दस्तावेज': 'MS_DOCUMENTS',
  'सहायता प्राप्त करें': 'MS_SUPPORT',
  'वेबसाइट बनवाएं': 'MS_CREATE',
  'कीमत जानें': 'MS_PRICE',
  'मुख्य मेनू': 'MS_MENU',
  'दस्तावेज जमा करें': 'MS_UPLOAD',
  'टीम से बात करें': 'MS_HUMAN',
  'कीमत के लिए संपर्क': 'MS_QUOTE',
  'बाद में भेजेंगे': 'MS_LATER',
  'सभी भेज दिए': 'MS_UPLOAD_DONE',
  'सहायता चाहिए': 'MS_SUPPORT',
  'सरकारी नियम': 'MS_RULES',
  'तकनीकी सहायता': 'MS_TECH',
};

export const MEDICAL_SCRIPTS = {
  INFO: [
    'नमस्कार 🙏',
    'हम आपके मेडिकल स्टोर की वेबसाइट लागू सरकारी मानकों के अनुसार तैयार करने में सहायता करेंगे।',
    'वेबसाइट में आपको निम्नलिखित सुविधाएँ मिलेंगी:',
    '✅ ड्रग लाइसेंस की जानकारी',
    '✅ फार्मासिस्ट की जानकारी',
    '✅ दवाइयों का स्टॉक अपडेट',
    '✅ मेडिकल स्टोर का पता',
    '✅ मोबाइल फ्रेंडली वेबसाइट',
    '✅ वेबसाइट QR Code',
    '✅ आसान एडमिन पैनल',
    '✅ तकनीकी सहायता',
    'कृपया नीचे दिए गए विकल्प का चयन करें।',
  ].join('\n'),

  CREATE_ASK_NAME: [
    'बहुत धन्यवाद! 🙏',
    'कृपया अपने मेडिकल स्टोर का नाम बताएं।',
  ].join('\n'),

  CREATE_ASK_LOCATION: 'आपका मेडिकल स्टोर किस शहर और जिले में स्थित है?',

  CREATE_COMPLETE: [
    'धन्यवाद! आपकी वेबसाइट संबंधी जानकारी हमें प्राप्त हो गई है। ✅',
    'हमारी टीम आपकी आवश्यकता की समीक्षा करके आपसे संपर्क करेगी।',
    'यदि आप चाहें तो वेबसाइट के लिए आवश्यक दस्तावेज भी जमा कर सकते हैं।',
  ].join('\n'),

  PRICE_DYNAMIC_FALLBACK: [
    'मेडिकल स्टोर की वेबसाइट की कीमत आपकी आवश्यक सुविधाओं के अनुसार निर्धारित की जाएगी।',
    'सही जानकारी के लिए कृपया नीचे दिए गए विकल्प का चयन करें।',
  ].join('\n'),

  DOCUMENTS_CHECKLIST: [
    '📋 वेबसाइट तैयार करने के लिए आवश्यक जानकारी:',
    'मेडिकल स्टोर का नाम',
    'ड्रग लाइसेंस नंबर एवं कॉपी',
    'लाइसेंस धारक का नाम',
    'फार्मासिस्ट का नाम',
    'फार्मासिस्ट रजिस्ट्रेशन नंबर',
    'फार्मासिस्ट की फोटो',
    'मेडिकल स्टोर का पूरा पता',
    'दवाइयों की स्टॉक लिस्ट',
    'मेडिकल स्टोर की फोटो (यदि उपलब्ध हो)',
    'इनमें से लागू सरकारी निर्देशों के अनुसार आवश्यक जानकारी वेबसाइट पर शामिल की जाएगी।',
    'दस्तावेज जमा करने के लिए नीचे दिए गए विकल्प का चयन करें।',
  ].join('\n'),

  UPLOAD_PROMPT: [
    'कृपया वेबसाइट तैयार करने के लिए संबंधित दस्तावेज फोटो, PDF या Excel फाइल के रूप में भेजें।',
    'आप एक-एक करके दस्तावेज भेज सकते हैं।',
    'कृपया केवल अधिकृत व्यवसाय संबंधी दस्तावेज साझा करें। आधार कार्ड, बैंक विवरण, OTP या पासवर्ड न भेजें।',
  ].join('\n'),

  UPLOAD_ACK: [
    '✅ आपका दस्तावेज प्राप्त हो गया है।',
    'आप अन्य दस्तावेज भी भेज सकते हैं।',
  ].join('\n'),

  UPLOAD_DONE: [
    'धन्यवाद! 🙏',
    'आपके द्वारा भेजे गए दस्तावेज हमें प्राप्त हो गए हैं।',
    'हमारी टीम दस्तावेजों की समीक्षा करके वेबसाइट तैयार करने की आगे की प्रक्रिया के लिए आपसे संपर्क करेगी।',
  ].join('\n'),

  DOCUMENTS_LATER: [
    'कोई बात नहीं। 😊',
    'आप अपनी सुविधा के अनुसार दस्तावेज बाद में भी भेज सकते हैं।',
    'जब दस्तावेज तैयार हो जाएं, नीचे दिए गए विकल्प का चयन करें।',
  ].join('\n'),

  SUPPORT_MENU: [
    'नमस्कार 🙏',
    'हम आपकी सहायता के लिए उपलब्ध हैं।',
    'कृपया बताएं कि आपको किस विषय में सहायता चाहिए?',
  ].join('\n'),

  GOVERNMENT_RULES: [
    'उत्तर प्रदेश में मेडिकल स्टोर की वेबसाइट संबंधी लागू FSDA निर्देशों के अनुसार आवश्यक जानकारी वेबसाइट पर उपलब्ध कराने की व्यवस्था की जा सकती है।',
    'हम संबंधित सरकारी मानकों के अनुसार वेबसाइट तैयार करने में आपकी सहायता करेंगे।',
    'यदि आपको सरकारी निर्देशों या आवश्यक दस्तावेजों की अधिक जानकारी चाहिए, तो हमारी टीम से संपर्क करें।',
  ].join('\n'),

  TECH_SUPPORT_ASK: [
    'कृपया अपनी समस्या या आवश्यकता लिखकर भेजें।',
    'आप चाहें तो स्क्रीनशॉट, फोटो या वॉइस नोट भी भेज सकते हैं।',
    'हमारी टीम आपकी सहायता करेगी।',
  ].join('\n'),

  TECH_SUPPORT_ACK: [
    'धन्यवाद! आपका तकनीकी सहायता अनुरोध हमें प्राप्त हो गया है। ✅',
    'हमारी सपोर्ट टीम इसे देखकर जल्द आपसे संपर्क करेगी।',
  ].join('\n'),

  HUMAN_HANDOVER: [
    'धन्यवाद! 🙏',
    'आपकी सहायता का अनुरोध हमारी टीम को भेज दिया गया है।',
    'हमारी टीम उपलब्ध होते ही आपसे संपर्क करेगी।',
  ].join('\n'),

  MAIN_MENU: [
    'नमस्कार 🙏',
    'मेडिकल स्टोर वेबसाइट संबंधी सहायता के लिए कृपया नीचे दिए गए विकल्प का चयन करें।',
  ].join('\n'),
} as const;
