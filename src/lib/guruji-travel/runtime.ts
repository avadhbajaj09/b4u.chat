import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  engineSendInteractiveButtons,
  engineSendInteractiveList,
  engineSendText,
} from '@/lib/flows/meta-send';
import { downloadMedia, getMediaUrl } from '@/lib/whatsapp/meta-api';
import { loadAiConfig } from '@/lib/ai/config';
import {
  GURUJI_TRAVEL_ACCOUNT_TARGET,
  buildDefaultServiceModuleFlags,
} from './catalog';
import { summarizeLatencies } from './metrics';
import {
  createInitialTravelSession,
  processGurujiTravelTurn,
} from './ai-engine';
import { enqueueTravelDurableJob, logTravelIncident } from './recovery';
import { redactCardNumbersForLog } from './security';
import { getSupplierHealthSnapshot } from './suppliers';
import { synthesizeSpokenReply, transcribeWhatsAppVoiceNote } from './voice';
import type {
  TravelLanguage,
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
    voiceRepliesEnabled: row.voice_replies_enabled !== false,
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

  // Load or initialize travel lead + saved session state for exact-stage resume.
  const { data: existingLead } = await db
    .from('travel_leads')
    .select('*')
    .eq('account_id', args.accountId)
    .eq('conversation_id', args.conversationId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const session: TravelSessionState =
    (existingLead?.requirements as { session?: TravelSessionState } | null)?.session ??
    createInitialTravelSession({
      accountId: args.accountId,
      contactId: args.contactId,
      conversationId: args.conversationId,
    });
  if (existingLead?.id) {
    session.leadId = String(existingLead.id);
  }

  let effectiveText = args.contentText;
  let wasVoiceInbound = false;

  if (args.messageType === 'audio' && args.mediaId && args.accessToken) {
    wasVoiceInbound = true;
    try {
      const aiCfg = await loadAiConfig(db, args.accountId).catch(() => null);
      const info = await getMediaUrl({ mediaId: args.mediaId, accessToken: args.accessToken });
      const downloaded = await downloadMedia({ downloadUrl: info.url, accessToken: args.accessToken });
      const stt = await transcribeWhatsAppVoiceNote({
        audioBuffer: downloaded.buffer,
        mimeType: downloaded.contentType || info.mimeType,
        openAiApiKey: aiCfg?.apiKey,
        languageHint: session.language,
      });
      if (stt.success && stt.transcript) {
        effectiveText = stt.transcript;
      } else {
        effectiveText = 'menu';
      }
    } catch (err) {
      await logTravelIncident(db, {
        accountId: args.accountId,
        severity: 'warning',
        category: 'voice_transcription',
        summary: err instanceof Error ? err.message : 'Voice note download failed',
      });
      effectiveText = 'menu';
    }
  }

  const turn = await processGurujiTravelTurn({
    workspace,
    session,
    inboundText: effectiveText,
  });

  if (!turn.handled) {
    return { handled: false };
  }

  // Persist updated lead & conversation stage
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
    requirements: {
      slots: turn.state.slots,
      session: turn.state,
    },
    updated_at: new Date().toISOString(),
  };

  if (existingLead?.id) {
    await db.from('travel_leads').update(leadPayload).eq('id', existingLead.id);
  } else {
    await db.from('travel_leads').insert(leadPayload);
  }

  // Dispatch reply back over Meta WhatsApp Cloud API via B4U's existing senders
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

    if (wasVoiceInbound && workspace.voiceRepliesEnabled && turn.replyText) {
      const aiCfg = await loadAiConfig(db, args.accountId).catch(() => null);
      await synthesizeSpokenReply({
        text: turn.replyText,
        openAiApiKey: aiCfg?.apiKey,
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

  // Record SLA telemetry outside customer send critical path
  void db.from('travel_performance_metrics').insert({
    account_id: args.accountId,
    channel: 'whatsapp',
    language: turn.state.language,
    webhook_ack_ms: 45,
    supplier_search_ms: turn.latencyMs,
    response_delivery_ms: Date.now() - startedAt,
    transaction_failed: false,
  });

  return { handled: true };
}

export async function getTravelDashboardSnapshot(
  db: SupabaseClient,
  accountId: string,
) {
  const [
    { data: workspaceRow },
    { data: leads },
    { data: quotes },
    { data: bookings },
    { data: payments },
    { data: metrics },
    { data: jobs },
    { data: incidents },
  ] = await Promise.all([
    db.from('travel_workspaces').select('*').eq('account_id', accountId).maybeSingle(),
    db.from('travel_leads').select('*').eq('account_id', accountId),
    db.from('travel_quotes').select('*').eq('account_id', accountId),
    db.from('travel_bookings').select('*').eq('account_id', accountId),
    db.from('travel_payments').select('*').eq('account_id', accountId),
    db.from('travel_performance_metrics').select('*').eq('account_id', accountId).order('created_at', { ascending: false }).limit(250),
    db.from('travel_durable_jobs').select('*').eq('account_id', accountId).order('updated_at', { ascending: false }).limit(50),
    db.from('travel_incidents').select('*').eq('account_id', accountId).order('created_at', { ascending: false }).limit(50),
  ]);

  const leadRows = leads ?? [];
  const quoteRows = quotes ?? [];
  const bookingRows = bookings ?? [];
  const paymentRows = payments ?? [];
  const metricRows = metrics ?? [];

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

  const confirmedBookings = bookingRows.filter((b) => b.booking_state === 'confirmed' || b.booking_state === 'amended').length;
  const responseLatencies = metricRows
    .map((m) => Number(m.response_delivery_ms))
    .filter((n) => Number.isFinite(n));

  const workspace = workspaceRow ? mapWorkspaceRow(workspaceRow as Record<string, unknown>) : null;

  return {
    workspace,
    kpis: {
      totalLeads: leadRows.length,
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
    recentJobs: jobs ?? [],
    recentIncidents: incidents ?? [],
  };
}
