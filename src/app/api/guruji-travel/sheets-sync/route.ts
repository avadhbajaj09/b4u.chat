import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  GURUJI_SHEET_TABS,
  resolveConfiguredGurujiSheetIds,
  sheetUrl,
  syncAllGurujiDataToGoogleSheet,
} from '@/lib/guruji-travel/google-sheets-sync';

/**
 * GET /api/guruji-travel/sheets-sync
 * Returns whether Google is connected and the live Guruji Travel Google Sheet URL(s).
 */
export async function GET() {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const [{ data: conn }, { data: cfg }] = await Promise.all([
    db
      .from('google_connections')
      .select('account_id')
      .eq('account_id', ctx.accountId)
      .maybeSingle(),
    db
      .from('sheet_configs')
      .select('google_sheet_id')
      .eq('account_id', ctx.accountId)
      .eq('sheet_type', 'custom')
      .eq('tab_name', GURUJI_SHEET_TABS.leads)
      .eq('active', true)
      .maybeSingle(),
  ]);

  const configured = resolveConfiguredGurujiSheetIds();
  const leadsId = configured.leadsId || (cfg?.google_sheet_id as string | undefined) || null;
  const followupsId = configured.followupsId || leadsId;
  const chatLogId = configured.chatLogId || leadsId;

  return NextResponse.json({
    connected: Boolean(conn),
    spreadsheetId: leadsId,
    spreadsheetUrl: leadsId ? sheetUrl(leadsId) : null,
    sheets: leadsId
      ? {
          leads: { spreadsheetId: leadsId, spreadsheetUrl: sheetUrl(leadsId) },
          followups: {
            spreadsheetId: followupsId ?? leadsId,
            spreadsheetUrl: sheetUrl(followupsId ?? leadsId),
          },
          chatLog: {
            spreadsheetId: chatLogId ?? leadsId,
            spreadsheetUrl: sheetUrl(chatLogId ?? leadsId),
          },
        }
      : null,
  });
}

/**
 * POST /api/guruji-travel/sheets-sync
 * Syncs all Guruji Travel leads & follow-ups into the live Google Sheet(s).
 */
export async function POST() {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('agent');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const res = await syncAllGurujiDataToGoogleSheet(db, ctx.accountId);
  if (!res.synced) {
    return NextResponse.json(
      { error: res.error || 'Could not sync to Google Sheets' },
      { status: 400 },
    );
  }

  return NextResponse.json(res);
}
