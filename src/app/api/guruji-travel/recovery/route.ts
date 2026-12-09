import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { replayDeadLetterJob } from '@/lib/guruji-travel/recovery';

/**
 * POST /api/guruji-travel/recovery
 * Replay dead-letter jobs or mark operational incidents resolved.
 */
export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('admin');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as
    | { action?: 'replay_job' | 'resolve_incident'; id?: string }
    | null;

  if (!body?.action || !body.id) {
    return NextResponse.json({ error: 'action and id are required' }, { status: 400 });
  }

  const db = supabaseAdmin();
  if (body.action === 'replay_job') {
    const res = await replayDeadLetterJob(db, ctx.accountId, body.id);
    return NextResponse.json(res, { status: res.replayed ? 200 : 404 });
  }

  if (body.action === 'resolve_incident') {
    const { error } = await db
      .from('travel_incidents')
      .update({ resolved: true, resolved_at: new Date().toISOString() })
      .eq('id', body.id)
      .eq('account_id', ctx.accountId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ resolved: true });
  }

  return NextResponse.json({ error: 'Unsupported recovery action' }, { status: 400 });
}
