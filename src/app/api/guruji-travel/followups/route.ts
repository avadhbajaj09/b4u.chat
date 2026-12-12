import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  sendFollowupToCustomer,
  upsertLeadFollowupAndNotifyOwner,
} from '@/lib/guruji-travel/followups';
import { parseXlsxWorkbook } from '@/lib/guruji-travel/xlsx';
import type { StructuredTravelRequirement, TravelLanguage } from '@/lib/guruji-travel/types';

/**
 * GET /api/guruji-travel/followups
 * List follow-up sheet entries for the authenticated account.
 */
export async function GET() {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from('travel_followups')
    .select('*')
    .eq('account_id', ctx.accountId)
    .order('updated_at', { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ followups: data ?? [] });
}

/**
 * POST /api/guruji-travel/followups
 * Supports:
 *   1) multipart/form-data with an uploaded `.xlsx` file (syncs edited Follow-ups sheet
 *      and optionally sends rows whose Status is set to "SEND" or "send_now")
 *   2) JSON body:
 *      - { action: 'save', leadId, message, followupId? }
 *      - { action: 'send', followupIds: string[], overrideMessage?: string }
 */
export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const contentType = request.headers.get('content-type') || '';

  // 1) Excel (.xlsx) re-upload / sync
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData();
    const file = form.get('file');
    const autoSendMarked = String(form.get('autoSendMarked') ?? 'false') === 'true';

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please attach a valid .xlsx file.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let sheets;
    try {
      sheets = parseXlsxWorkbook(buffer);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Could not parse .xlsx workbook' },
        { status: 400 },
      );
    }

    const followupSheet =
      sheets.find((s) => s.name.toLowerCase().includes('follow')) ?? sheets[sheets.length - 1];

    if (!followupSheet || followupSheet.rows.length === 0) {
      return NextResponse.json(
        { error: 'No rows found in the Follow-ups sheet of the uploaded .xlsx file.' },
        { status: 400 },
      );
    }

    let updatedCount = 0;
    let sentCount = 0;
    const errors: string[] = [];

    for (const row of followupSheet.rows) {
      const followupId = (row['Follow-up ID'] || '').trim();
      const leadCode = (row['Lead ID'] || '').trim();
      const message = (row['Follow-up Message'] || '').trim();
      const rawStatus = (row['Status'] || '').trim().toLowerCase();

      if (!message) continue;

      let targetId = followupId;

      if (!targetId && leadCode) {
        const { data: match } = await db
          .from('travel_followups')
          .select('id')
          .eq('account_id', ctx.accountId)
          .eq('lead_code', leadCode)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (match?.id) targetId = String(match.id);
      }

      if (!targetId) continue;

      const normalizedStatus =
        rawStatus === 'completed' || rawStatus === 'cancelled' || rawStatus === 'pending'
          ? rawStatus
          : undefined;

      const { error: updErr } = await db
        .from('travel_followups')
        .update({
          followup_message: message,
          ...(normalizedStatus ? { status: normalizedStatus } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetId)
        .eq('account_id', ctx.accountId);

      if (updErr) {
        errors.push(`${leadCode || targetId}: ${updErr.message}`);
        continue;
      }
      updatedCount += 1;

      if (autoSendMarked && (rawStatus === 'send' || rawStatus === 'send_now')) {
        const sendRes = await sendFollowupToCustomer(db, {
          accountId: ctx.accountId,
          userId: ctx.userId,
          followupId: targetId,
          overrideMessage: message,
        });
        if (sendRes.ok) {
          sentCount += 1;
        } else if (sendRes.error) {
          errors.push(`${leadCode || targetId}: ${sendRes.error}`);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      updatedCount,
      sentCount,
      errors,
    });
  }

  // 2) JSON actions: save or send follow-ups
  const body = (await request.json().catch(() => null)) as
    | {
        action: 'save' | 'send';
        followupId?: string;
        followupIds?: string[];
        leadId?: string;
        message?: string;
        overrideMessage?: string;
      }
    | null;

  if (!body?.action) {
    return NextResponse.json({ error: 'Missing action ("save" or "send")' }, { status: 400 });
  }

  if (body.action === 'send') {
    const ids = body.followupIds?.length
      ? body.followupIds
      : body.followupId
        ? [body.followupId]
        : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: 'No follow-up ID provided.' }, { status: 400 });
    }

    const results: Array<{ id: string; ok: boolean; error?: string }> = [];
    for (const id of ids) {
      const res = await sendFollowupToCustomer(db, {
        accountId: ctx.accountId,
        userId: ctx.userId,
        followupId: id,
        overrideMessage: ids.length === 1 ? body.overrideMessage : undefined,
      });
      results.push({ id, ...res });
    }

    const sentCount = results.filter((r) => r.ok).length;
    const failed = results.filter((r) => !r.ok);
    return NextResponse.json({
      ok: failed.length === 0,
      sentCount,
      failedCount: failed.length,
      results,
    });
  }

  if (body.action === 'save') {
    if (body.followupId && body.message?.trim()) {
      const { error } = await db
        .from('travel_followups')
        .update({
          followup_message: body.message.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', body.followupId)
        .eq('account_id', ctx.accountId);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, followupId: body.followupId });
    }

    if (body.leadId) {
      const { data: lead } = await db
        .from('travel_leads')
        .select('*')
        .eq('id', body.leadId)
        .eq('account_id', ctx.accountId)
        .maybeSingle();

      if (!lead) {
        return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
      }

      const req = (lead.extracted_requirement as StructuredTravelRequirement | null) ?? {
        intent: String(lead.intent ?? 'travel_enquiry'),
        service: String(lead.service_type ?? 'general_travel_enquiry'),
        origin: null,
        destination: null,
        travel_period: null,
        travel_date: null,
        urgency: 'normal',
        customer_requirement: String(lead.ai_summary ?? lead.original_message ?? 'Travel enquiry'),
        additional_information: null,
        language: (lead.language as TravelLanguage) || 'hinglish',
        existing_booking_reference: null,
        requires_owner_action: true,
        confidence: 0.8,
      };

      const saved = await upsertLeadFollowupAndNotifyOwner(db, {
        accountId: ctx.accountId,
        leadId: String(lead.id),
        leadCode: String(lead.lead_code ?? String(lead.id).slice(0, 8)),
        contactId: (lead.contact_id as string | null) ?? null,
        conversationId: (lead.conversation_id as string | null) ?? null,
        customerName: (lead.customer_name as string | null) ?? null,
        customerPhone: (lead.customer_phone as string | null) ?? null,
        language: (lead.language as TravelLanguage) || 'hinglish',
        requirement: req,
        aiSummary: String(lead.ai_summary ?? req.customer_requirement),
        customMessage: body.message,
      });

      return NextResponse.json({ ok: true, ...saved });
    }

    return NextResponse.json({ error: 'Provide followupId or leadId to save.' }, { status: 400 });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
