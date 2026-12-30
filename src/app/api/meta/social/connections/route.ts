import { NextResponse } from 'next/server';
import { encrypt } from '@/lib/whatsapp/encryption';
import { getMetaGrant, graph, graphId, PAGE_FIELDS, subscribeMetaAsset, type GraphList } from '@/lib/meta-suite/graph';
import { getMetaPage, metaBody, metaContext, MetaRequestError, metaResponse } from '@/lib/meta-suite/context';
import { getMetaApp, OAUTH_GRANT, readMetaGrant } from '@/lib/meta-suite/oauth';

async function subscribePage(
  page: { page_id: string; token: string; granted_scopes: string[] },
) {
  const requiredScopes = { messages: 'pages_messaging', feed: 'pages_read_engagement', leadgen: 'leads_retrieval' };
  const fields = PAGE_FIELDS.filter((field) => page.granted_scopes.includes(requiredScopes[field]));
  if (!page.granted_scopes.includes('pages_manage_metadata') || !fields.length) {
    throw new MetaRequestError('Grant the Page and messaging or lead permissions before subscribing', 409);
  }
  const subscriptions = await graph<GraphList<{ id: string; subscribed_fields?: string[] }>>(
    `${page.page_id}/subscribed_apps`, page.token,
    { query: { fields: 'id,subscribed_fields' } },
  );
  const existing = subscriptions.data.find((item) => item.id === getMetaApp().id)?.subscribed_fields ?? [];
  await subscribeMetaAsset(page.page_id, page.token, [...new Set([...existing, ...fields])]);
}

export async function GET() {
  try {
    const ctx = await metaContext('admin');
    const grant = await readMetaGrant(ctx.accountId, ctx.userId);
    if (!grant) return NextResponse.json({ pending: false });
    const { pages, accounts, scopes } = await getMetaGrant(grant.token, grant.includeAds);
    return NextResponse.json({
      pending: true,
      pages: pages.map((page) => ({
        id: page.id, name: page.name, instagram: page.instagram_business_account ?? null,
      })),
      accounts,
      scopes,
    });
  } catch (error) {
    return metaResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const payload = await metaBody(request);
    if (!graphId(payload.page_id)) throw new MetaRequestError('Select a Facebook Page');
    const grant = await readMetaGrant(ctx.accountId, ctx.userId);
    if (!grant) throw new MetaRequestError('Start the Meta connection first', 409);
    const { pages, accounts, scopes } = await getMetaGrant(grant.token, grant.includeAds);
    const page = pages.find((item) => item.id === payload.page_id);
    const adAccount = accounts.find((item) => item.id === payload.ad_account_id);
    if (!page || (payload.ad_account_id && !adAccount)) {
      throw new MetaRequestError('Meta has not granted access to the selected assets', 403);
    }
    const { data, error } = await ctx.db.from('meta_social_connections').upsert({
      account_id: ctx.accountId,
      user_id: ctx.userId,
      page_id: page.id,
      page_name: page.name,
      ig_account_id: page.instagram_business_account?.id ?? null,
      ig_username: page.instagram_business_account?.username ?? null,
      page_access_token: encrypt(page.access_token),
      user_access_token: encrypt(grant.token),
      ad_account_id: adAccount?.id ?? null,
      ad_account_name: adAccount?.name ?? null,
      ad_account_currency: adAccount?.currency ?? null,
      granted_scopes: scopes,
      webhook_subscribed_at: null,
      status: 'connected',
      last_error: null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'account_id,page_id' }).select('id').single();
    if (error?.code === '23505') throw new MetaRequestError('This Page or Instagram account is already connected to another workspace', 409);
    if (error) throw error;
    const response = NextResponse.json({ connectionId: data.id }, { status: 201 });
    response.cookies.delete(OAUTH_GRANT);
    return response;
  } catch (error) {
    return metaResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const payload = await metaBody(request);
    const page = await getMetaPage(ctx.accountId, String(payload.connection_id ?? ''));
    try {
      await subscribePage(page);
    } catch (error) {
      await ctx.db.from('meta_social_connections').update({
        last_error: error instanceof Error ? error.message : 'Could not subscribe Page to webhooks',
      }).eq('account_id', ctx.accountId).eq('id', page.id);
      throw error;
    }
    const { error } = await ctx.db.from('meta_social_connections').update({
      webhook_subscribed_at: new Date().toISOString(), last_error: null,
    }).eq('account_id', ctx.accountId).eq('id', page.id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return metaResponse(error);
  }
}
