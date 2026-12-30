import { NextResponse } from 'next/server';
import { getMetaPage, metaBody, metaContext, MetaRequestError, metaResponse, metaText } from '@/lib/meta-suite/context';
import { composeDmReplyText } from '@/lib/meta-suite/social';
import { requestUuid } from '@/lib/meta-suite/writes';

export async function POST(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const body = await metaBody(request);
    const page = await getMetaPage(ctx.accountId, String(body.connection_id ?? ''));
    const platform = body.platform;
    const trigger = body.trigger_type;
    if (platform !== 'instagram' && platform !== 'messenger' && platform !== 'facebook_page') {
      throw new MetaRequestError('Select a channel');
    }
    if ((platform === 'instagram' && !page.ig_account_id) ||
        !(platform === 'instagram' ? ['dm', 'comment', 'story_reply'].includes(String(trigger))
          : platform === 'messenger' ? trigger === 'dm' : trigger === 'comment')) {
      throw new MetaRequestError('Select a supported event for the connected channel');
    }
    const match = body.match_type;
    if (match !== 'any' && match !== 'exact' && match !== 'contains') throw new MetaRequestError('Select a match type');
    const keywordInput = metaText(body.keywords, 'Keywords', 1000, match !== 'any');
    const keywords = match === 'any' ? [] : [...new Set(keywordInput.split(',').map((word) => word.trim()).filter(Boolean))];
    if (match !== 'any' && !keywords.length) throw new MetaRequestError('Enter at least one keyword');
    const rule = {
      account_id: ctx.accountId, user_id: ctx.userId, connection_id: page.id,
      name: metaText(body.name, 'Rule name', 100), platform, trigger_type: trigger,
      keywords, match_type: match,
      public_reply_text: trigger === 'comment' ? metaText(body.public_reply_text, 'Public reply', 1000, false) || null : null,
      dm_reply_text: metaText(body.dm_reply_text, 'Direct reply', 1000),
      whatsapp_cta_url: metaText(body.whatsapp_cta_url, 'WhatsApp link', 400, false) || null,
      is_active: false,
    };
    if (rule.whatsapp_cta_url && !/^https:\/\/wa\.me\/\d{7,15}(?:\?[^\s]*)?$/.test(rule.whatsapp_cta_url)) {
      throw new MetaRequestError('Use a https://wa.me/ link with an international number');
    }
    if (composeDmReplyText(rule).length > 1000) throw new MetaRequestError('Keep the reply and WhatsApp link under 1,000 characters');
    const { data, error } = await ctx.db.from('meta_comment_rules').insert(rule).select('id').single();
    if (error) throw error;
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (error) {
    return metaResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const body = await metaBody(request);
    const id = requestUuid(body.id);
    if (typeof body.is_active !== 'boolean') throw new MetaRequestError('Choose whether to enable the rule');
    const row = await ctx.db.from('meta_comment_rules').select('connection_id')
      .eq('account_id', ctx.accountId).eq('id', id).maybeSingle();
    if (row.error) throw row.error;
    if (!row.data) throw new MetaRequestError('Rule not found', 404);
    if (body.is_active && !row.data.connection_id) throw new MetaRequestError('Create a Page-specific rule before enabling automation');
    const { error } = await ctx.db.from('meta_comment_rules')
      .update({ is_active: body.is_active, updated_at: new Date().toISOString() })
      .eq('account_id', ctx.accountId).eq('id', id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return metaResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const id = requestUuid(new URL(request.url).searchParams.get('id'));
    const { error } = await ctx.db.from('meta_comment_rules').delete().eq('account_id', ctx.accountId).eq('id', id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return metaResponse(error);
  }
}
