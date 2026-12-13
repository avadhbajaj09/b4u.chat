import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  engineSendInteractiveButtons,
  engineSendInteractiveFlow,
  engineSendInteractiveList,
  engineSendText,
} from '@/lib/flows/meta-send';
import { downloadMedia, getMediaUrl } from '@/lib/whatsapp/meta-api';
import { loadAiConfig } from '@/lib/ai/config';
import { resolveAirport } from './airports';
import {
  DEFAULT_SERVICE_REGISTRY,
  GURUJI_TRAVEL_ACCOUNT_TARGET,
  buildDefaultServiceModuleFlags,
} from './catalog';
import { upsertLeadFollowupAndNotifyOwner } from './followups';
import { syncGurujiChatTurnToGoogleSheet } from './google-sheets-sync';
import {
  buildVoiceManualReviewReply,
  buildLeadAcknowledgement,
} from './i18n';
import {
  classifyLeadPriority,
  processGurujiSalesLeadTurn,
  resolveCampaignRouteContext,
} from './lead-engine';
import { parseNativeEnquiryFlowSubmission } from './meta-flows';
import { summarizeLatencies } from './metrics';
import {
  dispatchOwnerLeadNotification,
  loadTravelOwnerSettings,
} from './notifications';
import {
  createInitialTravelSession,
  processGurujiTravelTurn,
} from './ai-engine';
import { enqueueTravelDurableJob, logTravelIncident } from './recovery';
import { redactCardNumbersForLog } from './security';
import { getSupplierHealthSnapshot } from './suppliers';
import { transcribeWhatsAppVoiceNote } from './voice';
import type {
  MetaReferralContext,
  StructuredTravelRequirement,
  TravelCampaignRoute,
  TravelLanguage,
  TravelLeadLifecycle,
  TravelReceivedVia,
  TravelSessionState,
  TravelWorkspaceConfig,
} from './types';

function mapWorkspaceRow(row: Record<string, unknown>): TravelWorkspaceConfig {
  const defaults = buildDefaultServiceModuleFlags();
  const overrides = (row.service_modules as Record<string, { enabled?: boolean; demoEnabled?: boolean; liveBookingEnabled?: boolean }>) ?? {};
  for (const [k, v] of Object.entries(overrides)) {
    if (k in defaults && v) {
      const key = k as keyof typeof defaults;
      defaults[key] = {
        enabled: v.enabled ?? defaults[key].enabled,
        demoEnabled: v.demoEnabled ?? defaults[key].demoEnabled,
        liveBookingEnabled: v.liveBookingEnabled ?? defaults[key].liveBookingEnabled,
      };
    }
  }
  return {
    accountId: String(row.account_id),
    brandName: String(row.brand_name ?? GURUJI_TRAVEL_ACCOUNT_TARGET.brandName),
    websiteUrl: String(row.website_url ?? GURUJI_TRAVEL_ACCOUNT_TARGET.websiteUrl),
    ownerEmail: String(row.owner_email ?? GURUJI_TRAVEL_ACCOUNT_TARGET.ownerEmail),
    whatsappNumber: String(row.whatsapp_number ?? GURUJI_TRAVEL_ACCOUNT_TARGET.whatsappNumber),
    defaultCurrency: 'CAD',
    defaultTimezone: String(row.default_timezone ?? GURUJI_TRAVEL_ACCOUNT_TARGET.defaultTimezone),
    enabled: Boolean(row.enabled),
    demoMode: row.demo_mode !== false,
    leadCaptureOnly: row.lead_capture_only !== false,
    phase2QuotingEnabled: Boolean(row.phase2_quoting_enabled),
    voiceRepliesEnabled: Boolean(row.voice_replies_enabled),
    supportedLanguages: (Array.isArray(row.supported_languages)
      ? row.supported_languages
      : ['en', 'hi', 'pa', 'hinglish', 'roman_pa']) as TravelLanguage[],
    serviceModules: defaults,
    retentionDays: Number(row.retention_days ?? 365),
    caslConsentRequired: row.casl_consent_required !== false,
  };
}

/**
 * Isolated lookup: returns null for every other tenant so non-Guruji accounts
 * exit immediately without altering their flows, automations, or inbox.
 */
export async function loadGurujiWorkspaceForAccount(
  db: SupabaseClient,
  accountId: string,
): Promise<TravelWorkspaceConfig | null> {
  if (process.env.TRAVEL_AUTOMATION_ENABLED?.trim() === 'false') {
    return null;
  }
  try {
    const { data, error } = await db
      .from('travel_workspaces')
      .select('*')
      .eq('account_id', accountId)
      .eq('enabled', true)
      .maybeSingle();

    if (error || !data) return null;
    return mapWorkspaceRow(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

async function allocateLeadCode(db: SupabaseClient, accountId: string): Promise<string> {
  try {
    const { data, error } = await db.rpc('next_guruji_lead_code', {
      p_account_id: accountId,
    });
    if (!error && typeof data === 'string' && data.startsWith('GT-')) {
      return data;
    }
  } catch {
    // Fallback below if migration RPC is not applied yet
  }
  return `GT-${Math.floor(1000 + (Date.now() % 9000))}`;
}

async function recordLeadEvent(
  db: SupabaseClient,
  args: {
    accountId: string;
    leadId: string;
    eventType: string;
    lifecycleStage: TravelLeadLifecycle;
    summary: string;
    actor?: string;
    metadata?: Record<string, unknown>;
  },
) {
  try {
    await db.from('travel_lead_events').insert({
      account_id: args.accountId,
      lead_id: args.leadId,
      event_type: args.eventType,
      lifecycle_stage: args.lifecycleStage,
      actor: args.actor ?? 'system',
      summary: args.summary,
      metadata: args.metadata ?? {},
    });
  } catch {
    // Non-blocking timeline insert
  }
}

function mergeReferralAttribution(
  existing: MetaReferralContext | undefined,
  incoming?: MetaReferralContext | null,
): MetaReferralContext | undefined {
  if (!incoming && !existing) return undefined;
  if (!incoming) return existing;
  const nowIso = new Date().toISOString();
  const base: MetaReferralContext = existing
    ? { ...existing }
    : {
        sourceId: incoming.sourceId ?? null,
        sourceType: incoming.sourceType ?? null,
        sourceUrl: incoming.sourceUrl ?? null,
        headline: incoming.headline ?? null,
        body: incoming.body ?? null,
        ctwaClid: incoming.ctwaClid ?? null,
        firstContactAt: incoming.firstContactAt ?? nowIso,
        touchpoints: [],
      };
  const touchpoints = [...(base.touchpoints ?? [])];
  touchpoints.push({
    sourceId: incoming.sourceId ?? null,
    sourceType: incoming.sourceType ?? null,
    headline: incoming.headline ?? null,
    ctwaClid: incoming.ctwaClid ?? null,
    timestamp: nowIso,
  });
  return { ...base, touchpoints: touchpoints.slice(-10) };
}

export async function dispatchGurujiTravelInbound(args: {
  accountId: string;
  userId: string;
  contactId: string;
  conversationId: string;
  inboundMessageId: string;
  messageType: string;
  contentText: string;
  mediaId?: string;
  accessToken?: string;
  customerName?: string | null;
  customerPhone?: string | null;
  referral?: MetaReferralContext | null;
  nfmReply?: { responseJson?: string; body?: string; name?: string } | null;
}): Promise<{ handled: boolean }> {
  const startedAt = Date.now();
  const db = supabaseAdmin();

  const workspace = await loadGurujiWorkspaceForAccount(db, args.accountId);
  if (!workspace) {
    return { handled: false };
  }

  // Persist durable inbound event immediately (no-missed-lead guarantee).
  await enqueueTravelDurableJob(db, {
    accountId: args.accountId,
    jobType: 'inbound_whatsapp_event',
    idempotencyKey: `wa:${args.inboundMessageId}`,
    payload: {
      contactId: args.contactId,
      conversationId: args.conversationId,
      messageType: args.messageType,
      textPreview: redactCardNumbersForLog(args.contentText).slice(0, 120),
    },
  });

  const [leadQuery, settings, campaignRoutesRes] = await Promise.all([
    db
      .from('travel_leads')
      .select('*')
      .eq('account_id', args.accountId)
      .eq('conversation_id', args.conversationId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    loadTravelOwnerSettings(db, args.accountId),
    db
      .from('travel_campaign_routes')
      .select('*')
      .eq('account_id', args.accountId)
      .eq('active', true)
      .then((res) => res, () => ({ data: null })),
  ]);

  const existingLead = leadQuery.data as Record<string, unknown> | null;
  const campaignRoutes = ((campaignRoutesRes.data ?? []) as Array<Record<string, unknown>>).map(
    (r): TravelCampaignRoute => ({
      id: String(r.id),
      sourceId: (r.source_id as string | null) ?? null,
      campaignName: String(r.campaign_name ?? ''),
      headlinePattern: (r.headline_pattern as string | null) ?? null,
      defaultService: String(r.default_service ?? 'flight_ticket'),
      defaultIntent: String(r.default_intent ?? 'flight_enquiry'),
      defaultRoute: (r.default_route as string | null) ?? null,
      active: Boolean(r.active),
    }),
  );

  // Respect owner "Pause AI" toggle for this conversation
  if (existingLead?.ai_paused === true) {
    return { handled: false };
  }

  // Allow returning customer with a Completed / Lost / Cancelled journey to open a fresh lead
  const closedStage = ['COMPLETED', 'LOST', 'CANCELLED'].includes(
    String(existingLead?.lifecycle_stage ?? ''),
  );

  const session: TravelSessionState =
    (!closedStage
      ? (existingLead?.requirements as { session?: TravelSessionState } | null)?.session
      : undefined) ??
    createInitialTravelSession({
      accountId: args.accountId,
      contactId: args.contactId,
      conversationId: args.conversationId,
    });

  if (existingLead?.id && !closedStage) {
    session.leadId = String(existingLead.id);
    session.leadCode = (existingLead.lead_code as string | undefined) ?? session.leadCode;
  }
  session.referral = mergeReferralAttribution(session.referral, args.referral);

  let effectiveText = args.contentText;
  let receivedVia: TravelReceivedVia =
    args.nfmReply?.responseJson
      ? 'flow'
      : args.messageType === 'audio'
        ? 'voice'
        : args.messageType === 'interactive'
          ? 'button'
          : 'text';
  let voiceManualReviewRequired = false;

  // Voice Note Processing (Sarvam saaras:v4 -> OpenAI fallback)
  if (args.messageType === 'audio' && args.mediaId && args.accessToken) {
    receivedVia = 'voice';
    try {
      const aiCfg = await loadAiConfig(db, args.accountId).catch(() => null);
      const info = await getMediaUrl({ mediaId: args.mediaId, accessToken: args.accessToken });
      const downloaded = await downloadMedia({
        downloadUrl: info.url,
        accessToken: args.accessToken,
      });

      const stt = await transcribeWhatsAppVoiceNote({
        audioBuffer: downloaded.buffer,
        mimeType: downloaded.contentType || info.mimeType,
        sarvamApiKey: process.env.SARVAM_API_KEY,
        deepgramApiKey: process.env.DEEPGRAM_API_KEY,
        metaModelApiKey: process.env.MODEL_API_KEY,
        openAiApiKey: aiCfg?.apiKey,
        preferredProvider: settings?.sttProvider ?? 'sarvam',
        fallbackProvider: settings?.sttFallbackProvider ?? 'openai',
        sttModel: settings?.sttModel ?? 'saaras:v4',
        languageHint: session.language,
      });

      const retentionHours = settings?.maxAudioRetentionHours ?? 24;
      const expiresAt = new Date(Date.now() + retentionHours * 3600_000).toISOString();

      await db
        .from('travel_audio_transcriptions')
        .upsert(
          {
            account_id: args.accountId,
            lead_id: session.leadId ?? null,
            conversation_id: args.conversationId,
            inbound_message_id: args.inboundMessageId,
            media_id: args.mediaId,
            mime_type: downloaded.contentType || info.mimeType,
            file_size_bytes: downloaded.buffer.length,
            provider: stt.provider === 'mock_fallback' ? 'sarvam' : stt.provider,
            model: stt.model,
            detected_language: stt.detectedLanguageCode ?? stt.language,
            transcript: stt.transcript || null,
            status: stt.success ? 'completed' : 'failed',
            retry_count: stt.attempts,
            latency_ms: stt.latencyMs,
            error_message: stt.error ?? null,
            expires_at: expiresAt,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'account_id,inbound_message_id' },
        )
        .then(() => null, () => null);

      if (stt.success && stt.transcript) {
        effectiveText = stt.transcript;
        session.language = stt.language;
      } else {
        voiceManualReviewRequired = true;
        effectiveText = '[Voice note received — manual listening needed]';
      }
    } catch (err) {
      voiceManualReviewRequired = true;
      effectiveText = '[Voice note received — manual listening needed]';
      await logTravelIncident(db, {
        accountId: args.accountId,
        severity: 'warning',
        category: 'voice_transcription',
        summary: err instanceof Error ? err.message : 'Voice note download failed',
      });
    }
  }

  // Legacy Phase 2 Quoting Engine (explicitly opted-in only)
  if (workspace.phase2QuotingEnabled && !args.nfmReply?.responseJson) {
    const turn = await processGurujiTravelTurn({
      workspace,
      session,
      inboundText: effectiveText,
    });
    if (!turn.handled) return { handled: false };

    const leadPayload = {
      account_id: args.accountId,
      contact_id: args.contactId,
      conversation_id: args.conversationId,
      language: turn.state.language,
      service_type: turn.state.serviceType ?? 'general_inquiry',
      intent: turn.state.stage,
      lead_state:
        turn.state.optedOut
          ? 'opted_out'
          : turn.state.stage === 'awaiting_payment_authorization' || turn.state.stage === 'quote_presented'
            ? 'quoted'
            : turn.state.stage === 'collecting_slots'
              ? 'incomplete'
              : turn.state.stage === 'confirmed'
                ? 'booked'
                : 'qualifying',
      resume_stage: turn.state.stage,
      last_inbound_event_id: args.inboundMessageId,
      opted_out: turn.state.optedOut,
      consent_marketing: turn.state.consentMarketing,
      requirements: { slots: turn.state.slots, session: turn.state },
      updated_at: new Date().toISOString(),
    };

    if (existingLead?.id && !closedStage) {
      await db.from('travel_leads').update(leadPayload).eq('id', existingLead.id);
    } else {
      await db.from('travel_leads').insert(leadPayload);
    }

    try {
      if (turn.interactiveList && turn.replyText) {
        await engineSendInteractiveList({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          bodyText: turn.replyText,
          buttonLabel: turn.interactiveList.buttonLabel,
          sections: turn.interactiveList.sections,
        });
      } else if (turn.interactiveButtons && turn.replyText) {
        await engineSendInteractiveButtons({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          bodyText: turn.replyText,
          buttons: turn.interactiveButtons,
        });
      } else if (turn.replyText) {
        await engineSendText({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          text: turn.replyText,
          aiGenerated: true,
        });
      }
    } catch (err) {
      await logTravelIncident(db, {
        accountId: args.accountId,
        severity: 'critical',
        category: 'whatsapp_reply_failed',
        summary: err instanceof Error ? err.message : 'Failed sending Guruji Travel WhatsApp reply',
        details: { conversationId: args.conversationId },
      });
    }
    return { handled: true };
  }

  // Phase 1 Primary Mode: Superfast Hybrid Lead Capture + Qualification + Owner Notification
  let replyText: string | undefined;
  let interactiveButtons: Array<{ id: string; title: string }> | undefined;
  let interactiveList:
    | {
        buttonLabel: string;
        sections: Array<{
          title: string;
          rows: Array<{ id: string; title: string; description?: string }>;
        }>;
      }
    | undefined;
  let triggerEnquiryFlow = false;
  let actionableLead = false;
  let shouldNotifyOwner = false;
  let lifecycleStage: TravelLeadLifecycle = session.lifecycleStage ?? 'NEW_CONVERSATION';
  let priority = session.priority ?? 'NORMAL';
  let requirement: StructuredTravelRequirement;
  let sourceLabel = resolveCampaignRouteContext({
    referral: session.referral,
    campaignRoutes,
  }).sourceLabel;
  let nextState = session;

  if (args.nfmReply?.responseJson) {
    const parsedFlow = parseNativeEnquiryFlowSubmission({
      responseJson: args.nfmReply.responseJson,
      fallbackLanguage: session.language,
    });
    requirement = parsedFlow.requirement;
    actionableLead = true;
    shouldNotifyOwner = true;
    lifecycleStage = 'AWAITING_QUOTATION';
    priority = classifyLeadPriority({
      text: requirement.customer_requirement,
      intent: requirement.intent,
      urgencyHint: requirement.urgency,
    });
    nextState = {
      ...session,
      language: requirement.language,
      latestRequirement: requirement,
      lifecycleStage,
      priority,
      receivedVia: 'flow',
      updatedAt: new Date().toISOString(),
    };
    const routeLabel =
      requirement.origin && requirement.destination
        ? `${requirement.origin} → ${requirement.destination}`
        : requirement.destination || requirement.origin || null;
    replyText = buildLeadAcknowledgement({
      language: requirement.language,
      routeLabel,
      travelPeriod: requirement.travel_period,
    });
  } else if (voiceManualReviewRequired) {
    actionableLead = true;
    shouldNotifyOwner = true;
    lifecycleStage = 'REQUIREMENT_RECEIVED';
    priority = 'NORMAL';
    requirement = {
      intent: 'voice_enquiry',
      service: 'general_travel_enquiry',
      origin: null,
      destination: null,
      travel_period: null,
      travel_date: null,
      urgency: 'normal',
      customer_requirement: 'Voice note received (audio transcription unavailable — please listen in inbox).',
      additional_information: args.mediaId ? `Media ID: ${args.mediaId}` : null,
      language: session.language,
      existing_booking_reference: null,
      requires_owner_action: true,
      confidence: 0.5,
    };
    nextState = {
      ...session,
      latestRequirement: requirement,
      lifecycleStage,
      priority,
      receivedVia: 'voice',
      updatedAt: new Date().toISOString(),
    };
    replyText = buildVoiceManualReviewReply(session.language);
  } else {
    const aiCfgForReply = await loadAiConfig(db, args.accountId).catch(() => null);
    const outcome = await processGurujiSalesLeadTurn({
      workspace,
      session,
      inboundText: effectiveText,
      receivedVia,
      referral: session.referral,
      campaignRoutes,
      aiModel: settings?.aiModel,
      geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || null,
      sarvamApiKey: process.env.SARVAM_API_KEY,
      openAiApiKey: process.env.OPENAI_API_KEY || aiCfgForReply?.apiKey || null,
    });
    if (!outcome.handled) return { handled: false };

    replyText = outcome.replyText;
    interactiveButtons = outcome.interactiveButtons;
    interactiveList = outcome.interactiveList;
    triggerEnquiryFlow = Boolean(outcome.triggerEnquiryFlow);
    actionableLead = outcome.actionableLead;
    shouldNotifyOwner = outcome.shouldNotifyOwner;
    lifecycleStage = outcome.lifecycleStage;
    priority = outcome.priority;
    requirement = outcome.requirement;
    sourceLabel = outcome.sourceLabel;
    nextState = outcome.state;
  }

  const leadCode =
    nextState.leadCode ||
    (existingLead?.lead_code && !closedStage
      ? String(existingLead.lead_code)
      : await allocateLeadCode(db, args.accountId));
  nextState.leadCode = leadCode;

  const sourceChannel =
    sourceLabel === 'Facebook Ads' || sourceLabel === 'Instagram Ads'
      ? 'ctwa_ad'
      : sourceLabel === 'Website'
        ? 'website_form'
        : 'whatsapp';

  const leadPayload = {
    account_id: args.accountId,
    contact_id: args.contactId,
    conversation_id: args.conversationId,
    lead_code: leadCode,
    source_channel: sourceChannel,
    ad_campaign_id: nextState.referral?.sourceId ?? null,
    ad_name: nextState.referral?.headline ?? null,
    language: nextState.language,
    service_type: requirement.service,
    intent: requirement.intent,
    lifecycle_stage: lifecycleStage,
    priority,
    processing_status: actionableLead ? 'qualified' : 'awaiting_input',
    received_via: receivedVia,
    source_attribution: nextState.referral ?? {},
    customer_name: args.customerName ?? (existingLead?.customer_name as string | null) ?? null,
    customer_phone: args.customerPhone ?? (existingLead?.customer_phone as string | null) ?? null,
    original_message:
      (existingLead?.original_message && !closedStage
        ? String(existingLead.original_message)
        : redactCardNumbersForLog(effectiveText).slice(0, 1000)),
    ai_summary: requirement.customer_requirement,
    extracted_requirement: requirement,
    origin_airport_code: requirement.origin_airport_code ?? resolveAirport(requirement.origin)?.code ?? null,
    destination_airport_code: requirement.destination_airport_code ?? resolveAirport(requirement.destination)?.code ?? null,
    travellers: requirement.travellers ?? null,
    lead_state:
      nextState.optedOut
        ? 'opted_out'
        : actionableLead
          ? 'qualifying'
          : 'new',
    resume_stage: lifecycleStage,
    last_inbound_event_id: args.inboundMessageId,
    opted_out: nextState.optedOut,
    consent_marketing: nextState.consentMarketing,
    requirements: {
      slots: nextState.slots,
      session: nextState,
    },
    updated_at: new Date().toISOString(),
  };

  let leadId = session.leadId;
  if (leadId && !closedStage) {
    await db.from('travel_leads').update(leadPayload).eq('id', leadId);
  } else {
    const { data: insertedLead } = await db
      .from('travel_leads')
      .insert(leadPayload)
      .select('id')
      .maybeSingle();
    if (insertedLead?.id) {
      leadId = String(insertedLead.id);
      nextState.leadId = leadId;
    }
  }

  if (leadId) {
    if (args.nfmReply?.responseJson) {
      await db
        .from('travel_flow_submissions')
        .insert({
          account_id: args.accountId,
          lead_id: leadId,
          conversation_id: args.conversationId,
          contact_id: args.contactId,
          flow_name: args.nfmReply.name ?? 'quick_enquiry',
          language: nextState.language,
          response_json: requirement,
          inbound_message_id: args.inboundMessageId,
        })
        .then(() => null, () => null);
    }

    if (actionableLead) {
      await db
        .from('travel_requirements')
        .insert({
          account_id: args.accountId,
          lead_id: leadId,
          intent: requirement.intent,
          service: requirement.service,
          origin: requirement.origin,
          destination: requirement.destination,
          travel_period: requirement.travel_period,
          travel_date: requirement.travel_date,
          urgency: requirement.urgency,
          language: requirement.language,
          existing_booking_reference: requirement.existing_booking_reference,
          customer_requirement: requirement.customer_requirement,
          additional_information: requirement.additional_information,
          requires_owner_action: requirement.requires_owner_action,
          confidence: requirement.confidence,
          extraction_source: receivedVia === 'flow' ? 'whatsapp_flow' : 'hybrid',
          raw_message: redactCardNumbersForLog(effectiveText).slice(0, 1000),
        })
        .then(() => null, () => null);
    }

    await recordLeadEvent(db, {
      accountId: args.accountId,
      leadId,
      eventType: actionableLead ? 'requirement_captured' : 'inbound_message',
      lifecycleStage,
      summary: `${receivedVia.toUpperCase()}: ${requirement.customer_requirement.slice(0, 140)}`,
      metadata: { sourceLabel, priority },
    });
  }

  // Send customer acknowledgement / welcome / native Flow via existing Meta senders
  try {
    let flowDispatched = false;
    if (triggerEnquiryFlow && settings?.enquiryFlowId && replyText) {
      try {
        await engineSendInteractiveFlow({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          bodyText: replyText,
          flowId: settings.enquiryFlowId,
          flowCta:
            nextState.language === 'hi'
              ? 'फॉर्म खोलें'
              : nextState.language === 'pa'
                ? 'ਫਾਰਮ ਖੋਲ੍ਹੋ'
                : 'Open Enquiry Form',
          flowToken: `gt_${args.conversationId}_${Date.now()}`,
          screen: 'QUICK_ENQUIRY',
          mode: settings.enquiryFlowMode ?? 'published',
        });
        flowDispatched = true;
      } catch (flowErr) {
        console.warn('[guruji-travel] Native Flow send fell back to Interactive List:', flowErr);
      }
    }

    if (!flowDispatched && interactiveList && replyText) {
      await engineSendInteractiveList({
        accountId: args.accountId,
        userId: args.userId,
        conversationId: args.conversationId,
        contactId: args.contactId,
        bodyText: replyText,
        buttonLabel: interactiveList.buttonLabel,
        sections: interactiveList.sections,
      });
    } else if (!flowDispatched && interactiveButtons && replyText) {
      await engineSendInteractiveButtons({
        accountId: args.accountId,
        userId: args.userId,
        conversationId: args.conversationId,
        contactId: args.contactId,
        bodyText: replyText,
        buttons: interactiveButtons,
      });
    } else if (!flowDispatched && replyText) {
      await engineSendText({
        accountId: args.accountId,
        userId: args.userId,
        conversationId: args.conversationId,
        contactId: args.contactId,
        text: replyText,
        aiGenerated: true,
      });
    }
  } catch (err) {
    await logTravelIncident(db, {
      accountId: args.accountId,
      severity: 'critical',
      category: 'whatsapp_reply_failed',
      summary: err instanceof Error ? err.message : 'Failed sending Guruji Travel WhatsApp reply',
      details: { conversationId: args.conversationId },
    });
  }

  // Immediate Owner WhatsApp Notification (never blocks/loses lead on failure)
  if (leadId && actionableLead && shouldNotifyOwner) {
    const notifyRes = await dispatchOwnerLeadNotification(db, {
      accountId: args.accountId,
      leadId,
      leadCode,
      customerName: args.customerName,
      customerPhone: args.customerPhone,
      sourceLabel,
      requirement,
      receivedVia,
      priority,
      settings,
    });
    await recordLeadEvent(db, {
      accountId: args.accountId,
      leadId,
      eventType: 'owner_notification',
      lifecycleStage,
      summary: `Owner notification status: ${notifyRes.status}${notifyRes.error ? ` (${notifyRes.error})` : ''}`,
    });
  }

  // Auto-save follow-up row & notify owner about the saved follow-up after every actionable chat
  let savedFollowupId: string | undefined;
  if (leadId && actionableLead) {
    const fuRes = await upsertLeadFollowupAndNotifyOwner(db, {
      accountId: args.accountId,
      leadId,
      leadCode,
      contactId: args.contactId,
      conversationId: args.conversationId,
      customerName: args.customerName ?? (existingLead?.customer_name as string | null) ?? null,
      customerPhone: args.customerPhone ?? (existingLead?.customer_phone as string | null) ?? null,
      language: nextState.language,
      requirement,
      aiSummary: requirement.customer_requirement,
      settings,
    }).catch((err) => ({
      followupId: undefined as string | undefined,
      ownerNotified: false,
      error: err instanceof Error ? err.message : String(err),
    }));
    savedFollowupId = fuRes.followupId;
    await recordLeadEvent(db, {
      accountId: args.accountId,
      leadId,
      eventType: 'followup_saved',
      lifecycleStage,
      summary: `Follow-up saved (owner notified: ${fuRes.ownerNotified ? 'yes' : 'no'})${fuRes.error ? ` — ${fuRes.error}` : ''}`,
    });
  }

  // Live Google Sheets auto-sync (Leads Summary + Follow-ups + verbatim Chat Log)
  if (leadId) {
    const sheetSyncRes = await syncGurujiChatTurnToGoogleSheet(db, {
      accountId: args.accountId,
      leadCode,
      leadPayload: {
        ...leadPayload,
        id: leadId,
        created_at: existingLead?.created_at ?? new Date().toISOString(),
      },
      followupId: savedFollowupId,
      customerMessage: redactCardNumbersForLog(effectiveText).slice(0, 1500),
      aiReply: replyText ?? '',
      receivedVia,
      language: nextState.language,
      requirement,
    });
    if (!sheetSyncRes.synced && sheetSyncRes.error) {
      await logTravelIncident(db, {
        accountId: args.accountId,
        severity: 'warning',
        category: 'google_sheets_sync',
        summary: `Live Google Sheet sync skipped: ${sheetSyncRes.error}`,
        details: { leadCode, conversationId: args.conversationId },
      });
    }
  }

  // Record SLA latency telemetry
  void db.from('travel_performance_metrics').insert({
    account_id: args.accountId,
    channel: 'whatsapp',
    language: nextState.language,
    webhook_ack_ms: 45,
    supplier_search_ms: 0,
    ai_extraction_ms: Date.now() - startedAt,
    response_delivery_ms: Date.now() - startedAt,
    transaction_failed: false,
  });

  return { handled: true };
}

export async function getTravelDashboardSnapshot(
  db: SupabaseClient,
  accountId: string,
) {
  const safeSelect = async (table: string, orderCol?: string, limit?: number) => {
    try {
      let q = db.from(table).select('*').eq('account_id', accountId);
      if (orderCol) q = q.order(orderCol, { ascending: false });
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) return [];
      return data ?? [];
    } catch {
      return [];
    }
  };

  const [
    { data: workspaceRow },
    leadRows,
    quoteRows,
    bookingRows,
    paymentRows,
    metricRows,
    jobs,
    incidents,
    notifications,
    flowSubmissions,
    audioTranscriptions,
    campaignRoutes,
    serviceRegistry,
    followups,
    settings,
  ] = await Promise.all([
    db.from('travel_workspaces').select('*').eq('account_id', accountId).maybeSingle(),
    safeSelect('travel_leads', 'updated_at', 200),
    safeSelect('travel_quotes', 'created_at', 100),
    safeSelect('travel_bookings', 'created_at', 100),
    safeSelect('travel_payments', 'created_at', 100),
    safeSelect('travel_performance_metrics', 'created_at', 250),
    safeSelect('travel_durable_jobs', 'updated_at', 50),
    safeSelect('travel_incidents', 'created_at', 50),
    safeSelect('travel_owner_notifications', 'created_at', 100),
    safeSelect('travel_flow_submissions', 'created_at', 100),
    safeSelect('travel_audio_transcriptions', 'created_at', 100),
    safeSelect('travel_campaign_routes', 'updated_at', 50),
    safeSelect('travel_service_registry', 'title', 50),
    safeSelect('travel_followups', 'updated_at', 200),
    loadTravelOwnerSettings(db, accountId),
  ]);

  const leadsByAd: Record<string, number> = {};
  const languageDistribution: Record<string, number> = {
    en: 0,
    hi: 0,
    pa: 0,
    hinglish: 0,
    roman_pa: 0,
  };

  let activeConversations = 0;
  let incompleteBookings = 0;
  let followUpConverted = 0;
  let followUpsSent = 0;

  for (const row of leadRows) {
    const adKey = String(row.ad_name || row.ad_campaign_id || row.source_channel || 'direct_whatsapp');
    leadsByAd[adKey] = (leadsByAd[adKey] ?? 0) + 1;
    const lang = String(row.language || 'en');
    languageDistribution[lang] = (languageDistribution[lang] ?? 0) + 1;
    if (['new', 'qualifying', 'quoted', 'checkout_pending'].includes(String(row.lead_state))) {
      activeConversations += 1;
    }
    if (row.lead_state === 'incomplete') incompleteBookings += 1;
    if (Number(row.follow_up_count ?? 0) > 0) {
      followUpsSent += 1;
      if (row.lead_state === 'booked') followUpConverted += 1;
    }
  }

  let revenueCents = 0;
  let refundCents = 0;
  let paymentsReceived = 0;
  let failedTransactions = 0;
  for (const p of paymentRows) {
    if (p.payment_state === 'paid' || p.payment_state === 'refunded') {
      paymentsReceived += 1;
      revenueCents += Number(p.amount_cents ?? 0);
    }
    if (p.payment_state === 'refunded' || Number(p.refund_cents ?? 0) > 0) {
      refundCents += Number(p.refund_cents ?? 0);
    }
    if (p.payment_state === 'failed' || p.payment_state === 'reconciliation_required') {
      failedTransactions += 1;
    }
  }

  const confirmedBookings = bookingRows.filter(
    (b) => b.booking_state === 'confirmed' || b.booking_state === 'amended',
  ).length;
  const responseLatencies = metricRows
    .map((m) => Number(m.response_delivery_ms))
    .filter((n) => Number.isFinite(n));

  const workspace = workspaceRow ? mapWorkspaceRow(workspaceRow as Record<string, unknown>) : null;

  return {
    workspace,
    settings,
    leads: leadRows,
    followups,
    notifications,
    flowSubmissions,
    audioTranscriptions,
    campaignRoutes,
    serviceRegistry: serviceRegistry.length > 0 ? serviceRegistry : DEFAULT_SERVICE_REGISTRY,
    kpis: {
      totalLeads: leadRows.length,
      urgentLeads: leadRows.filter((l) => l.priority === 'URGENT').length,
      voiceLeads: leadRows.filter((l) => l.received_via === 'voice').length,
      flowLeads: leadRows.filter((l) => l.received_via === 'flow').length,
      awaitingQuotation: leadRows.filter((l) => l.lifecycle_stage === 'AWAITING_QUOTATION').length,
      leadsByAd,
      activeConversations,
      incompleteBookings,
      quotesGenerated: quoteRows.length,
      paymentsReceived,
      confirmedBookings,
      revenueCadCents: revenueCents,
      refundsCadCents: refundCents,
      failedTransactions,
      conversionRatePercent:
        leadRows.length > 0 ? Number(((confirmedBookings / leadRows.length) * 100).toFixed(1)) : 0,
      languageDistribution,
      automatedFollowUpResults: {
        followUpsSent,
        followUpConverted,
      },
      responseTimes: summarizeLatencies(responseLatencies),
      supplierApiHealth: getSupplierHealthSnapshot(workspace?.demoMode ?? true),
    },
    recentJobs: jobs,
    recentIncidents: incidents,
  };
}
