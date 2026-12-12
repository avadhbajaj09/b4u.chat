import type { SupabaseClient } from '@supabase/supabase-js';
import {
  a1,
  accessToken,
  encryptGoogleSecret,
  googleApi,
  randomSecret,
} from '@/lib/google/sheets';
import {
  extractTravellersFromText,
  formatRouteWithAirports,
  resolveAirport,
} from './airports';
import { FOLLOWUPS_XLSX_HEADERS, LEADS_XLSX_HEADERS } from './followups';
import { LANGUAGE_LABELS } from './i18n';
import type {
  StructuredTravelRequirement,
  TravelLanguage,
  TravelReceivedVia,
} from './types';

export const GURUJI_SHEET_TABS = {
  leads: 'Leads Summary',
  followups: 'Follow-ups',
  chatLog: 'Chat Log',
} as const;

export const GURUJI_CHAT_LOG_HEADERS = [
  'Timestamp',
  'Lead ID',
  'Customer Name',
  'Phone',
  'Channel',
  'Language',
  'Customer Message',
  'AI Reply',
  'Route',
] as const;

function sheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
}

function formatLeadRowValues(lead: Record<string, unknown>): string[] {
  const req = (lead.extracted_requirement as Record<string, unknown> | null) ?? {};
  const rawOrigin = String(req.origin ?? '');
  const rawDest = String(req.destination ?? '');
  const originRes = resolveAirport(rawOrigin);
  const destRes = resolveAirport(rawDest);

  const originCity = originRes?.city || rawOrigin || '';
  const originCode = String(
    lead.origin_airport_code ?? req.origin_airport_code ?? originRes?.code ?? '',
  ).toUpperCase();
  const destCity = destRes?.city || rawDest || '';
  const destCode = String(
    lead.destination_airport_code ?? req.destination_airport_code ?? destRes?.code ?? '',
  ).toUpperCase();

  const slots =
    ((lead.requirements as Record<string, unknown> | null)?.slots as Record<string, unknown> | null) ??
    {};
  const travellers = String(
    lead.travellers ??
      req.travellers ??
      slots.passengers ??
      extractTravellersFromText(String(lead.original_message ?? lead.ai_summary ?? '')) ??
      '',
  );

  const travelDates = String(
    req.travel_date ?? req.travel_period ?? slots.departureDate ?? 'Flexible',
  );
  const langCode = String(lead.language ?? 'en') as TravelLanguage;
  const langLabel = LANGUAGE_LABELS[langCode] ?? langCode;
  const serviceType = String(lead.service_type ?? req.service ?? 'general_travel_enquiry')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const aiSummary = String(
    lead.ai_summary ?? req.customer_requirement ?? lead.original_message ?? '',
  );
  const status = String(lead.lifecycle_stage ?? lead.lead_state ?? 'NEW');
  const createdAt = String(lead.created_at ?? lead.updated_at ?? new Date().toISOString());

  return [
    String(lead.lead_code ?? String(lead.id ?? '').slice(0, 8)),
    String(lead.customer_name ?? 'WhatsApp Customer'),
    String(lead.customer_phone ?? ''),
    langLabel,
    originCity,
    originCode,
    destCity,
    destCode,
    travelDates,
    travellers,
    serviceType,
    aiSummary,
    status,
    createdAt,
  ];
}

function formatFollowupRowValues(rec: Record<string, unknown>): string[] {
  return [
    String(rec.id ?? ''),
    String(rec.lead_code ?? ''),
    String(rec.customer_name ?? 'WhatsApp Customer'),
    String(rec.customer_phone ?? ''),
    String(rec.language ?? 'hinglish'),
    String(rec.route_label ?? 'Not specified'),
    String(rec.status ?? 'pending'),
    String(rec.scheduled_for ?? ''),
    String(rec.followup_message ?? ''),
    rec.owner_notified ? 'Yes' : 'No',
    String(rec.sent_at ?? ''),
    String(rec.updated_at ?? rec.created_at ?? ''),
  ];
}

async function ensureTabsAndHeaders(
  token: string,
  spreadsheetId: string,
): Promise<void> {
  const meta = await googleApi<{
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
  );

  const existingTabs = new Set(
    (meta.sheets ?? []).map((s) => s.properties?.title).filter(Boolean) as string[],
  );

  const requiredTabs: Array<{ title: string; headers: readonly string[] }> = [
    { title: GURUJI_SHEET_TABS.leads, headers: LEADS_XLSX_HEADERS },
    { title: GURUJI_SHEET_TABS.followups, headers: FOLLOWUPS_XLSX_HEADERS },
    { title: GURUJI_SHEET_TABS.chatLog, headers: GURUJI_CHAT_LOG_HEADERS },
  ];

  const missingTabs = requiredTabs.filter((t) => !existingTabs.has(t.title));
  if (missingTabs.length > 0) {
    await googleApi(
      token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      'POST',
      {
        requests: missingTabs.map((t) => ({
          addSheet: { properties: { title: t.title } },
        })),
      },
    );
  }

  // Ensure header rows exist on all 3 tabs
  await googleApi(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    'POST',
    {
      valueInputOption: 'RAW',
      data: requiredTabs.map((t) => ({
        range: a1(t.title, 'A1'),
        values: [[...t.headers]],
      })),
    },
  );
}

/**
 * Look up or auto-create the dedicated "Guruji Travel — Live Leads & Follow-ups"
 * Google Spreadsheet for this account (requires Google connected in b4u.chat/integrations).
 */
export async function ensureGurujiGoogleSheet(
  db: SupabaseClient,
  accountId: string,
): Promise<{
  connected: boolean;
  token?: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  error?: string;
}> {
  let token = '';
  try {
    token = await accessToken(db, accountId);
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : 'Google is not connected',
    };
  }

  const envSheetId = process.env.GURUJI_GOOGLE_SHEET_ID?.trim();
  if (envSheetId) {
    await ensureTabsAndHeaders(token, envSheetId);
    return {
      connected: true,
      token,
      spreadsheetId: envSheetId,
      spreadsheetUrl: sheetUrl(envSheetId),
    };
  }

  const { data: existing } = await db
    .from('sheet_configs')
    .select('google_sheet_id')
    .eq('account_id', accountId)
    .eq('sheet_type', 'custom')
    .eq('tab_name', GURUJI_SHEET_TABS.leads)
    .eq('active', true)
    .maybeSingle();

  if (existing?.google_sheet_id) {
    const id = String(existing.google_sheet_id);
    return {
      connected: true,
      token,
      spreadsheetId: id,
      spreadsheetUrl: sheetUrl(id),
    };
  }

  // Create a brand-new 3-tab live spreadsheet in the user's Google Drive
  const created = await googleApi<{ spreadsheetId: string }>(
    token,
    'https://sheets.googleapis.com/v4/spreadsheets',
    'POST',
    {
      properties: { title: 'Guruji Travel — Live Leads & Follow-ups' },
      sheets: [
        { properties: { title: GURUJI_SHEET_TABS.leads } },
        { properties: { title: GURUJI_SHEET_TABS.followups } },
        { properties: { title: GURUJI_SHEET_TABS.chatLog } },
      ],
    },
  );

  const spreadsheetId = created.spreadsheetId;

  // Move into the account's Google Drive folder if provisioned
  const { data: conn } = await db
    .from('google_connections')
    .select('folder_id')
    .eq('account_id', accountId)
    .maybeSingle();

  if (conn?.folder_id) {
    try {
      const file = await googleApi<{ parents?: string[] }>(
        token,
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=parents`,
      );
      const query = new URLSearchParams({
        addParents: String(conn.folder_id),
        fields: 'id',
      });
      if (file.parents?.length) {
        query.set('removeParents', file.parents.join(','));
      }
      await googleApi(
        token,
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?${query}`,
        'PATCH',
      );
    } catch {
      // Non-fatal: spreadsheet still lives in root Drive
    }
  }

  await ensureTabsAndHeaders(token, spreadsheetId);

  // Persist spreadsheet ID in existing sheet_configs table (no new migration required)
  await db
    .from('sheet_configs')
    .insert({
      account_id: accountId,
      sheet_type: 'custom',
      google_sheet_id: spreadsheetId,
      tab_name: GURUJI_SHEET_TABS.leads,
      active: true,
      webhook_secret_encrypted: encryptGoogleSecret(randomSecret()),
    })
    .then(() => null, () => null);

  return {
    connected: true,
    token,
    spreadsheetId,
    spreadsheetUrl: sheetUrl(spreadsheetId),
  };
}

async function upsertRowByFirstColumn(args: {
  token: string;
  spreadsheetId: string;
  tab: string;
  keyValue: string;
  rowValues: string[];
}): Promise<void> {
  const colRange = encodeURIComponent(a1(args.tab, 'A:A'));
  const existing = await googleApi<{ values?: string[][] }>(
    args.token,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(args.spreadsheetId)}/values/${colRange}`,
  );
  const colA = existing.values ?? [];
  let matchedRowNumber = -1;
  for (let i = 1; i < colA.length; i++) {
    if (String(colA[i]?.[0] ?? '').trim() === args.keyValue) {
      matchedRowNumber = i + 1;
      break;
    }
  }

  if (matchedRowNumber >= 2) {
    const targetRange = encodeURIComponent(a1(args.tab, `A${matchedRowNumber}`));
    await googleApi(
      args.token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(args.spreadsheetId)}/values/${targetRange}?valueInputOption=RAW`,
      'PUT',
      { values: [args.rowValues] },
    );
  } else {
    const appendRange = encodeURIComponent(a1(args.tab, 'A:N'));
    await googleApi(
      args.token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(args.spreadsheetId)}/values/${appendRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      'POST',
      { values: [args.rowValues] },
    );
  }
}

/**
 * Sync a single WhatsApp chat turn (lead summary + optional follow-up + verbatim chat log)
 * into the live Google Sheet. Never throws if Google is not connected.
 */
export async function syncGurujiChatTurnToGoogleSheet(
  db: SupabaseClient,
  args: {
    accountId: string;
    leadCode: string;
    leadPayload: Record<string, unknown>;
    followupId?: string;
    customerMessage: string;
    aiReply: string;
    receivedVia: TravelReceivedVia;
    language: TravelLanguage;
    requirement: StructuredTravelRequirement;
  },
): Promise<{ synced: boolean; spreadsheetUrl?: string; error?: string }> {
  try {
    const sheet = await ensureGurujiGoogleSheet(db, args.accountId);
    if (!sheet.connected || !sheet.token || !sheet.spreadsheetId) {
      return { synced: false, error: sheet.error ?? 'Google Sheets not connected' };
    }

    const { token, spreadsheetId, spreadsheetUrl } = sheet;

    // 1) Upsert lead into "Leads Summary"
    await upsertRowByFirstColumn({
      token,
      spreadsheetId,
      tab: GURUJI_SHEET_TABS.leads,
      keyValue: args.leadCode,
      rowValues: formatLeadRowValues(args.leadPayload),
    });

    // 2) Upsert follow-up into "Follow-ups" if saved
    if (args.followupId) {
      const { data: fuRow } = await db
        .from('travel_followups')
        .select('*')
        .eq('id', args.followupId)
        .maybeSingle();
      if (fuRow) {
        await upsertRowByFirstColumn({
          token,
          spreadsheetId,
          tab: GURUJI_SHEET_TABS.followups,
          keyValue: String(fuRow.id),
          rowValues: formatFollowupRowValues(fuRow as Record<string, unknown>),
        });
      }
    }

    // 3) Append verbatim message + reply to "Chat Log"
    const route = formatRouteWithAirports({
      origin: args.requirement.origin,
      originCode: args.requirement.origin_airport_code,
      destination: args.requirement.destination,
      destinationCode: args.requirement.destination_airport_code,
    });
    const chatRow = [
      new Date().toISOString(),
      args.leadCode,
      String(args.leadPayload.customer_name ?? 'WhatsApp Customer'),
      String(args.leadPayload.customer_phone ?? ''),
      args.receivedVia,
      LANGUAGE_LABELS[args.language] ?? args.language,
      args.customerMessage.slice(0, 1500),
      args.aiReply.slice(0, 1500),
      route,
    ];
    const logRange = encodeURIComponent(a1(GURUJI_SHEET_TABS.chatLog, 'A:I'));
    await googleApi(
      token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${logRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      'POST',
      { values: [chatRow] },
    );

    return { synced: true, spreadsheetUrl };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[guruji-travel] Live Google Sheet sync skipped:', msg);
    return { synced: false, error: msg };
  }
}

/**
 * Full backfill sync of all Guruji Travel leads & follow-ups into the live Google Sheet.
 */
export async function syncAllGurujiDataToGoogleSheet(
  db: SupabaseClient,
  accountId: string,
): Promise<{
  synced: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  leadsCount: number;
  followupsCount: number;
  error?: string;
}> {
  const sheet = await ensureGurujiGoogleSheet(db, accountId);
  if (!sheet.connected || !sheet.token || !sheet.spreadsheetId) {
    return {
      synced: false,
      leadsCount: 0,
      followupsCount: 0,
      error: sheet.error ?? 'Connect Google in Integrations first.',
    };
  }

  const [{ data: leads }, { data: followups }] = await Promise.all([
    db
      .from('travel_leads')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: true })
      .limit(1000),
    db
      .from('travel_followups')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: true })
      .limit(1000),
  ]);

  const leadRows = ((leads ?? []) as Array<Record<string, unknown>>).map(formatLeadRowValues);
  const followupRows = ((followups ?? []) as Array<Record<string, unknown>>).map(
    formatFollowupRowValues,
  );

  await ensureTabsAndHeaders(sheet.token, sheet.spreadsheetId);

  const dataUpdates: Array<{ range: string; values: string[][] }> = [
    {
      range: a1(GURUJI_SHEET_TABS.leads, 'A1'),
      values: [[...LEADS_XLSX_HEADERS], ...leadRows],
    },
    {
      range: a1(GURUJI_SHEET_TABS.followups, 'A1'),
      values: [[...FOLLOWUPS_XLSX_HEADERS], ...followupRows],
    },
  ];

  await googleApi(
    sheet.token,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheet.spreadsheetId)}/values:batchUpdate`,
    'POST',
    { valueInputOption: 'RAW', data: dataUpdates },
  );

  return {
    synced: true,
    spreadsheetId: sheet.spreadsheetId,
    spreadsheetUrl: sheet.spreadsheetUrl,
    leadsCount: leadRows.length,
    followupsCount: followupRows.length,
  };
}
