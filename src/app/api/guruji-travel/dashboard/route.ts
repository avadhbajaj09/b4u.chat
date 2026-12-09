import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getTravelDashboardSnapshot } from '@/lib/guruji-travel/runtime';
import { TRAVEL_SERVICE_CATALOG } from '@/lib/guruji-travel/catalog';
import type { TravelServiceId } from '@/lib/guruji-travel/types';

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
 * Toggle demoMode, voiceRepliesEnabled, or individual service module flags for this account.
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
        serviceModuleToggle?: {
          serviceId: TravelServiceId;
          enabled?: boolean;
          demoEnabled?: boolean;
          liveBookingEnabled?: boolean;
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

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.demoMode === 'boolean') patch.demo_mode = body.demoMode;
  if (typeof body.voiceRepliesEnabled === 'boolean') patch.voice_replies_enabled = body.voiceRepliesEnabled;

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
