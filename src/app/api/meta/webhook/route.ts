import { timingSafeEqual } from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { verifyMetaWebhookSignature } from '@/lib/whatsapp/webhook-signature';
import { processLeadJob } from '@/lib/meta-suite/leads';
import { extractMetaWebhookEvents } from '@/lib/meta-suite/social';
import { enqueueSocialEvent, processSocialEvent } from '@/lib/meta-suite/social-events';

export const maxDuration = 60;

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const expected = Buffer.from((process.env.META_WEBHOOK_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN || '').trim());
  const token = Buffer.from(params.get('hub.verify_token') ?? '');
  const challenge = params.get('hub.challenge');
  if (params.get('hub.mode') === 'subscribe' && challenge && expected.length &&
      token.length === expected.length && timingSafeEqual(token, expected)) {
    return new NextResponse(challenge, { headers: { 'Content-Type': 'text/plain' } });
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!verifyMetaWebhookSignature(rawBody, request.headers.get('x-hub-signature-256'), process.env.META_SOCIAL_APP_SECRET)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { socialEvents, leadEvents } = extractMetaWebhookEvents(body);
  const db = supabaseAdmin();
  try {
    // Acknowledge lead deliveries only after they are durably queued.
    const jobs: Array<{ id: string; accountId: string }> = [];
    for (const lead of leadEvents) {
      const connection = await db.from('meta_social_connections').select('account_id')
        .eq('page_id', lead.pageId).eq('status', 'connected').maybeSingle();
      if (connection.error) throw connection.error;
      if (!connection.data) continue;
      const accountId = connection.data.account_id as string;
      const insertion = await db.from('meta_lead_events').upsert({
        account_id: accountId, leadgen_id: lead.leadgenId,
        form_id: lead.formId, page_id: lead.pageId, status: 'pending',
      }, { onConflict: 'account_id,leadgen_id', ignoreDuplicates: true });
      if (insertion.error) throw insertion.error;
      const queued = await db.from('meta_lead_events').select('id')
        .eq('account_id', accountId).eq('leadgen_id', lead.leadgenId)
        .eq('status', 'pending').maybeSingle();
      if (queued.error) throw queued.error;
      if (queued.data) jobs.push({ id: queued.data.id as string, accountId });
    }
    const socialJobs = await Promise.all(socialEvents.map((event) => enqueueSocialEvent(db, event)));
    if (jobs.length || socialJobs.some(Boolean)) {
      after(async () => {
        const results = await Promise.allSettled([
          ...jobs.map((job) => processLeadJob(db, job.id, job.accountId)),
          ...socialJobs.flatMap((job) => job ? [processSocialEvent(db, job)] : []),
        ]);
        if (results.some((result) => result.status === 'rejected')) {
          console.error('[meta-webhook] one or more events could not be processed');
        }
      });
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Could not queue Meta events' }, { status: 503 });
  }
}
