import type { SupabaseClient } from '@supabase/supabase-js';
import { isUniqueViolation } from '@/lib/contacts/dedupe';
import { decrypt } from '@/lib/whatsapp/encryption';
import { sendTemplateMessage } from '@/lib/whatsapp/meta-api';
import { isValidE164, normalizePhone } from '@/lib/whatsapp/phone-utils';
import { recordOutboundBroadcastMessage } from '@/lib/whatsapp/broadcast-conversation-sync';
import { isMessageTemplate } from '@/lib/whatsapp/template-row-guard';
import { extractLeadFields } from './social';
import { fetchLeadgenSubmission } from './graph';

type Disclaimer = { checkbox_key: string; is_checked: boolean | string | number };

export function hasWhatsAppOptIn(disclaimers: Disclaimer[] | undefined, key: string | null) {
  return Boolean(key && disclaimers?.some((item) =>
    item.checkbox_key === key && [true, 1, '1'].includes(item.is_checked),
  ));
}

export async function getLeadFollowUpOptions(db: SupabaseClient, accountId: string) {
  const [sender, templates, tags] = await Promise.all([
    db.from('whatsapp_config').select('phone_number_id').eq('account_id', accountId).eq('status', 'connected').maybeSingle(),
    db.from('message_templates').select('id,name,language,body_text,header_type,header_content,buttons,status')
      .eq('account_id', accountId).ilike('status', 'approved').order('name'),
    db.from('tags').select('id,name').eq('account_id', accountId).order('name'),
  ]);
  if (sender.error || templates.error || tags.error) throw sender.error ?? templates.error ?? tags.error;
  return {
    sender: sender.data?.phone_number_id as string | undefined,
    templates: (templates.data ?? []).filter((row) =>
      (!row.header_type || row.header_type === 'text') &&
      !/\{\{/.test(`${row.body_text ?? ''}${row.header_content ?? ''}${JSON.stringify(row.buttons ?? [])}`)
    ).map((row) => ({ id: row.id, name: row.name, language: row.language || 'en_US' })),
    tags: tags.data ?? [],
  };
}

async function upsertLeadContact(db: SupabaseClient, args: {
  accountId: string; userId: string; phone: string; fullName: string | null; email: string | null;
}) {
  const readContact = () => db.from('contacts').select('id')
    .eq('account_id', args.accountId).eq('phone_normalized', args.phone).maybeSingle();
  const old = await readContact();
  if (old.error) throw old.error;
  if (old.data) return old.data.id as string;

  const created = await db.from('contacts').insert({
    account_id: args.accountId,
    user_id: args.userId,
    name: args.fullName || `+${args.phone}`,
    email: args.email,
    phone: `+${args.phone}`,
  }).select('id').single();
  if (created.data) return created.data.id as string;
  if (!isUniqueViolation(created.error)) throw created.error;
  const raced = await readContact();
  if (raced.error || !raced.data) throw raced.error ?? created.error;
  return raced.data.id as string;
}

async function updateLead(db: SupabaseClient, accountId: string, id: string, body: Record<string, unknown>) {
  const { error } = await db.from('meta_lead_events').update(body).eq('account_id', accountId).eq('id', id);
  if (error) throw error;
}

type LeadJob = { id: string; account_id: string; leadgen_id: string; page_id: string; form_id: string | null };
const leadJobFields = 'id,account_id,leadgen_id,page_id,form_id';

export async function processLeadJob(db: SupabaseClient, id: string, accountId: string) {
  const staleBefore = new Date(Date.now() - 300_000).toISOString();
  const now = new Date().toISOString();
  const claim = await db.from('meta_lead_events').update({ status: 'processing', processing_started_at: now })
    .eq('id', id).eq('account_id', accountId)
    .or(`status.eq.pending,and(status.eq.processing,processing_started_at.lt.${staleBefore})`)
    .select(leadJobFields).maybeSingle<LeadJob>();
  if (claim.error) throw claim.error;
  if (!claim.data) return;
  const job = claim.data;

  let captured = false;
  try {
    const connection = await db.from('meta_social_connections').select('user_id,page_access_token')
      .eq('account_id', accountId).eq('page_id', job.page_id).eq('status', 'connected').maybeSingle();
    if (connection.error || !connection.data) throw connection.error ?? new Error('Reconnect the Facebook Page');
    const submission = await fetchLeadgenSubmission({
      leadgenId: job.leadgen_id, pageAccessToken: decrypt(connection.data.page_access_token),
    });
    const details = extractLeadFields(submission.field_data);
    const formId = submission.form_id || job.form_id;
    if (job.form_id && submission.form_id && job.form_id !== submission.form_id) {
      throw new Error('Meta returned a different form for this lead');
    }
    const phone = normalizePhone(details.phone || '');
    // An international dialing prefix is required before sending. Never guess a country.
    const validPhone = Boolean(details.phone && /^\+(?:[\d ()-]+)$/.test(details.phone) && isValidE164(phone));
    const contactId = validPhone
      ? await upsertLeadContact(db, { accountId, userId: connection.data.user_id, phone, fullName: details.fullName, email: details.email })
      : null;
    const mapping = formId ? await db.from('meta_lead_mappings').select(
      'tag_id,whatsapp_template_name,whatsapp_template_language,whatsapp_sender_id,whatsapp_consent_key',
    ).eq('account_id', accountId).eq('form_id', formId).eq('is_active', true).maybeSingle() : null;
    if (mapping?.error) throw mapping.error;

    const route = mapping?.data;
    if (contactId && route?.tag_id) {
      const { error } = await db.from('contact_tags').upsert(
        { contact_id: contactId, tag_id: route.tag_id }, { onConflict: 'contact_id,tag_id', ignoreDuplicates: true },
      );
      if (error) throw error;
    }

    const optedIn = hasWhatsAppOptIn(submission.custom_disclaimer_responses, route?.whatsapp_consent_key ?? null);
    const sendStatus = !route?.whatsapp_template_name ? 'not_requested'
      : !optedIn ? 'no_opt_in'
      : !contactId ? 'invalid_phone'
      : 'sending';
    await updateLead(db, accountId, id, {
      form_id: formId, contact_id: contactId, full_name: details.fullName, phone: details.phone,
      email: details.email, status: 'captured', error_message: null, whatsapp_status: sendStatus,
    });
    captured = true;
    if (sendStatus !== 'sending' || !route || !contactId) return;

    const [sender, templateRow] = await Promise.all([
      db.from('whatsapp_config').select('phone_number_id,access_token')
        .eq('account_id', accountId).eq('phone_number_id', route.whatsapp_sender_id)
        .eq('status', 'connected').maybeSingle(),
      db.from('message_templates').select('*').eq('account_id', accountId)
        .eq('name', route.whatsapp_template_name).eq('language', route.whatsapp_template_language)
        .ilike('status', 'approved').maybeSingle(),
    ]);
    if (sender.error || templateRow.error) throw sender.error ?? templateRow.error;
    if (!sender.data) throw new Error('The mapped WhatsApp sender is disconnected or has changed');
    if (!isMessageTemplate(templateRow.data)) throw new Error('The mapped template is no longer approved or synced');
    const template = templateRow.data;
    if ((template.header_type && template.header_type !== 'text') ||
      /\{\{/.test(`${template.body_text}${template.header_content ?? ''}${JSON.stringify(template.buttons ?? [])}`)) {
      throw new Error('Choose an approved template without variable fields or media');
    }
    const configToken = decrypt(sender.data.access_token);
    // The row has already been durably claimed for a send. An ambiguous
    // outcome is surfaced for the operator and cannot trigger another send.
    const result = await sendTemplateMessage({
      phoneNumberId: sender.data.phone_number_id, accessToken: configToken,
      to: phone, templateName: template.name, language: template.language || 'en_US', template,
    });
    await updateLead(db, accountId, id, {
      whatsapp_sent: true, whatsapp_status: 'sent', whatsapp_message_id: result.messageId, whatsapp_error: null,
    });
    try {
      await recordOutboundBroadcastMessage({
        db, accountId, contactId, userId: connection.data.user_id,
        templateName: template.name, templateRow: template, whatsappMessageId: result.messageId,
      });
    } catch {
      console.error('[meta-leads] sent WhatsApp follow-up could not be mirrored to the inbox', id);
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 500) : 'Database operation failed';
    await updateLead(db, accountId, id, captured
      ? { whatsapp_status: 'needs_attention', whatsapp_error: detail }
      : { status: 'failed', error_message: detail });
  }
}

export async function drainLeadJobs(db: SupabaseClient) {
  const staleBefore = new Date(Date.now() - 300_000).toISOString();
  const { data, error } = await db.from('meta_lead_events').select('id,account_id')
    .or(`status.eq.pending,and(status.eq.processing,processing_started_at.lt.${staleBefore})`)
    .order('created_at').limit(5);
  if (error?.code === 'PGRST205' || error?.code === '42P01') return;
  if (error) throw error;
  await Promise.all((data ?? []).map((job) => processLeadJob(db, job.id, job.account_id)));
}
