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

export const DEFAULT_GURUJI_SHEET_IDS = {
  leads: '1BNxJNQClFuqCAGu-Q8E1HprPvGLTcYkgcWf7xuxybM4',
  followups: '16LLY5l4PG3N0-i-uBfVEiOZZyCicYFRsnZGMD8IAGXQ',
  chatLog: '19gvVViEkvyauGtFNks5dq_k4sEJcqw3cMEYhIQRRuHE',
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

export interface GurujiSheetTarget {
  spreadsheetId: string;
  spreadsheetUrl: string;
  tabName: string;
}

export interface GurujiSheetsBundle {
  connected: boolean;
  token?: string;
  leads?: GurujiSheetTarget;
  followups?: GurujiSheetTarget;
  chatLog?: GurujiSheetTarget;
  /** Backwards-compatible primary spreadsheet ID & URL (Leads Summary) */
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  error?: string;
}

export function sheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
}

export function resolveConfiguredGurujiSheetIds(): {
  leadsId: string | null;
  followupsId: string | null;
  chatLogId: string | null;
} {
  const singleEnvId = process.env.GURUJI_GOOGLE_SHEET_ID?.trim() || null;
  const leadsEnv = process.env.GURUJI_LEADS_SHEET_ID?.trim() || null;
  const followupsEnv = process.env.GURUJI_FOLLOWUPS_SHEET_ID?.trim() || null;
  const chatLogEnv = process.env.GURUJI_CHATLOG_SHEET_ID?.trim() || null;

  // If user configured a single combined sheet via GURUJI_GOOGLE_SHEET_ID (and no per-sheet overrides)
  if (singleEnvId && !leadsEnv && !followupsEnv && !chatLogEnv) {
    return {
      leadsId: singleEnvId,
      followupsId: singleEnvId,
      chatLogId: singleEnvId,
    };
  }

  return {
    leadsId: leadsEnv || singleEnvId || DEFAULT_GURUJI_SHEET_IDS.leads,
    followupsId: followupsEnv || singleEnvId || DEFAULT_GURUJI_SHEET_IDS.followups,
    chatLogId: chatLogEnv || singleEnvId || DEFAULT_GURUJI_SHEET_IDS.chatLog,
  };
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

/**
 * Ensures the target tab and header row exist in a spreadsheet.
 * When `dedicatedSheet` is true (a spreadsheet dedicated solely to one table,
 * e.g. imported from a CSV), reuses the existing first tab if `preferredTab`
 * doesn't exist so data stays in the user's primary tab instead of creating a duplicate.
 */
async function ensureTabAndHeaders(args: {
  token: string;
  spreadsheetId: string;
  preferredTab: string;
  headers: readonly string[];
  dedicatedSheet: boolean;
}): Promise<string> {
  const meta = await googleApi<{
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    args.token,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(args.spreadsheetId)}?fields=sheets.properties.title`,
  );

  const existingTitles = (meta.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  let resolvedTab = args.preferredTab;

  if (!existingTitles.includes(args.preferredTab)) {
    if (args.dedicatedSheet && existingTitles.length > 0) {
      resolvedTab = existingTitles[0];
    } else {
      await googleApi(
        args.token,
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(args.spreadsheetId)}:batchUpdate`,
        'POST',
        {
          requests: [{ addSheet: { properties: { title: args.preferredTab } } }],
        },
      );
      resolvedTab = args.preferredTab;
    }
  }

  // Ensure row 1 contains exact headers
  const headerRange = encodeURIComponent(a1(resolvedTab, 'A1'));
  await googleApi(
    args.token,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(args.spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
    'PUT',
    { values: [[...args.headers]] },
  );

  return resolvedTab;
}

/**
 * Resolves and prepares the Guruji Travel Google Spreadsheet(s) for this account.
 * Supports 3 dedicated spreadsheets (Leads Summary, Follow-ups, Chat Log) or a
 * single combined 3-tab spreadsheet if `GURUJI_GOOGLE_SHEET_ID` is set.
 */
export async function ensureGurujiGoogleSheets(
  db: SupabaseClient,
  accountId: string,
): Promise<GurujiSheetsBundle> {
  let token = '';
  try {
    token = await accessToken(db, accountId);
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : 'Google is not connected',
    };
  }

  const { leadsId, followupsId, chatLogId } = resolveConfiguredGurujiSheetIds();

  // If all three IDs are configured (default: 3 dedicated spreadsheets)
  if (leadsId && followupsId && chatLogId) {
    const dedicatedLeads = leadsId !== followupsId && leadsId !== chatLogId;
    const dedicatedFollowups = followupsId !== leadsId && followupsId !== chatLogId;
    const dedicatedChatLog = chatLogId !== leadsId && chatLogId !== followupsId;

    const [leadsTab, followupsTab, chatLogTab] = await Promise.all([
      ensureTabAndHeaders({
        token,
        spreadsheetId: leadsId,
        preferredTab: GURUJI_SHEET_TABS.leads,
        headers: LEADS_XLSX_HEADERS,
        dedicatedSheet: dedicatedLeads,
      }),
      ensureTabAndHeaders({
        token,
        spreadsheetId: followupsId,
        preferredTab: GURUJI_SHEET_TABS.followups,
        headers: FOLLOWUPS_XLSX_HEADERS,
        dedicatedSheet: dedicatedFollowups,
      }),
      ensureTabAndHeaders({
        token,
        spreadsheetId: chatLogId,
        preferredTab: GURUJI_SHEET_TABS.chatLog,
        headers: GURUJI_CHAT_LOG_HEADERS,
        dedicatedSheet: dedicatedChatLog,
      }),
    ]);

    return {
      connected: true,
      token,
      leads: {
        spreadsheetId: leadsId,
        spreadsheetUrl: sheetUrl(leadsId),
        tabName: leadsTab,
      },
      followups: {
        spreadsheetId: followupsId,
        spreadsheetUrl: sheetUrl(followupsId),
        tabName: followupsTab,
      },
      chatLog: {
        spreadsheetId: chatLogId,
        spreadsheetUrl: sheetUrl(chatLogId),
        tabName: chatLogTab,
      },
      spreadsheetId: leadsId,
      spreadsheetUrl: sheetUrl(leadsId),
    };
  }

  // Fallback: auto-create a single 3-tab spreadsheet and persist in sheet_configs
  const { data: existing } = await db
    .from('sheet_configs')
    .select('google_sheet_id')
    .eq('account_id', accountId)
    .eq('sheet_type', 'custom')
    .eq('tab_name', GURUJI_SHEET_TABS.leads)
    .eq('active', true)
    .maybeSingle();

  let spreadsheetId = existing?.google_sheet_id ? String(existing.google_sheet_id) : '';

  if (!spreadsheetId) {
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
    spreadsheetId = created.spreadsheetId;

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
  }

  const [leadsTab, followupsTab, chatLogTab] = await Promise.all([
    ensureTabAndHeaders({
      token,
      spreadsheetId,
      preferredTab: GURUJI_SHEET_TABS.leads,
      headers: LEADS_XLSX_HEADERS,
      dedicatedSheet: false,
    }),
    ensureTabAndHeaders({
      token,
      spreadsheetId,
      preferredTab: GURUJI_SHEET_TABS.followups,
      headers: FOLLOWUPS_XLSX_HEADERS,
      dedicatedSheet: false,
    }),
    ensureTabAndHeaders({
      token,
      spreadsheetId,
      preferredTab: GURUJI_SHEET_TABS.chatLog,
      headers: GURUJI_CHAT_LOG_HEADERS,
      dedicatedSheet: false,
    }),
  ]);

  const url = sheetUrl(spreadsheetId);
  return {
    connected: true,
    token,
    leads: { spreadsheetId, spreadsheetUrl: url, tabName: leadsTab },
    followups: { spreadsheetId, spreadsheetUrl: url, tabName: followupsTab },
    chatLog: { spreadsheetId, spreadsheetUrl: url, tabName: chatLogTab },
    spreadsheetId,
    spreadsheetUrl: url,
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
 * into the live Google Sheet(s). Never throws if Google is not connected.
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
    const sheets = await ensureGurujiGoogleSheets(db, args.accountId);
    if (!sheets.connected || !sheets.token || !sheets.leads || !sheets.followups || !sheets.chatLog) {
      return { synced: false, error: sheets.error ?? 'Google Sheets not connected' };
    }

    const { token } = sheets;

    // 1) Upsert lead into Leads Summary spreadsheet
    await upsertRowByFirstColumn({
      token,
      spreadsheetId: sheets.leads.spreadsheetId,
      tab: sheets.leads.tabName,
      keyValue: args.leadCode,
      rowValues: formatLeadRowValues(args.leadPayload),
    });

    // 2) Upsert follow-up into Follow-ups spreadsheet if saved
    if (args.followupId) {
      const { data: fuRow } = await db
        .from('travel_followups')
        .select('*')
        .eq('id', args.followupId)
        .maybeSingle();
      if (fuRow) {
        await upsertRowByFirstColumn({
          token,
          spreadsheetId: sheets.followups.spreadsheetId,
          tab: sheets.followups.tabName,
          keyValue: String(fuRow.id),
          rowValues: formatFollowupRowValues(fuRow as Record<string, unknown>),
        });
      }
    }

    // 3) Append verbatim message + reply to Chat Log spreadsheet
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
    const logRange = encodeURIComponent(a1(sheets.chatLog.tabName, 'A:I'));
    await googleApi(
      token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheets.chatLog.spreadsheetId)}/values/${logRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      'POST',
      { values: [chatRow] },
    );

    return { synced: true, spreadsheetUrl: sheets.leads.spreadsheetUrl };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[guruji-travel] Live Google Sheet sync skipped:', msg);
    return { synced: false, error: msg };
  }
}

/**
 * Full backfill sync of all Guruji Travel leads & follow-ups into the live Google Sheet(s).
 */
export async function syncAllGurujiDataToGoogleSheet(
  db: SupabaseClient,
  accountId: string,
): Promise<{
  synced: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  sheets?: {
    leads: GurujiSheetTarget;
    followups: GurujiSheetTarget;
    chatLog: GurujiSheetTarget;
  };
  leadsCount: number;
  followupsCount: number;
  error?: string;
}> {
  const sheets = await ensureGurujiGoogleSheets(db, accountId);
  if (!sheets.connected || !sheets.token || !sheets.leads || !sheets.followups || !sheets.chatLog) {
    return {
      synced: false,
      leadsCount: 0,
      followupsCount: 0,
      error: sheets.error ?? 'Connect Google in Integrations first.',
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

  await Promise.all([
    googleApi(
      sheets.token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheets.leads.spreadsheetId)}/values/${encodeURIComponent(a1(sheets.leads.tabName, 'A1'))}?valueInputOption=RAW`,
      'PUT',
      { values: [[...LEADS_XLSX_HEADERS], ...leadRows] },
    ),
    googleApi(
      sheets.token,
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheets.followups.spreadsheetId)}/values/${encodeURIComponent(a1(sheets.followups.tabName, 'A1'))}?valueInputOption=RAW`,
      'PUT',
      { values: [[...FOLLOWUPS_XLSX_HEADERS], ...followupRows] },
    ),
  ]);

  return {
    synced: true,
    spreadsheetId: sheets.leads.spreadsheetId,
    spreadsheetUrl: sheets.leads.spreadsheetUrl,
    sheets: {
      leads: sheets.leads,
      followups: sheets.followups,
      chatLog: sheets.chatLog,
    },
    leadsCount: leadRows.length,
    followupsCount: followupRows.length,
  };
}
