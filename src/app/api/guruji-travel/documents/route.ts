import { NextResponse } from 'next/server';
import { verifyShortLivedToken } from '@/lib/guruji-travel/security';
import { supabaseAdmin } from '@/lib/flows/admin-client';

/**
 * GET /api/guruji-travel/documents?token=...
 * Validates short-lived document upload link for sensitive passport/visa files.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token') || '';
  const payload = verifyShortLivedToken(token);

  if (!payload || payload.scope !== 'document_upload') {
    return NextResponse.json(
      { error: 'Document link expired or invalid. Ask Guruji Travel on WhatsApp for a fresh link.' },
      { status: 401 },
    );
  }

  return NextResponse.json({
    valid: true,
    scope: payload.scope,
    serviceRef: payload.ref ?? null,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  });
}

/**
 * POST /api/guruji-travel/documents
 * Records encrypted upload metadata & access timestamp without exposing raw files publicly.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { token?: string; documentKind?: string; storagePath?: string }
    | null;

  if (!body?.token || !body.documentKind || !body.storagePath) {
    return NextResponse.json(
      { error: 'token, documentKind, and storagePath are required' },
      { status: 400 },
    );
  }

  const payload = verifyShortLivedToken(body.token);
  if (!payload || payload.scope !== 'document_upload') {
    return NextResponse.json({ error: 'Invalid or expired upload token' }, { status: 401 });
  }

  const db = supabaseAdmin();
  const { data, error } = await db
    .from('travel_document_uploads')
    .insert({
      account_id: payload.accountId,
      contact_id: payload.contactId,
      document_kind: body.documentKind,
      storage_path: body.storagePath,
      expires_at: new Date(payload.exp * 1000).toISOString(),
      accessed_at: new Date().toISOString(),
    })
    .select('id, document_kind, created_at')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ uploaded: true, record: data }, { status: 201 });
}
