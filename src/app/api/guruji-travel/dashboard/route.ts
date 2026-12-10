import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getTravelDashboardSnapshot } from '@/lib/guruji-travel/runtime';
import { TRAVEL_SERVICE_CATALOG } from '@/lib/guruji-travel/catalog';
import { buildGurujiEnquiryFlowJson } from '@/lib/guruji-travel/meta-flows';
import { decrypt } from '@/lib/whatsapp/encryption';
import {
  createWabaFlow,
  listWabaFlows,
  publishWabaFlow,
  uploadWabaFlowJson,
} from '@/lib/whatsapp/meta-api';
import type {
  TravelLeadLifecycle,
  TravelOwnerNotificationSettings,
  TravelServiceId,
} from '@/lib/guruji-travel/types';

/**
 * GET /api/guruji-travel/dashboard
 * Owner travel automation dashboard telemetry scoped to the caller's account.
 */
export async function GET() {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const snapshot = await getTravelDashboardSnapshot(db, ctx.accountId);

  return NextResponse.json({
    ...snapshot,
    catalog: TRAVEL_SERVICE_CATALOG,
  });
}

/**
 * PATCH /api/guruji-travel/dashboard
 * Update workspace flags, owner notification/STT settings, campaign routes,
 * or execute owner lead actions (Pause/Resume AI, Mark Contacted, Save Note, Lifecycle).
 */
export async function PATCH(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('admin');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as
    | {
        demoMode?: boolean;
        voiceRepliesEnabled?: boolean;
        phase2QuotingEnabled?: boolean;
        serviceModuleToggle?: {
          serviceId: TravelServiceId;
          enabled?: boolean;
          demoEnabled?: boolean;
          liveBookingEnabled?: boolean;
        };
        ownerSettings?: Partial<TravelOwnerNotificationSettings>;
        leadAction?: {
          leadId: string;
          action:
            | 'pause_ai'
            | 'resume_ai'
            | 'mark_contacted'
            | 'mark_completed'
            | 'save_note'
            | 'update_lifecycle';
          note?: string;
          lifecycleStage?: TravelLeadLifecycle;
        };
        addCampaignRoute?: {
          sourceId?: string;
          campaignName: string;
          headlinePattern?: string;
          defaultService: string;
          defaultIntent: string;
          defaultRoute?: string;
        };
        provisionEnquiryFlow?: {
          language?: 'en' | 'hi' | 'pa';
          publish?: boolean;
        };
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: current } = await db
    .from('travel_workspaces')
    .select('*')
    .eq('account_id', ctx.accountId)
    .maybeSingle();

  if (!current) {
    return NextResponse.json(
      { error: 'Guruji Travel workspace is not provisioned for this account.' },
      { status: 404 },
    );
  }

  // 1) Owner lead actions
  if (body.leadAction) {
    const { leadId, action, note, lifecycleStage } = body.leadAction;
    const nowIso = new Date().toISOString();
    const leadPatch: Record<string, unknown> = { updated_at: nowIso };
    let summary = `Owner executed ${action}`;

    if (action === 'pause_ai') {
      leadPatch.ai_paused = true;
      summary = 'Owner paused AI auto-replies for this conversation';
    } else if (action === 'resume_ai') {
      leadPatch.ai_paused = false;
      summary = 'Owner resumed AI auto-replies';
    } else if (action === 'mark_contacted') {
      leadPatch.lifecycle_stage = 'QUOTATION_SENT';
      leadPatch.quotation_status = 'sent';
      summary = 'Owner marked lead as contacted / quotation sent';
    } else if (action === 'mark_completed') {
      leadPatch.lifecycle_stage = 'COMPLETED';
      leadPatch.lead_state = 'closed';
      summary = 'Owner marked lead journey as completed';
    } else if (action === 'save_note') {
      leadPatch.owner_notes = (note ?? '').slice(0, 2000);
      summary = 'Owner updated internal lead notes';
    } else if (action === 'update_lifecycle' && lifecycleStage) {
      leadPatch.lifecycle_stage = lifecycleStage;
      summary = `Lifecycle updated to ${lifecycleStage}`;
    }

    const { error: leadErr } = await db
      .from('travel_leads')
      .update(leadPatch)
      .eq('id', leadId)
      .eq('account_id', ctx.accountId);

    if (leadErr) {
      return NextResponse.json({ error: leadErr.message }, { status: 500 });
    }

    await db
      .from('travel_lead_events')
      .insert({
        account_id: ctx.accountId,
        lead_id: leadId,
        event_type: `owner_${action}`,
        lifecycle_stage: (leadPatch.lifecycle_stage as string | undefined) ?? null,
        actor: ctx.userId,
        summary,
      })
      .then(() => null, () => null);

    return NextResponse.json({ ok: true });
  }

  // 2) Add campaign route
  if (body.addCampaignRoute?.campaignName) {
    const r = body.addCampaignRoute;
    const { error: routeErr } = await db.from('travel_campaign_routes').insert({
      account_id: ctx.accountId,
      source_id: r.sourceId?.trim() || null,
      campaign_name: r.campaignName.trim(),
      headline_pattern: r.headlinePattern?.trim() || null,
      default_service: r.defaultService || 'flight_ticket',
      default_intent: r.defaultIntent || 'flight_enquiry',
      default_route: r.defaultRoute?.trim() || null,
      active: true,
    });
    if (routeErr) {
      return NextResponse.json({ error: routeErr.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  // 2b) Provision & publish native WhatsApp Enquiry Flow directly onto connected Meta WABA
  if (body.provisionEnquiryFlow) {
    const { data: waCfg } = await db
      .from('whatsapp_config')
      .select('waba_id, access_token')
      .eq('account_id', ctx.accountId)
      .maybeSingle();

    if (!waCfg?.waba_id || !waCfg?.access_token) {
      return NextResponse.json(
        { error: 'Connect your WhatsApp Business Account first before creating a Meta Flow.' },
        { status: 400 },
      );
    }

    let accessToken = '';
    try {
      accessToken =
        waCfg.access_token === '__ENV__' && process.env.META_SYSTEM_USER_TOKEN
          ? process.env.META_SYSTEM_USER_TOKEN.trim()
          : decrypt(String(waCfg.access_token));
    } catch {
      accessToken = process.env.META_SYSTEM_USER_TOKEN?.trim() || '';
    }
    if (!accessToken) {
      return NextResponse.json({ error: 'Meta access token could not be decrypted.' }, { status: 400 });
    }

    const flowLang = body.provisionEnquiryFlow.language ?? 'en';
    const flowName = `Guruji Travel Quick Enquiry (${flowLang.toUpperCase()})`;
    const flowJson = buildGurujiEnquiryFlowJson(flowLang) as Record<string, unknown>;

    try {
      const existingFlows = await listWabaFlows({
        wabaId: String(waCfg.waba_id),
        accessToken,
      }).catch(() => []);
      const existing = existingFlows.find((f) => f.name === flowName);
      const flowId = existing?.id ?? (
        await createWabaFlow({
          wabaId: String(waCfg.waba_id),
          accessToken,
          name: flowName,
          categories: ['LEAD_GENERATION'],
        })
      ).id;

      const uploadRes = await uploadWabaFlowJson({
        flowId,
        accessToken,
        flowJson,
      });

      let flowMode: 'draft' | 'published' = existing?.status === 'PUBLISHED' ? 'published' : 'draft';
      if (body.provisionEnquiryFlow.publish !== false && flowMode !== 'published') {
        await publishWabaFlow({ flowId, accessToken });
        flowMode = 'published';
      }

      await db
        .from('travel_settings')
        .upsert(
          {
            account_id: ctx.accountId,
            enquiry_flow_id: flowId,
            enquiry_flow_mode: flowMode,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'account_id' },
        );

      return NextResponse.json({
        ok: true,
        flowId,
        flowMode,
        validationErrors: uploadRes.validationErrors ?? [],
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed provisioning Meta WhatsApp Flow' },
        { status: 502 },
      );
    }
  }

  // 3) Update owner notification + STT settings
  if (body.ownerSettings) {
    const s = body.ownerSettings;
    const { error: setErr } = await db
      .from('travel_settings')
      .upsert(
        {
          account_id: ctx.accountId,
          ...(s.ownerName !== undefined ? { owner_name: s.ownerName } : {}),
          ...(s.ownerWhatsappNumber !== undefined
            ? { owner_whatsapp_number: s.ownerWhatsappNumber.replace(/\D/g, '') }
            : {}),
          ...(s.notificationSenderPhoneNumberId !== undefined
            ? { notification_sender_phone_number_id: s.notificationSenderPhoneNumberId }
            : {}),
          ...(s.notificationLanguage !== undefined
            ? { notification_language: s.notificationLanguage }
            : {}),
          ...(s.notificationTemplateName !== undefined
            ? { notification_template_name: s.notificationTemplateName || null }
            : {}),
          ...(typeof s.notifyUrgentOnly === 'boolean' ? { notify_urgent_only: s.notifyUrgentOnly } : {}),
          ...(typeof s.batchNotifications === 'boolean'
            ? { batch_notifications: s.batchNotifications }
            : {}),
          ...(typeof s.followupEnabled === 'boolean' ? { followup_enabled: s.followupEnabled } : {}),
          ...(s.sttProvider !== undefined ? { stt_provider: s.sttProvider } : {}),
          ...(s.sttModel !== undefined ? { stt_model: s.sttModel } : {}),
          ...(s.aiModel !== undefined ? { ai_model: s.aiModel } : {}),
          ...(s.enquiryFlowId !== undefined ? { enquiry_flow_id: s.enquiryFlowId?.trim() || null } : {}),
          ...(s.enquiryFlowMode !== undefined ? { enquiry_flow_mode: s.enquiryFlowMode } : {}),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'account_id' },
      );

    if (setErr) {
      return NextResponse.json({ error: setErr.message }, { status: 500 });
    }
  }

  // 4) Update workspace flags
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.demoMode === 'boolean') patch.demo_mode = body.demoMode;
  if (typeof body.voiceRepliesEnabled === 'boolean') patch.voice_replies_enabled = body.voiceRepliesEnabled;
  if (typeof body.phase2QuotingEnabled === 'boolean') {
    patch.phase2_quoting_enabled = body.phase2QuotingEnabled;
    patch.lead_capture_only = !body.phase2QuotingEnabled;
  }

  if (body.serviceModuleToggle) {
    const existingModules = (current.service_modules as Record<string, Record<string, unknown>>) ?? {};
    const svcId = body.serviceModuleToggle.serviceId;
    patch.service_modules = {
      ...existingModules,
      [svcId]: {
        ...(existingModules[svcId] ?? { enabled: true, demoEnabled: true, liveBookingEnabled: false }),
        ...(typeof body.serviceModuleToggle.enabled === 'boolean' ? { enabled: body.serviceModuleToggle.enabled } : {}),
        ...(typeof body.serviceModuleToggle.demoEnabled === 'boolean'
          ? { demoEnabled: body.serviceModuleToggle.demoEnabled }
          : {}),
        ...(typeof body.serviceModuleToggle.liveBookingEnabled === 'boolean'
          ? { liveBookingEnabled: body.serviceModuleToggle.liveBookingEnabled }
          : {}),
      },
    };
  }

  const { data: updated, error } = await db
    .from('travel_workspaces')
    .update(patch)
    .eq('account_id', ctx.accountId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ workspace: updated });
}
