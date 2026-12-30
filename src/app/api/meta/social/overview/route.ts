import { NextResponse } from 'next/server';
import { isMissingMetaSchema, metaContext, metaResponse } from '@/lib/meta-suite/context';

export async function GET() {
  try {
    const ctx = await metaContext();
    const [connections, rules, events] = await Promise.all([
      ctx.db.from('meta_social_connections')
        .select('id,page_id,page_name,ig_account_id,ig_username,ad_account_id,ad_account_name,granted_scopes,webhook_subscribed_at,status,last_error,connected_at')
        .eq('account_id', ctx.accountId).order('connected_at', { ascending: false }),
      ctx.db.from('meta_comment_rules').select('*')
        .eq('account_id', ctx.accountId).order('created_at', { ascending: false }),
      ctx.db.from('meta_social_events')
        .select('id,channel,event_type,sender_name,content_text,action_taken,status,error_message,created_at')
        .eq('account_id', ctx.accountId).order('created_at', { ascending: false }).limit(30),
    ]);
    if (connections.error || rules.error || events.error) throw connections.error ?? rules.error ?? events.error;
    return NextResponse.json({
      canManage: ctx.role === 'admin' || ctx.role === 'owner',
      canReply: ctx.role !== 'viewer',
      connections: connections.data ?? [], rules: rules.data ?? [], events: events.data ?? [],
    });
  } catch (error) {
    if (isMissingMetaSchema(error as { code?: string } | null)) {
      return NextResponse.json({ migrationRequired: true, connections: [], rules: [], events: [] });
    }
    return metaResponse(error);
  }
}
