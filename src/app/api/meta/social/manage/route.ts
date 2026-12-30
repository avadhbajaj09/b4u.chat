import { NextResponse } from 'next/server';
import { getMetaPage, metaBody, metaContext, MetaRequestError, metaResponse, metaText } from '@/lib/meta-suite/context';
import { graph, graphObjectId, replyToMetaComment, sendMetaDirectMessage, type GraphList } from '@/lib/meta-suite/graph';

type Page = Awaited<ReturnType<typeof getMetaPage>>;
type Person = { id: string; name?: string; username?: string };
type Conversation = {
  id: string;
  updated_time?: string;
  participants: GraphList<Person>;
  messages?: GraphList<{ id: string; created_time: string; from?: Person; message?: string }>;
};
type Comment = {
  id: string;
  from?: Person;
  message?: string;
  created_time?: string;
  can_hide?: boolean;
  can_remove?: boolean;
  is_hidden?: boolean;
  object?: { id: string };
};

function listResponse<T>(items: GraphList<T>) {
  return NextResponse.json({
    items: items.data, next: items.paging?.next ? items.paging.cursors?.after ?? null : null,
  });
}

function inboxBusinessIds(page: Page, platform: string) {
  if (platform === 'instagram' && !page.ig_account_id) {
    throw new MetaRequestError('Connect a professional Instagram account to this Page', 409);
  }
  return [page.page_id, ...(platform === 'instagram' ? [page.ig_account_id] : [])];
}

async function findConversation(page: Page, platform: string, id: unknown) {
  const businessIds = inboxBusinessIds(page, platform);
  if (!graphObjectId(id)) throw new MetaRequestError('Select a conversation');
  const thread = await graph<Conversation>(id, page.token, {
    query: { fields: 'id,updated_time,participants,messages.limit(20){id,created_time,from,message}' },
  });
  const people = thread.participants?.data ?? [];
  if (!people.some((person) => businessIds.includes(person.id))) {
    throw new MetaRequestError('This conversation is outside the selected Page', 403);
  }
  const customer = people.find((person) => !businessIds.includes(person.id));
  if (!customer) throw new MetaRequestError('No reply recipient was found', 409);
  return { thread, customer, businessIds };
}

async function ensurePagePost(page: Page, post: unknown) {
  if (!graphObjectId(post)) throw new MetaRequestError('Select a Facebook post');
  const origin = await graph<{ from?: Person }>(post, page.token, { query: { fields: 'from{id}' } });
  if (origin.from?.id !== page.page_id) {
    throw new MetaRequestError('This post is outside the selected Page', 403);
  }
  return post;
}

export async function GET(request: Request) {
  try {
    const ctx = await metaContext();
    const params = new URL(request.url).searchParams;
    const page = await getMetaPage(ctx.accountId, params.get('connection_id') ?? '');
    const after = params.get('after');
    const cursor: Record<string, string> = after ? { after } : {};
    const platform = params.get('platform') === 'instagram' ? 'instagram' : 'messenger';
    switch (params.get('view')) {
      case 'inbox': {
        const businessIds = inboxBusinessIds(page, platform);
        const items = await graph<GraphList<Conversation>>(`${page.page_id}/conversations`, page.token, {
          query: { platform, fields: 'id,updated_time,participants', limit: 20, ...cursor },
        });
        return listResponse({
          ...items, data: items.data.map((thread) => ({
            id: thread.id, updated_time: thread.updated_time,
            customer: thread.participants?.data.find((person) => !businessIds.includes(person.id)),
          })),
        });
      }
      case 'thread': {
        const { thread, businessIds } = await findConversation(page, platform, params.get('id'));
        return NextResponse.json({
          items: (thread.messages?.data ?? []).reverse().map((message) => ({
            ...message, outgoing: businessIds.includes(message.from?.id ?? ''),
          })),
        });
      }
      case 'posts':
        return listResponse(await graph<GraphList<unknown>>(`${page.page_id}/posts`, page.token, {
          query: { fields: 'id,message,permalink_url,created_time', limit: 15, ...cursor },
        }));
      case 'comments': {
        const post = await ensurePagePost(page, params.get('id'));
        return listResponse(await graph<GraphList<Comment>>(`${post}/comments`, page.token, {
          query: {
            fields: 'id,from,message,created_time,can_hide,can_remove,is_hidden',
            filter: 'toplevel', limit: 30, ...cursor,
          },
        }));
      }
      case 'insights': {
        const requestedDays = Number(params.get('days'));
        const days = requestedDays === 7 || requestedDays === 90 ? requestedDays : 30;
        const until = Math.floor(Date.now() / 1000);
        const result = await graph<GraphList<unknown>>(`${page.page_id}/insights`, page.token, {
          query: {
            metric: 'page_media_view,page_total_media_view_unique,page_follows',
            period: 'day', since: until - days * 86400, until,
          },
        });
        return NextResponse.json({ items: result.data });
      }
      default:
        throw new MetaRequestError('Select a Social view');
    }
  } catch (error) {
    return metaResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await metaContext('agent');
    const body = await metaBody(request);
    const page = await getMetaPage(ctx.accountId, String(body.connection_id ?? ''));
    if (body.action === 'send_message') {
      const platform = body.platform === 'instagram' ? 'instagram' : 'messenger';
      const text = metaText(body.message, 'Message', 1000);
      const { customer } = await findConversation(page, platform, body.thread_id);
      const result = await sendMetaDirectMessage({
        pageId: page.page_id, pageAccessToken: page.token, recipientId: customer.id,
        text, instagram: platform === 'instagram',
      });
      return NextResponse.json({ id: result.message_id });
    }
    const post = await ensurePagePost(page, body.post_id);
    if (!graphObjectId(body.comment_id)) throw new MetaRequestError('Select a Page comment');
    const comment = await graph<Comment>(body.comment_id, page.token, {
      query: { fields: 'id,object{id},can_hide,can_remove,is_hidden' },
    });
    if (comment.object?.id !== post) throw new MetaRequestError('This comment is outside the selected post', 403);
    if (body.action === 'reply_comment') {
      await replyToMetaComment({
        channel: 'facebook_page', commentId: comment.id, pageAccessToken: page.token,
        message: metaText(body.message, 'Reply', 1000),
      });
    } else if ((body.action === 'hide' || body.action === 'unhide') && comment.can_hide) {
      const result = await graph<{ success: boolean }>(comment.id, page.token, {
        body: { is_hidden: body.action === 'hide' },
      });
      if (!result.success) throw new MetaRequestError('Meta did not update the comment', 502);
    } else if (body.action === 'delete' && comment.can_remove) {
      const result = await graph<{ success: boolean }>(comment.id, page.token, { method: 'DELETE' });
      if (!result.success) throw new MetaRequestError('Meta did not delete the comment', 502);
    } else {
      throw new MetaRequestError('Meta does not allow this comment action', 403);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return metaResponse(error);
  }
}
