import {
  MEDICAL_BUTTON_LABELS,
  MEDICAL_LABEL_TO_PAYLOAD,
  MEDICAL_SCRIPTS,
  MEDICAL_STORE_TARGET,
} from './constants';
import type {
  MedicalStoreButtonPayload,
  MedicalStoreButtonSpec,
  MedicalStoreLeadState,
  MedicalStoreTurnInput,
  MedicalStoreTurnOutcome,
} from './types';

function btn(id: MedicalStoreButtonPayload): MedicalStoreButtonSpec {
  return { id, title: MEDICAL_BUTTON_LABELS[id] };
}

export function isWithinCustomerServiceWindow(
  lastInboundAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastInboundAt) return true; // Current inbound just opened a 24h CSW
  const parsed = Date.parse(lastInboundAt);
  if (!Number.isFinite(parsed)) return true;
  return now.getTime() - parsed <= 24 * 60 * 60 * 1000;
}

export function normalizeMedicalPayload(args: {
  interactiveReplyId?: string | null;
  buttonPayload?: string | null;
  buttonText?: string | null;
  inboundText?: string | null;
  hasActiveContext: boolean;
}): MedicalStoreButtonPayload | null {
  const explicitCandidates = [
    args.interactiveReplyId,
    args.buttonPayload,
    args.buttonText,
  ]
    .map((v) => (v ?? '').trim())
    .filter(Boolean);

  for (const candidate of explicitCandidates) {
    if (MEDICAL_LABEL_TO_PAYLOAD[candidate]) {
      return MEDICAL_LABEL_TO_PAYLOAD[candidate];
    }
    const upper = candidate.toUpperCase();
    if (MEDICAL_LABEL_TO_PAYLOAD[upper]) {
      return MEDICAL_LABEL_TO_PAYLOAD[upper];
    }
  }

  const clean = (args.inboundText ?? '').trim();
  if (!clean) return null;

  if (MEDICAL_LABEL_TO_PAYLOAD[clean]) {
    return MEDICAL_LABEL_TO_PAYLOAD[clean];
  }
  const upperClean = clean.toUpperCase();
  if (MEDICAL_LABEL_TO_PAYLOAD[upperClean]) {
    return MEDICAL_LABEL_TO_PAYLOAD[upperClean];
  }

  // Text shortcuts apply ONLY within an active medical store conversation/template context
  // so unrelated messages on the business number are never hijacked.
  if (!args.hasActiveContext) {
    return null;
  }

  const lower = clean.toLowerCase();
  if (/^(menu|main menu|मुख्य मेनू|मेनू|start|hi|hello|namaste|नमस्कार)$/i.test(lower)) {
    return 'MS_MENU';
  }
  if (/^(जानकारी|info|information|website|वेबसाइट|features)$/i.test(lower)) {
    return 'MS_INFO';
  }
  if (/^(दस्तावेज|document|documents|docs|doc list)$/i.test(lower)) {
    return 'MS_DOCUMENTS';
  }
  if (/^(सहायता|help|support|sahayata)$/i.test(lower)) {
    return 'MS_SUPPORT';
  }
  if (/^(कीमत|price|pricing|cost|rate|kitne ka|kitna kharch)$/i.test(lower)) {
    return 'MS_PRICE';
  }
  if (/^(नियम|rules|fsda|sarkari niyam|government rules)$/i.test(lower)) {
    return 'MS_RULES';
  }
  if (/^(टीम|agent|human|baat karni hai|team se baat|talk to team)$/i.test(lower)) {
    return 'MS_HUMAN';
  }

  return null;
}

export function isMedicalTemplateContext(contextTemplateName?: string | null): boolean {
  return contextTemplateName === MEDICAL_STORE_TARGET.templateName;
}

/**
 * Pure deterministic Hindi state machine for Medical Store Website Automation.
 * Zero LLM dependency for button flows, sub-millisecond routing.
 */
export function processMedicalStoreTurn(
  input: MedicalStoreTurnInput,
): MedicalStoreTurnOutcome {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const baseLead: MedicalStoreLeadState = {
    ...input.lead,
    lastInboundMessageId: input.messageId,
    lastInboundAt: nowIso,
  };

  // Strict per-conversation human-handover pause guard
  if (baseLead.automationPaused) {
    return {
      handled: false,
      reason: 'conversation_automation_paused',
      nextLead: baseLead,
    };
  }

  const fromTemplate = isMedicalTemplateContext(input.contextTemplateName);
  const hasActiveContext =
    fromTemplate ||
    baseLead.flowStage !== 'idle' ||
    Boolean(baseLead.selectedButton) ||
    Boolean(baseLead.templateName === MEDICAL_STORE_TARGET.templateName);

  const payload = normalizeMedicalPayload({
    interactiveReplyId: input.interactiveReplyId,
    buttonPayload: input.buttonPayload,
    buttonText: input.buttonText,
    inboundText: input.inboundText,
    hasActiveContext,
  });

  // Never hijack unrelated messages when customer is not replying to our
  // template/buttons or inside an active Medical Store flow stage.
  if (!payload && baseLead.flowStage === 'idle' && !fromTemplate) {
    return {
      handled: false,
      reason: 'unrelated_conversation_ignored',
      nextLead: input.lead,
    };
  }

  const leadWithTemplate: MedicalStoreLeadState = {
    ...baseLead,
    templateName: baseLead.templateName ?? (fromTemplate ? MEDICAL_STORE_TARGET.templateName : baseLead.templateName),
    selectedButton: payload ?? baseLead.selectedButton,
  };

  // Handle explicit button/command payloads at ANY stage without losing submitted details
  if (payload) {
    switch (payload) {
      case 'MS_MENU': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
          },
          replyText: MEDICAL_SCRIPTS.MAIN_MENU,
          interactiveButtons: [btn('MS_INFO'), btn('MS_DOCUMENTS'), btn('MS_SUPPORT')],
        };
      }

      case 'MS_INFO': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
            leadStatus:
              leadWithTemplate.leadStatus === 'Qualified' ||
              leadWithTemplate.leadStatus === 'Documents Received — Pending Review'
                ? leadWithTemplate.leadStatus
                : 'Information Requested',
            customerRequirement:
              leadWithTemplate.customerRequirement ?? 'मेडिकल स्टोर वेबसाइट जानकारी',
          },
          replyText: MEDICAL_SCRIPTS.INFO,
          interactiveButtons: [btn('MS_CREATE'), btn('MS_PRICE'), btn('MS_MENU')],
        };
      }

      case 'MS_CREATE': {
        if (leadWithTemplate.storeName && leadWithTemplate.storeLocation) {
          const nextLead: MedicalStoreLeadState = {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
            leadStatus: 'Qualified',
            customerRequirement: 'Website Development',
          };
          return {
            handled: true,
            nextLead,
            replyText: MEDICAL_SCRIPTS.CREATE_COMPLETE,
            interactiveButtons: [btn('MS_UPLOAD'), btn('MS_DOCUMENTS'), btn('MS_HUMAN')],
            ownerNotificationEvent: 'website_development_requested',
          };
        }

        if (leadWithTemplate.storeName && !leadWithTemplate.storeLocation) {
          return {
            handled: true,
            nextLead: {
              ...leadWithTemplate,
              flowStage: 'awaiting_store_location',
              pendingAction: 'create_website',
              leadStatus: 'Website Interested',
              customerRequirement: 'Website Development',
            },
            replyText: MEDICAL_SCRIPTS.CREATE_ASK_LOCATION,
          };
        }

        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'awaiting_store_name',
            pendingAction: 'create_website',
            leadStatus: 'Website Interested',
            customerRequirement: 'Website Development',
          },
          replyText: MEDICAL_SCRIPTS.CREATE_ASK_NAME,
        };
      }

      case 'MS_PRICE': {
        const cfg = input.priceConfig;
        let priceReply: string = MEDICAL_SCRIPTS.PRICE_DYNAMIC_FALLBACK;
        if (cfg && Array.isArray(cfg.tiers) && cfg.tiers.length > 0) {
          const lines = cfg.tiers.map(
            (tier) =>
              `✅ ${tier.name}: ${tier.price}${tier.description ? ` (${tier.description})` : ''}`,
          );
          priceReply = [
            'मेडिकल स्टोर वेबसाइट की निर्धारित जानकारी:',
            ...lines,
            cfg.note?.trim() || 'अधिक जानकारी के लिए नीचे दिए गए विकल्प का चयन करें।',
          ].join('\n');
        }
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
            leadStatus: 'Pricing Requested',
            customerRequirement:
              leadWithTemplate.customerRequirement ?? 'वेबसाइट कीमत की जानकारी',
          },
          replyText: priceReply,
          interactiveButtons: [btn('MS_QUOTE'), btn('MS_CREATE'), btn('MS_MENU')],
        };
      }

      case 'MS_QUOTE': {
        if (!leadWithTemplate.storeName) {
          return {
            handled: true,
            nextLead: {
              ...leadWithTemplate,
              flowStage: 'awaiting_store_name',
              pendingAction: 'pricing_quote',
              leadStatus: 'Pricing Requested',
              customerRequirement: 'वेबसाइट कीमत / कोटेशन अनुरोध',
            },
            replyText: MEDICAL_SCRIPTS.CREATE_ASK_NAME,
          };
        }
        if (!leadWithTemplate.storeLocation) {
          return {
            handled: true,
            nextLead: {
              ...leadWithTemplate,
              flowStage: 'awaiting_store_location',
              pendingAction: 'pricing_quote',
              leadStatus: 'Pricing Requested',
              customerRequirement: 'वेबसाइट कीमत / कोटेशन अनुरोध',
            },
            replyText: MEDICAL_SCRIPTS.CREATE_ASK_LOCATION,
          };
        }
        const nextLead: MedicalStoreLeadState = {
          ...leadWithTemplate,
          flowStage: 'menu',
          pendingAction: null,
          leadStatus: 'Pricing Requested',
          customerRequirement: 'वेबसाइट कीमत / कोटेशन अनुरोध',
        };
        return {
          handled: true,
          nextLead,
          replyText: MEDICAL_SCRIPTS.CREATE_COMPLETE,
          interactiveButtons: [btn('MS_UPLOAD'), btn('MS_DOCUMENTS'), btn('MS_HUMAN')],
          ownerNotificationEvent: 'quotation_requested',
        };
      }

      case 'MS_DOCUMENTS': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
          },
          replyText: MEDICAL_SCRIPTS.DOCUMENTS_CHECKLIST,
          interactiveButtons: [btn('MS_UPLOAD'), btn('MS_LATER'), btn('MS_MENU')],
        };
      }

      case 'MS_UPLOAD': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'awaiting_documents',
            pendingAction: null,
            documentStatus:
              leadWithTemplate.documentsReceived > 0
                ? leadWithTemplate.documentStatus
                : 'Awaiting Upload',
          },
          replyText: MEDICAL_SCRIPTS.UPLOAD_PROMPT,
        };
      }

      case 'MS_UPLOAD_DONE': {
        const nextLead: MedicalStoreLeadState = {
          ...leadWithTemplate,
          flowStage: 'menu',
          pendingAction: null,
          documentStatus: 'Documents Received — Pending Review',
          leadStatus: 'Documents Received — Pending Review' as unknown as MedicalStoreLeadState['leadStatus'],
        };
        return {
          handled: true,
          nextLead,
          replyText: MEDICAL_SCRIPTS.UPLOAD_DONE,
          ownerNotificationEvent: 'documents_completed',
        };
      }

      case 'MS_LATER': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
            documentStatus: 'Documents Pending',
            leadStatus: 'Documents Pending',
          },
          replyText: MEDICAL_SCRIPTS.DOCUMENTS_LATER,
          interactiveButtons: [btn('MS_UPLOAD'), btn('MS_HUMAN'), btn('MS_MENU')],
        };
      }

      case 'MS_SUPPORT': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
            leadStatus: 'Support Requested',
          },
          replyText: MEDICAL_SCRIPTS.SUPPORT_MENU,
          interactiveButtons: [btn('MS_RULES'), btn('MS_TECH'), btn('MS_HUMAN')],
        };
      }

      case 'MS_RULES': {
        const kbPart = input.verifiedKbSummaryHi?.trim()
          ? `\n\n📌 सत्यापित जानकारी:\n${input.verifiedKbSummaryHi.trim()}`
          : '';
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'menu',
            pendingAction: null,
            leadStatus: 'Support Requested',
            customerRequirement:
              leadWithTemplate.customerRequirement ?? 'सरकारी नियम / FSDA जानकारी',
          },
          replyText: `${MEDICAL_SCRIPTS.GOVERNMENT_RULES}${kbPart}`,
          interactiveButtons: [btn('MS_DOCUMENTS'), btn('MS_CREATE'), btn('MS_HUMAN')],
        };
      }

      case 'MS_TECH': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'awaiting_support_message',
            pendingAction: null,
            leadStatus: 'Support Requested',
          },
          replyText: MEDICAL_SCRIPTS.TECH_SUPPORT_ASK,
        };
      }

      case 'MS_HUMAN': {
        return {
          handled: true,
          nextLead: {
            ...leadWithTemplate,
            flowStage: 'human_handover',
            pendingAction: null,
            conversationStatus: 'Human Handover',
            leadStatus: 'Human Handover',
            automationPaused: true,
          },
          replyText: MEDICAL_SCRIPTS.HUMAN_HANDOVER,
          ownerNotificationEvent: 'human_handover_requested',
          pauseConversationAutomation: true,
        };
      }
    }
  }

  // Handle stage-specific free text or attachment replies
  const cleanText = input.inboundText.trim();

  if (baseLead.flowStage === 'awaiting_store_name') {
    if (!cleanText) {
      return {
        handled: true,
        nextLead: leadWithTemplate,
        replyText: MEDICAL_SCRIPTS.CREATE_ASK_NAME,
      };
    }

    // If store location is already stored (e.g., returning customer), complete directly
    if (leadWithTemplate.storeLocation) {
      const isQuote = leadWithTemplate.pendingAction === 'pricing_quote';
      return {
        handled: true,
        nextLead: {
          ...leadWithTemplate,
          storeName: cleanText,
          flowStage: 'menu',
          pendingAction: null,
          leadStatus: isQuote ? 'Pricing Requested' : 'Qualified',
          customerRequirement: isQuote ? 'वेबसाइट कीमत / कोटेशन अनुरोध' : 'Website Development',
        },
        replyText: MEDICAL_SCRIPTS.CREATE_COMPLETE,
        interactiveButtons: [btn('MS_UPLOAD'), btn('MS_DOCUMENTS'), btn('MS_HUMAN')],
        ownerNotificationEvent: isQuote ? 'quotation_requested' : 'website_development_requested',
      };
    }

    return {
      handled: true,
      nextLead: {
        ...leadWithTemplate,
        storeName: cleanText,
        flowStage: 'awaiting_store_location',
      },
      replyText: MEDICAL_SCRIPTS.CREATE_ASK_LOCATION,
    };
  }

  if (baseLead.flowStage === 'awaiting_store_location') {
    if (!cleanText) {
      return {
        handled: true,
        nextLead: leadWithTemplate,
        replyText: MEDICAL_SCRIPTS.CREATE_ASK_LOCATION,
      };
    }

    const isQuote = leadWithTemplate.pendingAction === 'pricing_quote';
    return {
      handled: true,
      nextLead: {
        ...leadWithTemplate,
        storeLocation: cleanText,
        flowStage: 'menu',
        pendingAction: null,
        leadStatus: isQuote ? 'Pricing Requested' : 'Qualified',
        customerRequirement: isQuote ? 'वेबसाइट कीमत / कोटेशन अनुरोध' : 'Website Development',
      },
      replyText: MEDICAL_SCRIPTS.CREATE_COMPLETE,
      interactiveButtons: [btn('MS_UPLOAD'), btn('MS_DOCUMENTS'), btn('MS_HUMAN')],
      ownerNotificationEvent: isQuote ? 'quotation_requested' : 'website_development_requested',
    };
  }

  if (baseLead.flowStage === 'awaiting_documents') {
    if (input.documentSavedSuccessfully) {
      return {
        handled: true,
        nextLead: {
          ...leadWithTemplate,
          documentsReceived: leadWithTemplate.documentsReceived + 1,
          documentStatus: 'Documents Uploading',
        },
        replyText: MEDICAL_SCRIPTS.UPLOAD_ACK,
        interactiveButtons: [
          btn('MS_UPLOAD_DONE'),
          btn('MS_LATER'),
          { id: 'MS_SUPPORT', title: 'सहायता चाहिए' },
        ],
      };
    }

    if (input.documentValidationErrorHi) {
      return {
        handled: true,
        nextLead: leadWithTemplate,
        replyText: input.documentValidationErrorHi,
        interactiveButtons: [btn('MS_LATER'), btn('MS_SUPPORT'), btn('MS_MENU')],
      };
    }

    return {
      handled: true,
      nextLead: leadWithTemplate,
      replyText: MEDICAL_SCRIPTS.UPLOAD_PROMPT,
      interactiveButtons: [btn('MS_LATER'), btn('MS_SUPPORT'), btn('MS_MENU')],
    };
  }

  if (baseLead.flowStage === 'awaiting_support_message') {
    const voiceNoteNote =
      input.messageType === 'audio'
        ? input.voiceTranscriptionStatus?.configured && input.voiceTranscriptionStatus.transcript
          ? `वॉइस नोट ट्रांसक्रिप्ट: ${input.voiceTranscriptionStatus.transcript}`
          : 'वॉइस नोट सुरक्षित रूप से सेव कर लिया गया है और हमारी सपोर्ट टीम को भेज दिया गया है।'
        : '';

    return {
      handled: true,
      nextLead: {
        ...leadWithTemplate,
        flowStage: 'menu',
        leadStatus: 'Support Requested',
        customerRequirement: cleanText || voiceNoteNote || 'तकनीकी सहायता अनुरोध',
      },
      replyText: voiceNoteNote
        ? `${MEDICAL_SCRIPTS.TECH_SUPPORT_ACK}\n${voiceNoteNote}`
        : MEDICAL_SCRIPTS.TECH_SUPPORT_ACK,
      interactiveButtons: [btn('MS_HUMAN'), btn('MS_MENU')],
      createSupportTicket: true,
      ownerNotificationEvent: 'support_ticket_created',
    };
  }

  // Fallback for direct manual replies right after receiving the initial template
  if (fromTemplate || baseLead.flowStage === 'menu') {
    return {
      handled: true,
      nextLead: {
        ...leadWithTemplate,
        flowStage: 'menu',
        customerRequirement:
          leadWithTemplate.customerRequirement ?? (cleanText || 'मेडिकल स्टोर वेबसाइट जानकारी'),
      },
      replyText: MEDICAL_SCRIPTS.MAIN_MENU,
      interactiveButtons: [btn('MS_INFO'), btn('MS_DOCUMENTS'), btn('MS_SUPPORT')],
    };
  }

  return {
    handled: false,
    reason: 'no_matching_medical_store_state',
    nextLead: input.lead,
  };
}
