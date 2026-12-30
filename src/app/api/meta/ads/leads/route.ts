import { after, NextResponse } from 'next/server';
import { getMetaPage, isMissingMetaSchema, metaBody, metaContext, MetaRequestError, metaResponse, metaText } from '@/lib/meta-suite/context';
import { graph, graphId, type GraphList } from '@/lib/meta-suite/graph';
import { getLeadFollowUpOptions, processLeadJob } from '@/lib/meta-suite/leads';
import { requestUuid } from '@/lib/meta-suite/writes';

type LeadForm = { id: string; name: string; status: string };

export async function GET(request: Request) {
  try {
    const ctx = await metaContext();
    const params = new URL(request.url).searchParams;
    const canManage = ctx.role === 'owner' || ctx.role === 'admin';
    if (params.get('view') === 'forms') {
      if (!canManage) throw new MetaRequestError('An admin must configure form routing', 403);
      const page = await getMetaPage(ctx.accountId, params.get('connection_id') ?? '');
      const after = params.get('after') ?? '';
      const result = await graph<GraphList<LeadForm>>(`${page.page_id}/leadgen_forms`, page.token, {
        query: { fields: 'id,name,status', limit: 50, ...(after ? { after } : {}) },
      });
      return NextResponse.json({
        forms: result.data,
        next: result.paging?.next ? result.paging.cursors?.after ?? null : null,
      });
    }
    const [mappings, leads, connections] = await Promise.all([
      ctx.db.from('meta_lead_mappings').select('*').eq('account_id', ctx.accountId)
        .order('created_at', { ascending: false }),
      ctx.db.from('meta_lead_events')
        .select('id,leadgen_id,form_id,full_name,phone,email,contact_id,whatsapp_sent,whatsapp_status,whatsapp_error,status,error_message,created_at')
        .eq('account_id', ctx.accountId).order('created_at', { ascending: false }).limit(50),
      ctx.db.from('meta_social_connections').select('id,page_name,page_id')
        .eq('account_id', ctx.accountId).eq('status', 'connected').order('page_name'),
    ]);
    if (mappings.error || leads.error || connections.error) throw mappings.error ?? leads.error ?? connections.error;
    const options = canManage ? await getLeadFollowUpOptions(ctx.db, ctx.accountId) : null;
    return NextResponse.json({
      canManage, options, connections: connections.data ?? [],
      mappings: mappings.data ?? [], leads: leads.data ?? [],
    });
  } catch (error) {
    if (isMissingMetaSchema(error as { code?: string } | null)) {
      return NextResponse.json({ migrationRequired: true, mappings: [], leads: [] });
    }
    return metaResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await metaContext('admin');
    const body = await metaBody(request);
    if (!graphId(body.form_id)) throw new MetaRequestError('Select a Meta Instant Form');
    const page = await getMetaPage(ctx.accountId, String(body.connection_id ?? ''));
    const form = await graph<LeadForm>(`${page.page_id}/${body.form_id}`, page.token, {
      query: { fields: 'id,name,status' },
    });
    if (form.id !== body.form_id || form.status !== 'ACTIVE') throw new MetaRequestError('Select an active form for this Page');
    const options = await getLeadFollowUpOptions(ctx.db, ctx.accountId);
    const template = options.templates.find((item) => item.id === body.template_id);
    const tag = options.tags.find((item) => item.id === body.tag_id);
    if ((body.tag_id && !tag) || (body.template_id && !template)) {
      throw new MetaRequestError('Choose a tag and approved template from this workspace');
    }
    const consentKey = template ? metaText(body.whatsapp_consent_key, 'WhatsApp opt-in checkbox key', 120) : null;
    if (template && (!options.sender || options.sender !== body.whatsapp_sender_id)) {
      throw new MetaRequestError('Confirm the connected WhatsApp sender');
    }

    const { data, error } = await ctx.db.from('meta_lead_mappings').upsert({
      account_id: ctx.accountId, user_id: ctx.userId, form_id: form.id, form_name: form.name,
      tag_id: tag?.id ?? null, tag_name: tag?.name ?? null,
      whatsapp_sender_id: template ? options.sender : null,
      whatsapp_template_name: template?.name ?? null, whatsapp_template_language: template?.language ?? 'en_US',
      whatsapp_consent_key: consentKey, is_active: true, updated_at: new Date().toISOString(),
    }, { onConflict: 'account_id,form_id' }).select('id').single();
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
    if (body.action === 'retry_lead') {
      const { data, error } = await ctx.db.from('meta_lead_events')
        .update({ status: 'pending', error_message: null }).eq('account_id', ctx.accountId)
        .eq('id', id).eq('status', 'failed').select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new MetaRequestError('This lead is not available to retry', 409);
      after(() => processLeadJob(ctx.db, id, ctx.accountId).catch(() => console.error('[meta-leads] manual retry failed', id)));
      return NextResponse.json({ status: 'pending' });
    }
    if (typeof body.is_active !== 'boolean') throw new MetaRequestError('Select a routing status');
    const { error } = await ctx.db.from('meta_lead_mappings')
      .update({ is_active: body.is_active }).eq('account_id', ctx.accountId).eq('id', id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return metaResponse(error);
  }
}
