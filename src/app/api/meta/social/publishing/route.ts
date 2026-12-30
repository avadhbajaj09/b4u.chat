import { NextResponse } from 'next/server';
import { decrypt } from '@/lib/whatsapp/encryption';
import { getMetaPage, metaBody, metaContext, MetaRequestError, metaResponse, metaText } from '@/lib/meta-suite/context';
import { graph, graphId, MetaGraphError, type GraphList } from '@/lib/meta-suite/graph';
import { finishMetaWrite, requestUuid, runMetaCreate } from '@/lib/meta-suite/writes';

async function instagramAccount(accountId: string, connectionId: string) {
  const page = await getMetaPage(accountId, connectionId);
  if (!graphId(page.ig_account_id)) throw new MetaRequestError('Connect a professional Instagram account first', 409);
  return {
    id: page.ig_account_id,
    key: `${page.id}:${page.ig_account_id}`,
    token: page.user_access_token ? decrypt(page.user_access_token) : page.token,
  };
}

export async function GET(request: Request) {
  try {
    const ctx = await metaContext();
    const params = new URL(request.url).searchParams;
    const instagram = await instagramAccount(ctx.accountId, params.get('connection_id') ?? '');
    const [drafts, media, stories] = await Promise.all([
      ctx.db.from('meta_write_requests').select('request_id,status,result_id,created_at')
        .eq('account_id', ctx.accountId).eq('target_id', instagram.key)
        .eq('action', 'prepare_instagram_media').in('status', ['ready', 'started', 'complete'])
        .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
        .order('created_at', { ascending: false }).limit(20),
      graph<GraphList<unknown>>(`${instagram.id}/media`, instagram.token, {
        query: { fields: 'id,caption,media_type,media_product_type,permalink,timestamp', limit: 12 },
      }),
      graph<GraphList<unknown>>(`${instagram.id}/stories`, instagram.token, {
        query: { fields: 'id,media_type,media_url,timestamp', limit: 12 },
      }).then((result) => ({ data: result.data, error: null })).catch((error: unknown) => ({
        data: [], error: error instanceof MetaGraphError ? error.message : 'Could not load active Stories',
      })),
    ]);
    if (drafts.error) throw drafts.error;
    return NextResponse.json({ drafts: drafts.data, media: media.data, stories: stories.data, storyError: stories.error });
  } catch (error) {
    return metaResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await metaContext('agent');
    const body = await metaBody(request);
    const instagram = await instagramAccount(ctx.accountId, String(body.connection_id ?? ''));
    const requestId = requestUuid(body.request_id);
    if (body.action === 'prepare') {
      const format = body.format;
      if (format !== 'photo' && format !== 'reel' && format !== 'story_photo' && format !== 'story_video') {
        throw new MetaRequestError('Choose photo, Reel, or Story');
      }
      const urlText = metaText(body.media_url, 'Media URL', 2048);
      let url: URL;
      try { url = new URL(urlText); } catch { throw new MetaRequestError('Enter a public HTTPS media URL'); }
      if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')) {
        throw new MetaRequestError('Enter a public HTTPS media URL');
      }
      const caption = metaText(body.caption, 'Caption', 2200, false);
      const story = format === 'story_photo' || format === 'story_video';
      const video = format === 'reel' || format === 'story_video';
      const id = await runMetaCreate(ctx.db, {
        account_id: ctx.accountId, request_id: requestId, target_id: instagram.key, action: 'prepare_instagram_media',
      }, () => graph<{ id: string }>(`${instagram.id}/media`, instagram.token, {
        body: {
          [video ? 'video_url' : 'image_url']: url.href,
          ...(story ? { media_type: 'STORIES' } : {}),
          ...(format === 'reel' ? { media_type: 'REELS' } : {}),
          ...(!story && caption ? { caption } : {}),
        },
      }), 'ready');
      return NextResponse.json({ id, status: 'ready' }, { status: 201 });
    }

    if (body.action !== 'publish') throw new MetaRequestError('Choose a publishing action');
    const { data: draft, error } = await ctx.db.from('meta_write_requests')
      .select('status,result_id')
      .eq('account_id', ctx.accountId).eq('request_id', requestId)
      .eq('action', 'prepare_instagram_media').eq('target_id', instagram.key).maybeSingle();
    if (error) throw error;
    if (!draft || !graphId(draft.result_id)) throw new MetaRequestError('Draft not found', 404);
    if (draft.status === 'complete') return NextResponse.json({ id: draft.result_id, status: 'published' });
    const container = await graph<{ status_code: string }>(draft.result_id, instagram.token, {
      query: { fields: 'status_code' },
    });
    if (container.status_code === 'PUBLISHED') {
      await finishMetaWrite(ctx.db, ctx.accountId, requestId, 'complete');
      return NextResponse.json({ status: 'published' });
    }
    if (container.status_code !== 'FINISHED') {
      throw new MetaRequestError(
        container.status_code === 'IN_PROGRESS' ? 'Instagram is still processing this media. Try Publish again shortly.'
          : `Instagram media status is ${container.status_code}. Prepare the media again if it expired or failed.`,
        409,
      );
    }
    const claim = await ctx.db.from('meta_write_requests').update({ status: 'started' })
      .eq('account_id', ctx.accountId).eq('request_id', requestId).eq('status', 'ready')
      .select('request_id').maybeSingle();
    if (claim.error) throw claim.error;
    if (!claim.data) throw new MetaRequestError('This publication is already processing. Check its status before retrying.', 409);
    try {
      const { id } = await graph<{ id: string }>(`${instagram.id}/media_publish`, instagram.token, {
        body: { creation_id: draft.result_id },
      });
      await finishMetaWrite(ctx.db, ctx.accountId, requestId, 'complete', id);
      return NextResponse.json({ id, status: 'published' });
    } catch (cause) {
      if (cause instanceof MetaGraphError && cause.code) {
        await finishMetaWrite(ctx.db, ctx.accountId, requestId, 'ready');
      }
      throw cause;
    }
  } catch (error) {
    return metaResponse(error);
  }
}
