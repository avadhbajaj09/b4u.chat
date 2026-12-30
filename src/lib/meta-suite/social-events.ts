import type { SupabaseClient } from '@supabase/supabase-js';
import { decrypt } from '@/lib/whatsapp/encryption';
import { composeDmReplyText, matchSocialRule, type NormalizedMetaSocialEvent, type MetaSocialPlatform } from './social';
import { graphObjectId, replyToMetaComment, sendMetaDirectMessage } from './graph';

type SocialJob = { id: string; account_id: string };

export async function enqueueSocialEvent(db: SupabaseClient, event: NormalizedMetaSocialEvent): Promise<SocialJob | null> {
  const column = event.channel === 'instagram' ? 'ig_account_id' : 'page_id';
  const { data: conn, error } = await db.from('meta_social_connections')
    .select('id,account_id').eq(column, event.targetAccountId).eq('status', 'connected').maybeSingle();
  if (error) throw error;
  if (!conn) return null;
  const result = await db.from('meta_social_events').upsert({
    account_id: conn.account_id, connection_id: conn.id, event_key: event.eventKey,
    channel: event.channel, event_type: event.eventType, sender_id: event.senderId,
    sender_name: event.senderName, object_id: event.objectId, content_text: event.text, status: 'pending',
  }, { onConflict: 'account_id,event_key', ignoreDuplicates: true });
  if (result.error) throw result.error;
  const { data, error: selectError } = await db.from('meta_social_events')
    .select('id,account_id').eq('account_id', conn.account_id)
    .eq('event_key', event.eventKey).eq('status', 'pending').maybeSingle<SocialJob>();
  if (selectError) throw selectError;
  return data;
}

export async function processSocialEvent(db: SupabaseClient, job: SocialJob) {
  const { data: event, error: readError } = await db.from('meta_social_events')
    .select('id,connection_id,channel,event_type,sender_id,object_id,content_text')
    .eq('account_id', job.account_id).eq('id', job.id).eq('status', 'pending').maybeSingle();
  if (readError) throw readError;
  if (!event) return;
  const { data: conn, error } = await db.from('meta_social_connections')
    .select('id,account_id,page_id,page_access_token').eq('id', event.connection_id)
    .eq('account_id', job.account_id).eq('status', 'connected').maybeSingle();
  if (error) throw error;
  if (!conn) {
    const result = await db.from('meta_social_events').update({ status: 'ignored' })
      .eq('account_id', job.account_id).eq('id', job.id).eq('status', 'pending');
    if (result.error) throw result.error;
    return;
  }
  const { data: rules, error: ruleError } = await db.from('meta_comment_rules').select('*')
    .eq('account_id', conn.account_id).eq('platform', event.channel)
    .eq('trigger_type', event.event_type).eq('is_active', true)
    .or(`connection_id.eq.${conn.id},connection_id.is.null`).order('created_at', { ascending: false });
  if (ruleError) throw ruleError;
  const matched = matchSocialRule(rules ?? [], { platform: event.channel, triggerType: event.event_type, text: event.content_text });
  if (!matched) {
    const result = await db.from('meta_social_events').update({ status: 'ignored' })
      .eq('account_id', conn.account_id).eq('id', event.id).eq('status', 'pending');
    if (result.error) throw result.error;
    return;
  }
  const { data: claim, error: claimError } = await db.from('meta_social_events')
    .update({ status: 'sending', rule_id: matched.id }).eq('status', 'pending')
    .eq('account_id', conn.account_id).eq('id', event.id).select('id').maybeSingle();
  if (claimError) throw claimError;
  if (!claim) return;

  const actions: string[] = [];
  try {
    const token = decrypt(conn.page_access_token);
    const privateReply = event.event_type === 'comment' ? event.object_id : null;
    if (privateReply && !graphObjectId(privateReply)) throw new Error('Invalid Meta comment');
    // Only announce a private reply publicly once Meta confirms the DM.
    if (event.sender_id || privateReply) {
      await sendMetaDirectMessage({
        pageId: conn.page_id, pageAccessToken: token, recipientId: event.sender_id ?? '',
        text: composeDmReplyText(matched), privateReplyCommentId: privateReply,
        instagram: event.channel === 'instagram',
      });
      actions.push('dm_sent');
    }
    if (privateReply && matched.public_reply_text && event.channel !== 'messenger') {
      await replyToMetaComment({
        channel: event.channel as Exclude<MetaSocialPlatform, 'messenger'>, commentId: privateReply, pageAccessToken: token, message: matched.public_reply_text,
      });
      actions.push('comment_reply');
    }
    const { error: counted } = await db.rpc('record_meta_social_rule_hit', {
      event_id: claim.id, workspace_id: conn.account_id, matched_rule: matched.id, actions: actions.join('+'),
    });
    if (counted) throw counted;
  } catch (failure) {
    await db.from('meta_social_events').update({
      rule_id: matched.id, status: 'failed', action_taken: actions.join('+'),
      error_message: failure instanceof Error ? failure.message.slice(0, 500) : 'Automation did not complete',
    }).eq('account_id', conn.account_id).eq('id', claim.id);
  }
}

export async function drainSocialJobs(db: SupabaseClient) {
  const { data, error } = await db.from('meta_social_events').select('id,account_id')
    .eq('status', 'pending').order('created_at').limit(5);
  if (error?.code === 'PGRST205' || error?.code === '42P01') return;
  if (error) throw error;
  await Promise.all((data ?? []).map((job) => processSocialEvent(db, job)));
}
