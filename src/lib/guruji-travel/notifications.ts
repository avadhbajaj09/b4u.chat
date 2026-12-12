import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import { decrypt } from '@/lib/whatsapp/encryption';
import { sendTemplateMessage, sendTextMessage } from '@/lib/whatsapp/meta-api';
import { formatRouteWithAirports } from './airports';
import { LANGUAGE_LABELS } from './i18n';
import type {
  StructuredTravelRequirement,
  TravelLeadPriority,
  TravelOwnerNotificationSettings,
  TravelReceivedVia,
} from './types';

export function formatOwnerLeadNotification(args: {
  leadCode: string;
  customerName?: string | null;
  customerPhone?: string | null;
  sourceLabel: string;
  requirement: StructuredTravelRequirement;
  receivedVia: TravelReceivedVia;
  priority: TravelLeadPriority;
  dashboardUrl?: string;
}): string {
  const route = formatRouteWithAirports({
    origin: args.requirement.origin,
    originCode: args.requirement.origin_airport_code,
    destination: args.requirement.destination,
    destinationCode: args.requirement.destination_airport_code,
  });

  const serviceDisplay = args.requirement.service
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const viaDisplay: Record<TravelReceivedVia, string> = {
    voice: 'Voice Note',
    flow: 'WhatsApp Flow',
    button: 'Interactive Button',
    list: 'Menu Selection',
    text: 'Text Message',
  };

  const lines = [
    '🔔 NEW TRAVEL ENQUIRY',
    '',
    `Lead ID: ${args.leadCode}`,
    '',
    `Customer: ${args.customerName?.trim() || 'WhatsApp Customer'}`,
    `Contact: ${args.customerPhone?.trim() || 'WhatsApp ID'}`,
    `Source: ${args.sourceLabel}`,
    `Language: ${LANGUAGE_LABELS[args.requirement.language] ?? args.requirement.language}`,
    `Service: ${serviceDisplay}`,
    `Route: ${route}`,
    `Travel Period: ${args.requirement.travel_period || args.requirement.travel_date || 'Flexible / Not specified'}`,
    `Requirement: ${args.requirement.customer_requirement}`,
    `Received via: ${viaDisplay[args.receivedVia]}`,
    `Priority: ${args.priority}`,
    '',
    'Please review and provide quotation.',
  ];

  if (args.dashboardUrl) {
    lines.push('', `Open Lead (Login required): ${args.dashboardUrl}`);
  }

  return lines.join('\n');
}

export function buildOwnerNotificationIdempotencyKey(args: {
  accountId: string;
  leadId: string;
  requirement: StructuredTravelRequirement;
  priority: TravelLeadPriority;
}): string {
  const fingerprint = JSON.stringify({
    service: args.requirement.service,
    origin: args.requirement.origin,
    destination: args.requirement.destination,
    period: args.requirement.travel_period,
    req: args.requirement.customer_requirement.slice(0, 120),
    priority: args.priority,
  });
  const digest = crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 16);
  return `gt-owner:${args.accountId}:${args.leadId}:${digest}`;
}

export async function loadTravelOwnerSettings(
  db: SupabaseClient,
  accountId: string,
): Promise<TravelOwnerNotificationSettings | null> {
  try {
    const { data, error } = await db
      .from('travel_settings')
      .select('*')
      .eq('account_id', accountId)
      .maybeSingle();
    if (error || !data) return null;

    return {
      ownerName: String(data.owner_name ?? 'Guruji Travel Owner'),
      ownerWhatsappNumber: String(data.owner_whatsapp_number ?? '').replace(/\D/g, ''),
      notificationSenderPhoneNumberId: (data.notification_sender_phone_number_id as string | null) ?? null,
      notificationLanguage: (data.notification_language as 'en' | 'hi' | 'pa') ?? 'en',
      notificationTemplateName: (data.notification_template_name as string | null) ?? null,
      notifyUrgentOnly: Boolean(data.notify_urgent_only),
      batchNotifications: Boolean(data.batch_notifications),
      followupEnabled: Boolean(data.followup_enabled),
      followupDelayMinutes: Number(data.followup_delay_minutes ?? 180),
      sttProvider: (data.stt_provider as 'sarvam' | 'deepgram' | 'meta_muse' | 'openai' | 'whisper_local') ?? 'sarvam',
      sttModel: String(data.stt_model ?? 'saaras:v4'),
      sttFallbackProvider: (data.stt_fallback_provider as 'deepgram' | 'meta_muse' | 'openai' | 'sarvam' | 'none') ?? 'openai',
      aiModel: String(data.ai_model ?? 'sarvam-105b'),
      privacyNoticeEnabled: data.privacy_notice_enabled !== false,
      maxAudioRetentionHours: Number(data.max_audio_retention_hours ?? 24),
      enquiryFlowId: (data.enquiry_flow_id as string | null) ?? null,
      enquiryFlowMode: data.enquiry_flow_mode === 'draft' ? 'draft' : 'published',
    };
  } catch {
    return null;
  }
}

/**
 * Persist and dispatch an owner WhatsApp notification.
 * - Uses idempotency_key to prevent duplicate notifications.
 * - Never throws or drops the captured lead if WhatsApp sending fails.
 * - Leaves status as `sent` (only webhook status callbacks promote to `delivered`/`read`).
 */
export async function dispatchOwnerLeadNotification(
  db: SupabaseClient,
  args: {
    accountId: string;
    leadId: string;
    leadCode: string;
    customerName?: string | null;
    customerPhone?: string | null;
    sourceLabel: string;
    requirement: StructuredTravelRequirement;
    receivedVia: TravelReceivedVia;
    priority: TravelLeadPriority;
    settings?: TravelOwnerNotificationSettings | null;
  },
): Promise<{ status: 'queued' | 'sent' | 'failed' | 'skipped_duplicate' | 'skipped_unconfigured'; notificationId?: string; error?: string }> {
  const settings = args.settings ?? (await loadTravelOwnerSettings(db, args.accountId));
  if (settings?.notifyUrgentOnly && args.priority !== 'URGENT') {
    return { status: 'skipped_unconfigured' };
  }

  const recipientPhone = settings?.ownerWhatsappNumber?.replace(/\D/g, '') || '';
  const dashboardUrl = `${getCanonicalProductionOrigin()}/travel?lead=${encodeURIComponent(args.leadCode)}`;
  const messageText = formatOwnerLeadNotification({
    leadCode: args.leadCode,
    customerName: args.customerName,
    customerPhone: args.customerPhone,
    sourceLabel: args.sourceLabel,
    requirement: args.requirement,
    receivedVia: args.receivedVia,
    priority: args.priority,
    dashboardUrl,
  });

  const idempotencyKey = buildOwnerNotificationIdempotencyKey({
    accountId: args.accountId,
    leadId: args.leadId,
    requirement: args.requirement,
    priority: args.priority,
  });

  // Check duplicate first
  const { data: existing } = await db
    .from('travel_owner_notifications')
    .select('id, status')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  if (existing) {
    return { status: 'skipped_duplicate', notificationId: String(existing.id) };
  }

  // Resolve authorized WhatsApp sender for this workspace
  const { data: waConfig } = await db
    .from('whatsapp_config')
    .select('phone_number_id, access_token')
    .eq('account_id', args.accountId)
    .maybeSingle();

  const senderPhoneNumberId =
    settings?.notificationSenderPhoneNumberId ||
    (waConfig?.phone_number_id as string | undefined) ||
    null;

  const { data: inserted, error: insertErr } = await db
    .from('travel_owner_notifications')
    .insert({
      account_id: args.accountId,
      lead_id: args.leadId,
      lead_code: args.leadCode,
      idempotency_key: idempotencyKey,
      sender_phone_number_id: senderPhoneNumberId,
      recipient_phone: recipientPhone || 'dashboard_only',
      template_name: settings?.notificationTemplateName ?? null,
      message_text: messageText,
      payload: {
        leadCode: args.leadCode,
        priority: args.priority,
        sourceLabel: args.sourceLabel,
        dashboardUrl,
      },
      status: 'queued',
    })
    .select('id')
    .maybeSingle();

  if (insertErr || !inserted) {
    return { status: 'skipped_duplicate' };
  }

  const notificationId = String(inserted.id);

  if (!recipientPhone || !senderPhoneNumberId || !waConfig?.access_token) {
    return {
      status: 'skipped_unconfigured',
      notificationId,
      error: 'Owner WhatsApp recipient number or sender phone not configured yet; preserved in dashboard.',
    };
  }

  // Enforce separate sender and recipient when customer phone == owner phone not checked,
  // and decrypt access token strictly on the server.
  let accessToken = '';
  try {
    accessToken =
      waConfig.access_token === '__ENV__' && process.env.META_SYSTEM_USER_TOKEN
        ? process.env.META_SYSTEM_USER_TOKEN.trim()
        : decrypt(String(waConfig.access_token));
  } catch {
    accessToken = process.env.META_SYSTEM_USER_TOKEN?.trim() || '';
  }

  if (!accessToken) {
    await db
      .from('travel_owner_notifications')
      .update({
        status: 'failed',
        error_message: 'Access token unavailable for owner notification.',
        updated_at: new Date().toISOString(),
      })
      .eq('id', notificationId);
    return { status: 'failed', notificationId, error: 'Access token unavailable' };
  }

  try {
    const sendRes = settings?.notificationTemplateName
      ? await sendTemplateMessage({
          phoneNumberId: senderPhoneNumberId,
          accessToken,
          to: recipientPhone,
          templateName: settings.notificationTemplateName,
          language: settings.notificationLanguage === 'pa' ? 'pa' : settings.notificationLanguage === 'hi' ? 'hi' : 'en_US',
          params: [
            args.leadCode,
            args.customerName || args.customerPhone || 'Customer',
            args.requirement.customer_requirement.slice(0, 120),
          ],
        })
      : await sendTextMessage({
          phoneNumberId: senderPhoneNumberId,
          accessToken,
          to: recipientPhone,
          text: messageText,
        });

    await db
      .from('travel_owner_notifications')
      .update({
        whatsapp_message_id: sendRes.messageId,
        status: 'sent',
        attempts: 1,
        sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', notificationId);

    await db
      .from('travel_leads')
      .update({ notification_status: 'sent', updated_at: new Date().toISOString() })
      .eq('id', args.leadId);

    return { status: 'sent', notificationId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .from('travel_owner_notifications')
      .update({
        status: 'failed',
        attempts: 1,
        error_message: msg.slice(0, 500),
        updated_at: new Date().toISOString(),
      })
      .eq('id', notificationId);

    await db
      .from('travel_leads')
      .update({ notification_status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', args.leadId);

    return { status: 'failed', notificationId, error: msg };
  }
}

export async function syncOwnerNotificationStatus(
  db: SupabaseClient,
  wamid: string,
  status: string,
  errorReason?: string | null,
): Promise<void> {
  if (!wamid) return;
  if (!['sent', 'delivered', 'read', 'failed'].includes(status)) return;

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status, updated_at: now };
  if (status === 'delivered') patch.delivered_at = now;
  if (status === 'read') patch.read_at = now;
  if (status === 'failed' && errorReason) patch.error_message = errorReason.slice(0, 500);

  try {
    const { data } = await db
      .from('travel_owner_notifications')
      .update(patch)
      .eq('whatsapp_message_id', wamid)
      .select('lead_id')
      .maybeSingle();

    if (data?.lead_id) {
      await db
        .from('travel_leads')
        .update({ notification_status: status, updated_at: now })
        .eq('id', String(data.lead_id));
    }
  } catch {
    // Non-blocking audit update
  }
}
