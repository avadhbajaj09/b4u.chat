import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import type { AccountRole } from '@/lib/auth/roles';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { decrypt } from '@/lib/whatsapp/encryption';
import { MetaGraphError } from './graph';

export class MetaRequestError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export async function metaContext(min: AccountRole = 'viewer') {
  const ctx = await requireRole(min);
  return { ...ctx, db: supabaseAdmin() };
}

export function metaResponse(error: unknown) {
  if (error instanceof MetaRequestError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof MetaGraphError) {
    return NextResponse.json({ error: error.message, metaCode: error.code }, { status: 502 });
  }
  return toErrorResponse(error);
}

export async function metaBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new MetaRequestError('A JSON object is required');
  }
  return body as Record<string, unknown>;
}

export function metaText(value: unknown, name: string, max: number, required = true) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw new MetaRequestError(`${name} must be ${required ? '1–' : 'at most '}${max} characters`);
  }
  return value.trim();
}

export async function getMetaPage(accountId: string, connectionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(connectionId)) throw new MetaRequestError('Select a connected Page');
  const { data, error } = await supabaseAdmin()
    .from('meta_social_connections')
    .select('id,page_id,ig_account_id,page_access_token,user_access_token,granted_scopes')
    .eq('account_id', accountId)
    .eq('id', connectionId)
    .eq('status', 'connected')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new MetaRequestError('Page connection not found', 404);
  return { ...data, token: decrypt(data.page_access_token) };
}

export function isMissingMetaSchema(error: { code?: string } | null) {
  return error?.code === '42P01' || error?.code === 'PGRST205';
}
