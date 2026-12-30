import { META_SUITE_GRAPH_VERSION } from './version';

const base = `https://graph.facebook.com/${META_SUITE_GRAPH_VERSION}/`;

export class MetaGraphError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}

type Params = Record<string, string | number | boolean>;
export type GraphList<T> = {
  data: T[];
  paging?: { next?: string; cursors?: { after?: string } };
};

export function graphId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9]{1,32}$/.test(value);
}

export function graphObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,180}$/.test(value);
}

export async function graph<T>(
  path: string,
  token?: string,
  options: { query?: Params; body?: Record<string, unknown>; method?: 'POST' | 'DELETE' } = {},
): Promise<T> {
  // Callers supply only fixed edge names and validated Meta identifiers.
  const url = new URL(path, base);
  if (!url.href.startsWith(base)) throw new Error('Invalid Meta Graph path');
  for (const [key, value] of Object.entries(options.query ?? {})) {
    url.searchParams.set(key, String(value));
  }
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(url, {
    method: options.method ?? (options.body ? 'POST' : 'GET'),
    headers,
    body: options.body && JSON.stringify(options.body),
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
    redirect: 'error',
  });
  const result = (await response.json()) as T & {
    error?: { message?: string; code?: number };
  };
  if (!response.ok || result.error) {
    const message = result.error?.message
      ?.replace(/(?:EAA|IGAA)[a-zA-Z0-9_-]{20,}/g, '[redacted]')
      .slice(0, 500);
    throw new MetaGraphError(message || `Meta Graph request failed (${response.status})`, result.error?.code);
  }
  return result;
}

async function listGrantedAssets<T>(path: string, token: string, fields: string): Promise<T[]> {
  const assets: T[] = [];
  let after = '';
  do {
    const result = await graph<GraphList<T>>(path, token, {
      query: { fields, limit: 100, ...(after ? { after } : {}) },
    });
    assets.push(...result.data);
    const next = result.paging?.next ? result.paging.cursors?.after : undefined;
    after = next && next !== after ? next : '';
  } while (after && assets.length < 500);
  return assets;
}

export interface ManagedPage {
  id: string;
  name: string;
  access_token: string;
  instagram_business_account?: { id: string; username?: string };
}

export interface ManagedAdAccount {
  id: string;
  name: string;
  currency?: string;
}

export async function getMetaGrant(token: string, includeAds: boolean) {
  const [pages, accounts, permissions] = await Promise.all([
    listGrantedAssets<ManagedPage>('me/accounts', token, 'id,name,access_token,instagram_business_account{id,username}'),
    includeAds ? listGrantedAssets<ManagedAdAccount>('me/adaccounts', token, 'id,name,currency') : [],
    listGrantedAssets<{ permission: string; status: string }>('me/permissions', token, 'permission,status'),
  ]);
  return {
    pages: pages.filter((page) => graphId(page.id) && page.access_token),
    accounts: accounts.filter((account) => /^act_[0-9]{1,32}$/.test(account.id)),
    scopes: permissions.filter((item) => item.status === 'granted').map((item) => item.permission),
  };
}

export async function exchangeMetaUserCode(args: {
  appId: string;
  appSecret: string;
  redirectUri: string;
  code: string;
}) {
  const token = await graph<{ access_token: string }>('oauth/access_token', undefined, {
    query: {
      client_id: args.appId,
      client_secret: args.appSecret,
      redirect_uri: args.redirectUri,
      code: args.code,
    },
  });
  const extended = await graph<{ access_token: string }>('oauth/access_token', undefined, {
    query: {
      grant_type: 'fb_exchange_token',
      client_id: args.appId,
      client_secret: args.appSecret,
      fb_exchange_token: token.access_token,
    },
  });
  return extended.access_token;
}

export const PAGE_FIELDS = ['messages', 'feed', 'leadgen'] as const;
export const INSTAGRAM_FIELDS = ['messages', 'comments'] as const;

export async function subscribeMetaAsset(
  id: string,
  token: string,
  fields: readonly string[],
) {
  const result = await graph<{ success: boolean }>(`${id}/subscribed_apps`, token, {
    body: { subscribed_fields: fields.join(',') },
  });
  if (!result.success) throw new MetaGraphError('Meta did not confirm the webhook subscription');
}

export async function sendMetaDirectMessage(args: {
  pageId: string;
  pageAccessToken: string;
  recipientId: string;
  text: string;
  privateReplyCommentId?: string | null;
  instagram?: boolean;
}) {
  return graph<{ message_id: string }>(`${args.pageId}/messages`, args.pageAccessToken, {
    body: {
      recipient: args.privateReplyCommentId
        ? { comment_id: args.privateReplyCommentId }
        : { id: args.recipientId },
      message: { text: args.text },
      ...(!args.instagram && !args.privateReplyCommentId ? { messaging_type: 'RESPONSE' } : {}),
    },
  });
}

export function replyToMetaComment(args: {
  channel: 'instagram' | 'facebook_page';
  commentId: string;
  pageAccessToken: string;
  message: string;
}) {
  const edge = args.channel === 'instagram' ? 'replies' : 'comments';
  return graph<{ id: string }>(`${args.commentId}/${edge}`, args.pageAccessToken, {
    body: { message: args.message },
  });
}

export function fetchLeadgenSubmission(args: {
  leadgenId: string;
  pageAccessToken: string;
}) {
  return graph<{
    id: string;
    form_id?: string;
    field_data?: Array<{ name: string; values: string[] }>;
    custom_disclaimer_responses?: Array<{ checkbox_key: string; is_checked: boolean | string | number }>;
  }>(args.leadgenId, args.pageAccessToken, {
    query: { fields: 'id,form_id,field_data,custom_disclaimer_responses' },
  });
}
