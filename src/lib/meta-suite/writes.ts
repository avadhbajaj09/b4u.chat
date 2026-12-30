import type { SupabaseClient } from '@supabase/supabase-js';
import { MetaRequestError } from './context';
import { MetaGraphError } from './graph';

export function requestUuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)) {
    throw new MetaRequestError('A valid request ID is required');
  }
  return value;
}

export async function startMetaWrite(
  db: SupabaseClient,
  record: { account_id: string; request_id: string; action: string; target_id: string },
) {
  const result = await db.from('meta_write_requests').insert(record);
  if (!result.error) return null;
  if (result.error.code !== '23505') throw result.error;
  const { data, error } = await db.from('meta_write_requests').select('action,target_id,status,result_id')
    .eq('account_id', record.account_id).eq('request_id', record.request_id).single();
  if (error) throw error;
  if (data.action !== record.action || data.target_id !== record.target_id) {
    throw new MetaRequestError('The request ID was already used', 409);
  }
  if (data.status === 'failed') throw new MetaRequestError('Meta rejected this request. Check the inputs and start a new request.', 409);
  if (data.result_id && (data.status === 'complete' || data.status === 'ready')) return String(data.result_id);
  throw new MetaRequestError('This request is still processing or its result is unknown. Refresh Meta before trying again.', 409);
}

export async function finishMetaWrite(
  db: SupabaseClient, accountId: string, requestId: string,
  status: 'ready' | 'complete' | 'failed', resultId?: string,
) {
  const { error } = await db.from('meta_write_requests')
    .update({ status, ...(resultId ? { result_id: resultId } : {}) })
    .eq('account_id', accountId).eq('request_id', requestId);
  if (error) throw error;
}

export async function runMetaCreate(
  db: SupabaseClient,
  record: { account_id: string; request_id: string; action: string; target_id: string },
  create: () => Promise<{ id: string }>,
  finalStatus: 'ready' | 'complete' = 'complete',
) {
  const prior = await startMetaWrite(db, record);
  if (prior) return prior;
  try {
    const { id } = await create();
    if (!id) throw new Error('Meta returned no object identifier');
    await finishMetaWrite(db, record.account_id, record.request_id, finalStatus, id);
    return id;
  } catch (error) {
    if (error instanceof MetaGraphError && error.code) {
      await finishMetaWrite(db, record.account_id, record.request_id, 'failed');
    }
    throw error;
  }
}
