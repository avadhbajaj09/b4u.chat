import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { buildGurujiTravelWorkbook } from '@/lib/guruji-travel/followups';

/**
 * GET /api/guruji-travel/export
 * Generates and downloads a live 2-sheet Excel (.xlsx) workbook scoped strictly
 * to the caller's account:
 *   - Sheet 1: "Leads Summary" (with destinations & IATA airport codes)
 *   - Sheet 2: "Follow-ups" (synced follow-up messages & statuses)
 */
export async function GET() {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const [leadsRes, followupsRes] = await Promise.all([
    db
      .from('travel_leads')
      .select('*')
      .eq('account_id', ctx.accountId)
      .order('created_at', { ascending: false })
      .limit(1000),
    db
      .from('travel_followups')
      .select('*')
      .eq('account_id', ctx.accountId)
      .order('created_at', { ascending: false })
      .limit(1000)
      .then((res) => res, () => ({ data: [] as Record<string, unknown>[] })),
  ]);

  const leads = (leadsRes.data ?? []) as Record<string, unknown>[];
  const followups = ((followupsRes as { data?: Record<string, unknown>[] | null })?.data ??
    []) as Record<string, unknown>[];

  const buffer = buildGurujiTravelWorkbook({ leads, followups });
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `guruji-travel-leads-followups-${dateStamp}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
