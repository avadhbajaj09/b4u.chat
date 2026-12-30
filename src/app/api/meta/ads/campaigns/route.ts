import { NextResponse } from 'next/server';
import { decrypt } from '@/lib/whatsapp/encryption';
import { ADS_DATE_PRESETS, loadAdsDashboard } from '@/lib/meta-suite/ads';
import { graph, graphId, type GraphList } from '@/lib/meta-suite/graph';
import { isMissingMetaSchema, metaBody, metaContext, MetaRequestError, metaResponse, metaText } from '@/lib/meta-suite/context';
import { requestUuid, runMetaCreate } from '@/lib/meta-suite/writes';

type Context = Awaited<ReturnType<typeof metaContext>>;

async function adAccounts(ctx: Context) {
  const { data, error } = await ctx.db.from('meta_social_connections')
    .select('ad_account_id,ad_account_name,ad_account_currency,user_access_token')
    .eq('account_id', ctx.accountId).eq('status', 'connected')
    .not('ad_account_id', 'is', null).order('updated_at', { ascending: false });
  if (error) throw error;
  return [...new Map((data ?? []).reverse().map((row) => [row.ad_account_id, row])).values()];
}

function selectedAccount(accounts: Awaited<ReturnType<typeof adAccounts>>, id?: unknown) {
  const row = id ? accounts.find((item) => item.ad_account_id === id) : accounts[0];
  if (!row?.user_access_token || !/^act_[0-9]{1,32}$/.test(row.ad_account_id)) {
    throw new MetaRequestError('Select an ad account connected to this workspace', 404);
  }
  return {
    id: String(row.ad_account_id),
    name: String(row.ad_account_name ?? row.ad_account_id),
    currency: row.ad_account_currency as string | null,
    token: decrypt(row.user_access_token),
  };
}

async function verifyAdNode(id: unknown, account: ReturnType<typeof selectedAccount>, type: 'campaigns' | 'adsets' | 'ads' | 'adcreatives') {
  if (!graphId(id)) throw new MetaRequestError('Select a valid Meta object');
  const marker = {
    campaigns: 'objective',
    adsets: 'campaign_id,daily_budget,lifetime_budget',
    ads: 'adset_id',
    adcreatives: 'object_story_spec',
  }[type];
  const node = await graph<Record<string, unknown>>(id, account.token, { query: { fields: `id,account_id,${marker}` } });
  if (node.account_id !== account.id.slice(4)) {
    throw new MetaRequestError('This object does not belong to the selected ad account', 403);
  }
  return node;
}

export async function GET(request: Request) {
  try {
    const ctx = await metaContext();
    const params = new URL(request.url).searchParams;
    const accounts = await adAccounts(ctx);
    if (!accounts.length) return NextResponse.json({ connected: false, accounts: [] });
    const account = selectedAccount(accounts, params.get('account_id'));
    const accountList = accounts.map((item) => ({
      id: item.ad_account_id, name: item.ad_account_name || item.ad_account_id,
    }));
    const view = params.get('view');
    if (view === 'creatives' || view === 'adset_options') {
      const edge = view === 'creatives' ? 'adcreatives' : 'adsets';
      const after = params.get('after') ?? '';
      const result = await graph<GraphList<{ id: string; name: string }>>(`${account.id}/${edge}`, account.token, {
        query: { fields: 'id,name', limit: 50, ...(after ? { after } : {}) },
      });
      return NextResponse.json({
        options: result.data,
        next: result.paging?.next ? result.paging.cursors?.after ?? null : null,
      });
    }
    const range = ADS_DATE_PRESETS.find((range) => range === params.get('range')) ?? 'last_30d';
    const result = await loadAdsDashboard(
      account, range, view === 'adsets' || view === 'ads' ? view : 'campaigns', params.get('after') ?? '',
    );
    return NextResponse.json({
      connected: true, canManage: ctx.role === 'owner' || ctx.role === 'admin',
      account: { id: account.id, name: account.name, currency: account.currency },
      accounts: accountList, ...result,
    });
  } catch (error) {
    if (isMissingMetaSchema(error as { code?: string } | null)) {
      return NextResponse.json({ migrationRequired: true, connected: false, accounts: [] });
    }
    return metaResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const body = await metaBody(request);
    if (!body.account_id) throw new MetaRequestError('Select an ad account');
    const account = selectedAccount(await adAccounts(ctx), body.account_id);
    const name = metaText(body.name, 'Ad name', 255);
    const requestId = requestUuid(body.request_id);
    await Promise.all([
      verifyAdNode(body.adset_id, account, 'adsets'),
      verifyAdNode(body.creative_id, account, 'adcreatives'),
    ]);
    const id = await runMetaCreate(ctx.db, {
      account_id: ctx.accountId, request_id: requestId, action: 'create_ad',
      target_id: `${account.id}:${body.adset_id}:${body.creative_id}`,
    }, () => graph<{ id: string }>(`${account.id}/ads`, account.token, {
      body: { name, adset_id: body.adset_id, creative: { creative_id: body.creative_id }, status: 'PAUSED' },
    }));
    return NextResponse.json({ id, status: 'PAUSED' }, { status: 201 });
  } catch (error) {
    return metaResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const body = await metaBody(request);
    if (!body.account_id) throw new MetaRequestError('Select an ad account');
    const account = selectedAccount(await adAccounts(ctx), body.account_id);
    const type = body.type === 'ads' || body.type === 'adsets' ? body.type : 'campaigns';
    const id = body.id ?? body.campaign_id;
    const params: Record<string, unknown> = {};
    if (body.status !== undefined) {
      if (body.status !== 'ACTIVE' && body.status !== 'PAUSED') throw new MetaRequestError('Select Active or Paused');
      params.status = body.status;
    }
    const budget = body.daily_budget_minor ?? body.lifetime_budget_minor;
    if (budget !== undefined) {
      if (type === 'ads' || typeof budget !== 'number' || !Number.isSafeInteger(budget) || budget <= 0 ||
          (body.daily_budget_minor !== undefined && body.lifetime_budget_minor !== undefined)) {
        throw new MetaRequestError('Enter a positive daily or lifetime budget in minor currency units');
      }
      params[body.lifetime_budget_minor === undefined ? 'daily_budget' : 'lifetime_budget'] = budget;
    }
    if (!Object.keys(params).length) throw new MetaRequestError('Choose a change to save');
    await verifyAdNode(id, account, type);
    const result = await graph<{ success: boolean }>(String(id), account.token, { body: params });
    if (!result.success) throw new MetaRequestError('Meta did not confirm the change', 502);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return metaResponse(error);
  }
}
