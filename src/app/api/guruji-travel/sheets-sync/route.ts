import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  GURUJI_SHEET_TABS,
  syncAllGurujiDataToGoogleSheet,
} from '@/lib/guruji-travel/google-sheets-sync';

/**
 * GET /api/guruji-travel/sheets-sync
 * Returns whether Google is connected and the live Guruji Travel Google Sheet URL if provisioned.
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

  const sheetId = process.env.GURUJI_GOOGLE_SHEET_ID?.trim() || (cfg?.google_sheet_id as string | undefined) || null;
  return NextResponse.json({
    connected: Boolean(conn),
    spreadsheetId: sheetId,
    spreadsheetUrl: sheetId
      ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/edit`
      : null,
  });
}

/**
 * POST /api/guruji-travel/sheets-sync
 * Creates (if needed) and syncs all Guruji Travel leads & follow-ups into the live Google Sheet.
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
