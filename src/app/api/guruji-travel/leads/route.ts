import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { detectTravelLanguage } from '@/lib/guruji-travel/i18n';
import { enqueueTravelDurableJob } from '@/lib/guruji-travel/recovery';
import { loadGurujiWorkspaceForAccount } from '@/lib/guruji-travel/runtime';
import type { TravelServiceId } from '@/lib/guruji-travel/types';

/**
 * POST /api/guruji-travel/leads
 * Captures Click-to-WhatsApp ads, Meta Lead Ads, or website enquiry forms
 * into durable storage for the isolated Guruji Travel workspace.
 */
export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as
    | {
        sourceChannel?: 'whatsapp' | 'ctwa_ad' | 'meta_lead_ad' | 'website_form';
        adCampaignId?: string;
        adName?: string;
        consentMarketing?: boolean;
        serviceType?: TravelServiceId;
        message?: string;
        requirements?: Record<string, unknown>;
        idempotencyKey?: string;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const db = supabaseAdmin();
  const workspace = await loadGurujiWorkspaceForAccount(db, ctx.accountId);
  if (!workspace) {
    return NextResponse.json(
      { error: 'Guruji Travel workspace is not enabled for this account.' },
      { status: 403 },
    );
  }

  const language = detectTravelLanguage(body.message || '');
  const eventKey = body.idempotencyKey || `lead-${ctx.accountId}-${Date.now()}`;

  await enqueueTravelDurableJob(db, {
    accountId: ctx.accountId,
    jobType: 'lead_capture',
    idempotencyKey: eventKey,
    payload: {
      sourceChannel: body.sourceChannel || 'website_form',
      adCampaignId: body.adCampaignId || null,
    },
  });

  const { data: lead, error } = await db
    .from('travel_leads')
    .insert({
      account_id: ctx.accountId,
      source_channel: body.sourceChannel || 'website_form',
      ad_campaign_id: body.adCampaignId ?? null,
      ad_name: body.adName ?? null,
      consent_marketing: Boolean(body.consentMarketing),
      language,
      service_type: body.serviceType ?? 'general_inquiry',
      lead_state: 'new',
      requirements: body.requirements ?? {},
      last_inbound_event_id: eventKey,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ lead }, { status: 201 });
}
