import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MEDICAL_STORE_TARGET } from './constants';
import type { MedicalStoreLeadState, MedicalStoreOwnerNotificationEvent } from './types';

export function buildMedicalOwnerNotificationKey(args: {
  accountId: string;
  contactId: string;
  eventType: MedicalStoreOwnerNotificationEvent;
  inboundMessageId: string;
}): string {
  const raw = `${args.accountId}:${args.contactId}:${args.eventType}:${args.inboundMessageId}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

export function formatMedicalOwnerNotificationMessage(args: {
  lead: MedicalStoreLeadState;
  eventType: MedicalStoreOwnerNotificationEvent;
  inboxUrl: string;
}): string {
  const { lead, inboxUrl } = args;
  const customerName = lead.customerProfileName?.trim() || 'अज्ञात ग्राहक';
  const customerNumber = lead.customerWaId || 'उपलब्ध नहीं';
  const storeName = lead.storeName?.trim() || 'अभी नहीं बताया';
  const city = lead.storeLocation?.trim() || 'अभी नहीं बताया';
  const requirement =
    lead.customerRequirement?.trim() ||
    (args.eventType === 'quotation_requested'
      ? 'मेडिकल स्टोर वेबसाइट कीमत / कोटेशन जानकारी'
      : args.eventType === 'documents_completed'
        ? 'वेबसाइट दस्तावेज समीक्षा एवं विकास'
        : args.eventType === 'human_handover_requested'
          ? 'टीम से सीधी बात (Human Handover)'
          : args.eventType === 'support_ticket_created'
            ? 'तकनीकी सहायता अनुरोध'
            : 'मेडिकल स्टोर वेबसाइट बनवाना');
  const docStatus =
    lead.documentsReceived > 0
      ? `${lead.documentStatus} (${lead.documentsReceived})`
      : lead.documentStatus || 'Not Submitted';

  return [
    '🔔 नई मेडिकल स्टोर वेबसाइट Enquiry',
    `ग्राहक: ${customerName}`,
    `WhatsApp: ${customerNumber}`,
    `मेडिकल स्टोर: ${storeName}`,
    `शहर: ${city}`,
    `आवश्यकता: ${requirement}`,
    `दस्तावेज: ${docStatus}`,
    `स्थिति: ${lead.leadStatus}`,
    `B4U.chat Inbox: ${inboxUrl}`,
  ].join('\n');
}

export interface SendMedicalOwnerNotificationArgs {
  accountId: string;
  ownerUserId: string;
  leadId: string;
  lead: MedicalStoreLeadState;
  eventType: MedicalStoreOwnerNotificationEvent;
  inboundMessageId: string;
  verifiedOwnerEmail?: string | null;
}

/**
 * Sends idempotent owner notifications using B4U.chat native inbox alerts
 * and (strictly when configured + verified) email delivery. Never sends
 * private documents as attachments and never sends WhatsApp messages from
 * the target business number to itself.
 */
export async function sendMedicalOwnerNotification(
  db: SupabaseClient,
  args: SendMedicalOwnerNotificationArgs,
): Promise<{
  created: boolean;
  inboxNotificationSent: boolean;
  emailNotificationSent: boolean;
  emailStatus: string;
}> {
  const idempotencyKey = buildMedicalOwnerNotificationKey({
    accountId: args.accountId,
    contactId: args.lead.contactId,
    eventType: args.eventType,
    inboundMessageId: args.inboundMessageId,
  });

  const conversationId = args.lead.conversationId;
  const inboxUrl = conversationId
    ? `https://b4u.chat/inbox?c=${encodeURIComponent(conversationId)}`
    : 'https://b4u.chat/inbox';

  const messageBody = formatMedicalOwnerNotificationMessage({
    lead: args.lead,
    eventType: args.eventType,
    inboxUrl,
  });

  const { data: insertedRows, error: insertErr } = await db
    .from('medical_store_owner_notifications')
    .upsert(
      {
        account_id: args.accountId,
        lead_id: args.leadId,
        contact_id: args.lead.contactId,
        conversation_id: conversationId,
        event_type: args.eventType,
        idempotency_key: idempotencyKey,
        message_body: messageBody,
        inbox_notification_sent: false,
        email_notification_sent: false,
        email_status: 'pending',
      },
      { onConflict: 'account_id,idempotency_key', ignoreDuplicates: true },
    )
    .select('id');

  if (insertErr) {
    console.error('[medical-store] notification record failed:', insertErr.message);
    return {
      created: false,
      inboxNotificationSent: false,
      emailNotificationSent: false,
      emailStatus: 'insert_error',
    };
  }

  if (!insertedRows || insertedRows.length === 0) {
    // Idempotent duplicate suppression
    return {
      created: false,
      inboxNotificationSent: false,
      emailNotificationSent: false,
      emailStatus: 'duplicate_suppressed',
    };
  }

  const recordId = insertedRows[0].id;
  let inboxNotificationSent = false;

  // 1) Native B4U.chat inbox notification (compatible with 027_notifications schema)
  if (conversationId) {
    const titlePrefix =
      args.eventType === 'human_handover_requested'
        ? 'Human Handover — Medical Store'
        : args.eventType === 'documents_completed'
          ? 'Documents Received — Medical Store'
          : args.eventType === 'quotation_requested'
            ? 'Pricing Enquiry — Medical Store'
            : args.eventType === 'support_ticket_created'
              ? 'Support Ticket — Medical Store'
              : 'New Website Lead — Medical Store';

    const { error: notifErr } = await db.from('notifications').insert({
      account_id: args.accountId,
      user_id: args.ownerUserId,
      type: 'conversation_assigned',
      conversation_id: conversationId,
      contact_id: args.lead.contactId,
      title: `${titlePrefix}: ${args.lead.storeName || args.lead.customerProfileName || args.lead.customerWaId}`,
      body: messageBody,
    });
    if (!notifErr) {
      inboxNotificationSent = true;
    } else {
      console.warn('[medical-store] native notifications insert notice:', notifErr.message);
    }
  }

  // 2) Optional email delivery only if Resend + verified sender are explicitly configured
  //    AND recipient equals verified authorized owner email (zero attachment leaks).
  let emailNotificationSent = false;
  let emailStatus = 'not_configured';
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  const recipient = (args.verifiedOwnerEmail ?? '').toLowerCase().trim();

  if (resendKey && fromEmail && recipient === MEDICAL_STORE_TARGET.accountEmail) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject: `नई मेडिकल स्टोर वेबसाइट Enquiry — ${args.lead.storeName || args.lead.customerProfileName || args.lead.customerWaId}`,
          text: messageBody,
        }),
      });
      if (resp.ok) {
        emailNotificationSent = true;
        emailStatus = 'sent';
      } else {
        emailStatus = `provider_http_${resp.status}`;
      }
    } catch {
      emailStatus = 'provider_error';
    }
  }

  await db
    .from('medical_store_owner_notifications')
    .update({
      inbox_notification_sent: inboxNotificationSent,
      email_notification_sent: emailNotificationSent,
      email_status: emailStatus,
    })
    .eq('id', recordId);

  return {
    created: true,
    inboxNotificationSent,
    emailNotificationSent,
    emailStatus,
  };
}
