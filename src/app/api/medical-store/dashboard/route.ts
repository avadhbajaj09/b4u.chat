import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { MEDICAL_STORE_TARGET } from '@/lib/medical-store/constants';
import {
  getMedicalStoreDashboardSnapshot,
  provisionMedicalStoreWorkspace,
  verifyAuthorizedMedicalStoreAccount,
} from '@/lib/medical-store/runtime';

async function requireAuthorizedMedicalCaller() {
  const ctx = await requireRole('admin');
  const db = supabaseAdmin();
  const { data: profile } = await db
    .from('profiles')
    .select('email')
    .eq('user_id', ctx.userId)
    .maybeSingle();

  const email = String(profile?.email ?? '').toLowerCase().trim();
  if (email !== MEDICAL_STORE_TARGET.accountEmail) {
    return null;
  }
  return { ctx, db, email };
}

export async function GET() {
  let ctxOrNull: Awaited<ReturnType<typeof requireAuthorizedMedicalCaller>>;
  try {
    ctxOrNull = await requireAuthorizedMedicalCaller();
  } catch (err) {
    return toErrorResponse(err);
  }

  if (!ctxOrNull) {
    return NextResponse.json(
      {
        error: `Forbidden: Medical Store Automation is isolated exclusively to ${MEDICAL_STORE_TARGET.accountEmail}.`,
      },
      { status: 403 },
    );
  }

  const { ctx, db, email } = ctxOrNull;
  const [verification, snapshot] = await Promise.all([
    verifyAuthorizedMedicalStoreAccount(db, {
      accountId: ctx.accountId,
      userEmail: email,
      verifyMetaLive: true,
    }),
    getMedicalStoreDashboardSnapshot(db, ctx.accountId),
  ]);

  return NextResponse.json({
    ok: true,
    verification,
    ...snapshot,
  });
}

export async function POST(request: Request) {
  let ctxOrNull: Awaited<ReturnType<typeof requireAuthorizedMedicalCaller>>;
  try {
    ctxOrNull = await requireAuthorizedMedicalCaller();
  } catch (err) {
    return toErrorResponse(err);
  }

  if (!ctxOrNull) {
    return NextResponse.json(
      {
        error: `Forbidden: Medical Store Automation is isolated exclusively to ${MEDICAL_STORE_TARGET.accountEmail}.`,
      },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    syncOrCreateTemplate?: boolean;
    desiredEnabled?: boolean;
  };

  try {
    const result = await provisionMedicalStoreWorkspace(ctxOrNull.db, {
      accountId: ctxOrNull.ctx.accountId,
      actorEmail: ctxOrNull.email,
      syncOrCreateTemplate: Boolean(body.syncOrCreateTemplate),
      desiredEnabled:
        typeof body.desiredEnabled === 'boolean' ? body.desiredEnabled : undefined,
      verifyMetaLive: true,
    });
    const snapshot = await getMedicalStoreDashboardSnapshot(
      ctxOrNull.db,
      ctxOrNull.ctx.accountId,
    );
    return NextResponse.json({
      ok: true,
      verification: result.verification,
      ...snapshot,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Provisioning failed.' },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  let ctxOrNull: Awaited<ReturnType<typeof requireAuthorizedMedicalCaller>>;
  try {
    ctxOrNull = await requireAuthorizedMedicalCaller();
  } catch (err) {
    return toErrorResponse(err);
  }

  if (!ctxOrNull) {
    return NextResponse.json(
      {
        error: `Forbidden: Medical Store Automation is isolated exclusively to ${MEDICAL_STORE_TARGET.accountEmail}.`,
      },
      { status: 403 },
    );
  }

  const { ctx, db, email } = ctxOrNull;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? '');

  if (action === 'toggle_enabled') {
    const desired = Boolean(body.enabled);
    if (!desired) {
      await db
        .from('medical_store_workspaces')
        .update({ enabled: false, updated_at: new Date().toISOString() })
        .eq('account_id', ctx.accountId);
      const snapshot = await getMedicalStoreDashboardSnapshot(db, ctx.accountId);
      return NextResponse.json({ ok: true, ...snapshot });
    }

    try {
      const result = await provisionMedicalStoreWorkspace(db, {
        accountId: ctx.accountId,
        actorEmail: email,
        syncOrCreateTemplate: true,
        desiredEnabled: true,
        verifyMetaLive: true,
      });
      const snapshot = await getMedicalStoreDashboardSnapshot(db, ctx.accountId);
      return NextResponse.json({
        ok: true,
        verification: result.verification,
        ...snapshot,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Activation check failed.' },
        { status: 400 },
      );
    }
  }

  if (action === 'resume_conversation') {
    const conversationId = String(body.conversationId ?? '').trim();
    if (!conversationId) {
      return NextResponse.json({ error: 'conversationId is required.' }, { status: 400 });
    }
    await Promise.all([
      db
        .from('medical_store_leads')
        .update({
          automation_paused: false,
          conversation_status: 'Active',
          flow_stage: 'menu',
          updated_at: new Date().toISOString(),
        })
        .eq('account_id', ctx.accountId)
        .eq('conversation_id', conversationId),
      db
        .from('conversations')
        .update({
          ai_autoreply_disabled: false,
          ai_handoff_summary: null,
          assigned_agent_id: null,
        })
        .eq('account_id', ctx.accountId)
        .eq('id', conversationId),
    ]);
    const snapshot = await getMedicalStoreDashboardSnapshot(db, ctx.accountId);
    return NextResponse.json({ ok: true, ...snapshot });
  }

  if (action === 'verify_document') {
    const documentId = String(body.documentId ?? '').trim();
    const reviewStatus = body.reviewStatus === 'rejected' ? 'rejected' : 'verified';
    if (!documentId) {
      return NextResponse.json({ error: 'documentId is required.' }, { status: 400 });
    }
    const { data: docRow } = await db
      .from('medical_store_documents')
      .update({
        review_status: reviewStatus,
        reviewed_by: ctx.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('account_id', ctx.accountId)
      .eq('id', documentId)
      .select('lead_id')
      .maybeSingle();

    if (reviewStatus === 'verified' && docRow?.lead_id) {
      await db
        .from('medical_store_leads')
        .update({
          document_status: 'Documents Verified',
          lead_status: 'Documents Received',
          updated_at: new Date().toISOString(),
        })
        .eq('account_id', ctx.accountId)
        .eq('id', docRow.lead_id);
    }
    const snapshot = await getMedicalStoreDashboardSnapshot(db, ctx.accountId);
    return NextResponse.json({ ok: true, ...snapshot });
  }

  if (action === 'update_pricing') {
    await db
      .from('medical_store_workspaces')
      .update({
        price_config_json: body.priceConfig ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('account_id', ctx.accountId);
    const snapshot = await getMedicalStoreDashboardSnapshot(db, ctx.accountId);
    return NextResponse.json({ ok: true, ...snapshot });
  }

  if (action === 'upsert_kb') {
    const title = String(body.title ?? '').trim();
    const contentHi = String(body.contentHi ?? '').trim();
    const sourceUrl = String(body.sourceUrl ?? '').trim() || null;
    if (!title || !contentHi) {
      return NextResponse.json({ error: 'title and contentHi are required.' }, { status: 400 });
    }
    const entryKey =
      String(body.entryKey ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_') || `kb_${Date.now()}`;
    await db.from('medical_store_kb_entries').upsert(
      {
        account_id: ctx.accountId,
        entry_key: entryKey,
        title,
        content_hi: contentHi,
        source_url: sourceUrl,
        verified: Boolean(body.verified),
        verified_by: Boolean(body.verified) ? email : null,
        verified_at: Boolean(body.verified) ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'account_id,entry_key' },
    );
    const snapshot = await getMedicalStoreDashboardSnapshot(db, ctx.accountId);
    return NextResponse.json({ ok: true, ...snapshot });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
