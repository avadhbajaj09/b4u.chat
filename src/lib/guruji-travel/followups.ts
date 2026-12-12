import type { SupabaseClient } from '@supabase/supabase-js';
import { engineSendText } from '@/lib/flows/meta-send';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import { decrypt } from '@/lib/whatsapp/encryption';
import { sendTextMessage } from '@/lib/whatsapp/meta-api';
import {
  extractTravellersFromText,
  formatRouteWithAirports,
  resolveAirport,
} from './airports';
import { LANGUAGE_LABELS } from './i18n';
import { loadTravelOwnerSettings } from './notifications';
import { buildXlsxWorkbook, type XlsxSheetInput } from './xlsx';
import type {
  StructuredTravelRequirement,
  TravelFollowupRecord,
  TravelLanguage,
  TravelOwnerNotificationSettings,
} from './types';

export const LEADS_XLSX_HEADERS = [
  'Lead ID',
  'Customer Name',
  'Phone',
  'Language',
  'Origin City',
  'Origin Airport Code',
  'Destination City',
  'Destination Airport Code',
  'Travel Dates',
  'Travellers',
  'Service Type',
  'AI Chat Summary',
  'Status',
  'Created At',
] as const;

export const FOLLOWUPS_XLSX_HEADERS = [
  'Follow-up ID',
  'Lead ID',
  'Customer Name',
  'Phone',
  'Language',
  'Route',
  'Status',
  'Scheduled For',
  'Follow-up Message',
  'Owner Notified',
  'Sent At',
  'Updated At',
] as const;

/**
 * Convert native Devanagari/Gurmukhi language codes to Romanized Hinglish / Roman Punjabi
 * for friendly English-script WhatsApp text replies & follow-ups.
 */
export function toRomanizedLanguage(lang?: string | null): TravelLanguage {
  if (lang === 'pa' || lang === 'roman_pa') return 'roman_pa';
  if (lang === 'hi' || lang === 'hinglish') return 'hinglish';
  return 'en';
}

/**
 * Generate a natural, ready-to-send follow-up text message in English, Hinglish,
 * or Roman Punjabi (e.g. "Sat Sri Akal ji! Tusi kiven ho? ...") using only verified lead details.
 */
export function buildDefaultFollowupMessage(args: {
  customerName?: string | null;
  language?: string | null;
  routeLabel?: string | null;
  serviceType?: string | null;
  travelPeriod?: string | null;
}): string {
  const lang = toRomanizedLanguage(args.language);
  const namePart = args.customerName?.trim() ? ` ${args.customerName.trim()}` : '';
  const hasRoute = args.routeLabel && args.routeLabel !== 'Not specified';
  const serviceClean = (args.serviceType || 'travel').replace(/_/g, ' ');
  const timingPart = args.travelPeriod ? ` (${args.travelPeriod})` : '';

  if (lang === 'roman_pa') {
    const topic = hasRoute ? `${args.routeLabel}${timingPart}` : `${serviceClean}${timingPart}`;
    return `Sat Sri Akal${namePart} ji! Tusi kiven ho? Guruji Travel ton follow-up kar rahe haan tuhadi ${topic} enquiry layi. Ki tusi options check karna chahunde ho ji?`;
  }
  if (lang === 'hinglish') {
    const topic = hasRoute ? `${args.routeLabel}${timingPart}` : `${serviceClean}${timingPart}`;
    return `Namaste${namePart} ji! Aap kaise hain? Guruji Travel se follow-up kar rahe hain aapki ${topic} enquiry ke liye. Kya hum aapko best available options share karein?`;
  }
  const topic = hasRoute ? `${args.routeLabel}${timingPart}` : `${serviceClean}${timingPart}`;
  return `Hi${namePart}! Following up from Guruji Travel regarding your ${topic} enquiry. Would you like us to share the best available options with you?`;
}

/**
 * Format the WhatsApp alert sent to the owner whenever a follow-up entry is saved.
 */
export function formatOwnerFollowupSavedAlert(args: {
  leadCode: string;
  customerName?: string | null;
  customerPhone?: string | null;
  routeLabel: string;
  aiSummary: string;
  followupMessage: string;
  scheduledForIso: string;
  dashboardUrl?: string;
}): string {
  const lines = [
    '📋 FOLLOW-UP SAVED (Guruji Travel)',
    '',
    `Lead ID: ${args.leadCode}`,
    `Customer: ${args.customerName?.trim() || 'WhatsApp Customer'}`,
    `Phone: ${args.customerPhone?.trim() || 'WhatsApp ID'}`,
    `Route: ${args.routeLabel}`,
    `AI Summary: ${args.aiSummary}`,
    '',
    `Saved Follow-up Message:`,
    args.followupMessage,
    '',
    `Scheduled For: ${args.scheduledForIso.slice(0, 16).replace('T', ' ')} UTC`,
  ];
  if (args.dashboardUrl) {
    lines.push('', `Manage / Send Follow-up: ${args.dashboardUrl}`);
  }
  return lines.join('\n');
}

async function sendDirectWhatsAppToPhone(
  db: SupabaseClient,
  args: {
    accountId: string;
    recipientPhone: string;
    text: string;
    senderPhoneNumberId?: string | null;
  },
): Promise<{ sent: boolean; messageId?: string; error?: string }> {
  const cleanPhone = args.recipientPhone.replace(/\D/g, '');
  if (!cleanPhone) {
    return { sent: false, error: 'Recipient phone number is empty.' };
  }

  const { data: waConfig } = await db
    .from('whatsapp_config')
    .select('phone_number_id, access_token')
    .eq('account_id', args.accountId)
    .maybeSingle();

  const phoneNumberId = args.senderPhoneNumberId || (waConfig?.phone_number_id as string | undefined);
  if (!phoneNumberId || !waConfig?.access_token) {
    return { sent: false, error: 'WhatsApp sender not configured for this account.' };
  }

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
    return { sent: false, error: 'Meta access token unavailable.' };
  }

  try {
    const res = await sendTextMessage({
      phoneNumberId,
      accessToken,
      to: cleanPhone,
      text: args.text,
    });
    return { sent: true, messageId: res.messageId };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Create or update a pending follow-up entry after a chat turn AND notify the owner
 * on WhatsApp that the follow-up was saved. Never throws if WhatsApp notification fails.
 */
export async function upsertLeadFollowupAndNotifyOwner(
  db: SupabaseClient,
  args: {
    accountId: string;
    leadId: string;
    leadCode: string;
    contactId?: string | null;
    conversationId?: string | null;
    customerName?: string | null;
    customerPhone?: string | null;
    language: TravelLanguage;
    requirement: StructuredTravelRequirement;
    aiSummary: string;
    customMessage?: string;
    settings?: TravelOwnerNotificationSettings | null;
  },
): Promise<{ followupId?: string; ownerNotified: boolean; error?: string }> {
  const settings = args.settings ?? (await loadTravelOwnerSettings(db, args.accountId));
  const originRes = resolveAirport(args.requirement.origin);
  const destRes = resolveAirport(args.requirement.destination);
  const routeLabel = formatRouteWithAirports({
    origin: args.requirement.origin ?? originRes?.city,
    originCode: args.requirement.origin_airport_code ?? originRes?.code,
    destination: args.requirement.destination ?? destRes?.city,
    destinationCode: args.requirement.destination_airport_code ?? destRes?.code,
  });

  const romanLang = toRomanizedLanguage(args.language);
  const followupMessage =
    args.customMessage?.trim() ||
    buildDefaultFollowupMessage({
      customerName: args.customerName,
      language: romanLang,
      routeLabel,
      serviceType: args.requirement.service,
      travelPeriod: args.requirement.travel_period || args.requirement.travel_date,
    });

  const delayMinutes = settings?.followupDelayMinutes ?? 180;
  const scheduledFor = new Date(Date.now() + delayMinutes * 60_000).toISOString();
  const nowIso = new Date().toISOString();

  // Reuse existing pending follow-up for this lead if present; otherwise create a new one
  const { data: existing } = await db
    .from('travel_followups')
    .select('id, status')
    .eq('account_id', args.accountId)
    .eq('lead_id', args.leadId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let followupId: string | undefined;

  if (existing?.id) {
    const { data: updated, error } = await db
      .from('travel_followups')
      .update({
        lead_code: args.leadCode,
        customer_name: args.customerName ?? null,
        customer_phone: args.customerPhone ?? null,
        language: romanLang,
        route_label: routeLabel,
        followup_message: followupMessage,
        scheduled_for: scheduledFor,
        updated_at: nowIso,
      })
      .eq('id', existing.id)
      .select('id')
      .maybeSingle();
    if (error) return { ownerNotified: false, error: error.message };
    followupId = updated?.id ? String(updated.id) : String(existing.id);
  } else {
    const { data: inserted, error } = await db
      .from('travel_followups')
      .insert({
        account_id: args.accountId,
        lead_id: args.leadId,
        lead_code: args.leadCode,
        contact_id: args.contactId ?? null,
        conversation_id: args.conversationId ?? null,
        customer_name: args.customerName ?? null,
        customer_phone: args.customerPhone ?? null,
        language: romanLang,
        route_label: routeLabel,
        followup_message: followupMessage,
        status: 'pending',
        scheduled_for: scheduledFor,
        owner_notified: false,
      })
      .select('id')
      .maybeSingle();
    if (error) return { ownerNotified: false, error: error.message };
    followupId = inserted?.id ? String(inserted.id) : undefined;
  }

  let ownerNotified = false;
  const ownerPhone = settings?.ownerWhatsappNumber?.replace(/\D/g, '') || '';
  if (ownerPhone && followupId) {
    const dashboardUrl = `${getCanonicalProductionOrigin()}/travel?lead=${encodeURIComponent(args.leadCode)}`;
    const alertText = formatOwnerFollowupSavedAlert({
      leadCode: args.leadCode,
      customerName: args.customerName,
      customerPhone: args.customerPhone,
      routeLabel,
      aiSummary: args.aiSummary,
      followupMessage,
      scheduledForIso: scheduledFor,
      dashboardUrl,
    });

    const sendRes = await sendDirectWhatsAppToPhone(db, {
      accountId: args.accountId,
      recipientPhone: ownerPhone,
      text: alertText,
      senderPhoneNumberId: settings?.notificationSenderPhoneNumberId,
    });

    ownerNotified = sendRes.sent;
    await db
      .from('travel_followups')
      .update({
        owner_notified: ownerNotified,
        updated_at: new Date().toISOString(),
      })
      .eq('id', followupId);
  }

  return { followupId, ownerNotified };
}

/**
 * Send a saved follow-up message directly to the customer on WhatsApp and mark it as sent.
 */
export async function sendFollowupToCustomer(
  db: SupabaseClient,
  args: {
    accountId: string;
    userId: string;
    followupId: string;
    overrideMessage?: string;
  },
): Promise<{ ok: boolean; error?: string }> {
  const { data: row, error } = await db
    .from('travel_followups')
    .select('*')
    .eq('id', args.followupId)
    .eq('account_id', args.accountId)
    .maybeSingle();

  if (error || !row) {
    return { ok: false, error: 'Follow-up record not found.' };
  }

  const textToSend = (args.overrideMessage?.trim() || String(row.followup_message || '')).trim();
  if (!textToSend) {
    return { ok: false, error: 'Follow-up message is empty.' };
  }

  const nowIso = new Date().toISOString();

  try {
    let wamid: string | undefined;

    if (row.conversation_id && row.contact_id) {
      const sent = await engineSendText({
        accountId: args.accountId,
        userId: args.userId,
        conversationId: String(row.conversation_id),
        contactId: String(row.contact_id),
        text: textToSend,
        aiGenerated: false,
      });
      wamid = (sent as { messageId?: string } | null)?.messageId;
    } else if (row.customer_phone) {
      const res = await sendDirectWhatsAppToPhone(db, {
        accountId: args.accountId,
        recipientPhone: String(row.customer_phone),
        text: textToSend,
      });
      if (!res.sent) {
        throw new Error(res.error || 'Failed to send WhatsApp follow-up');
      }
      wamid = res.messageId;
    } else {
      return { ok: false, error: 'Customer phone / conversation is missing for this follow-up.' };
    }

    await db
      .from('travel_followups')
      .update({
        followup_message: textToSend,
        status: 'sent',
        whatsapp_message_id: wamid ?? null,
        error_message: null,
        sent_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', args.followupId);

    // Increment follow_up_count on parent travel_leads if present
    if (row.lead_id) {
      const { data: leadRow } = await db
        .from('travel_leads')
        .select('follow_up_count')
        .eq('id', row.lead_id)
        .maybeSingle();
      const nextCount = Number(leadRow?.follow_up_count ?? 0) + 1;
      await db
        .from('travel_leads')
        .update({ follow_up_count: nextCount, updated_at: nowIso })
        .eq('id', row.lead_id);
    }

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .from('travel_followups')
      .update({
        status: 'failed',
        error_message: msg.slice(0, 500),
        updated_at: nowIso,
      })
      .eq('id', args.followupId);
    return { ok: false, error: msg };
  }
}

/**
 * Build the 2-sheet Excel (.xlsx) workbook:
 *   1) "Leads Summary" — exact 14 requested columns with destinations & IATA airport codes
 *   2) "Follow-ups" — editable follow-up sheet synced with /travel dashboard
 */
export function buildGurujiTravelWorkbook(args: {
  leads: ReadonlyArray<Record<string, unknown>>;
  followups: ReadonlyArray<TravelFollowupRecord | Record<string, unknown>>;
}): Buffer {
  const leadRows = args.leads.map((lead) => {
    const req = (lead.extracted_requirement as Record<string, unknown> | null) ?? {};
    const rawOrigin = String(req.origin ?? '');
    const rawDest = String(req.destination ?? '');
    const originRes = resolveAirport(rawOrigin);
    const destRes = resolveAirport(rawDest);

    const originCity = originRes?.city || rawOrigin || '';
    const originCode =
      String(lead.origin_airport_code ?? req.origin_airport_code ?? originRes?.code ?? '').toUpperCase();
    const destCity = destRes?.city || rawDest || '';
    const destCode =
      String(lead.destination_airport_code ?? req.destination_airport_code ?? destRes?.code ?? '').toUpperCase();

    const slots = ((lead.requirements as Record<string, unknown> | null)?.slots as Record<string, unknown> | null) ?? {};
    const travellers =
      String(
        lead.travellers ??
          req.travellers ??
          slots.passengers ??
          extractTravellersFromText(String(lead.original_message ?? lead.ai_summary ?? '')) ??
          '',
      );

    const travelDates = String(
      req.travel_date ?? req.travel_period ?? slots.departureDate ?? 'Flexible',
    );
    const langCode = String(lead.language ?? 'en') as TravelLanguage;
    const langLabel = LANGUAGE_LABELS[langCode] ?? langCode;
    const serviceType = String(lead.service_type ?? req.service ?? 'general_travel_enquiry')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const aiSummary = String(
      lead.ai_summary ?? req.customer_requirement ?? lead.original_message ?? '',
    );
    const status = String(lead.lifecycle_stage ?? lead.lead_state ?? 'NEW');
    const createdAt = String(lead.created_at ?? lead.updated_at ?? '');

    return [
      String(lead.lead_code ?? String(lead.id ?? '').slice(0, 8)),
      String(lead.customer_name ?? 'WhatsApp Customer'),
      String(lead.customer_phone ?? ''),
      langLabel,
      originCity,
      originCode,
      destCity,
      destCode,
      travelDates,
      travellers,
      serviceType,
      aiSummary,
      status,
      createdAt,
    ];
  });

  const followupRows = args.followups.map((f) => {
    const rec = f as Record<string, unknown>;
    return [
      String(rec.id ?? ''),
      String(rec.lead_code ?? ''),
      String(rec.customer_name ?? 'WhatsApp Customer'),
      String(rec.customer_phone ?? ''),
      String(rec.language ?? 'hinglish'),
      String(rec.route_label ?? 'Not specified'),
      String(rec.status ?? 'pending'),
      String(rec.scheduled_for ?? ''),
      String(rec.followup_message ?? ''),
      rec.owner_notified ? 'Yes' : 'No',
      String(rec.sent_at ?? ''),
      String(rec.updated_at ?? rec.created_at ?? ''),
    ];
  });

  const sheets: XlsxSheetInput[] = [
    {
      name: 'Leads Summary',
      headers: LEADS_XLSX_HEADERS,
      rows: leadRows,
    },
    {
      name: 'Follow-ups',
      headers: FOLLOWUPS_XLSX_HEADERS,
      rows: followupRows,
    },
  ];

  return buildXlsxWorkbook(sheets);
}
