import type { SupabaseClient } from '@supabase/supabase-js';

export interface DurableJobRecord {
  id: string;
  account_id: string;
  job_type: string;
  idempotency_key: string;
  payload: Record<string, unknown>;
  status: 'queued' | 'processing' | 'completed' | 'retrying' | 'dead_letter';
  attempts: number;
  max_attempts: number;
  next_run_at: string;
  last_error: string | null;
}

/**
 * Exponential backoff delay (1m, 2m, 4m, 8m, ... capped at 60m).
 */
export function computeBackoffDelayMs(attempts: number): number {
  const safeAttempts = Math.max(0, attempts);
  return Math.min(60_000 * 2 ** safeAttempts, 3_600_000);
}

/**
 * Compute the next retry state for a durable job without silently retrying
 * financial/payment settlements that already have uncertain external state.
 */
export function nextJobRetryTransition(
  job: Pick<DurableJobRecord, 'attempts' | 'max_attempts' | 'job_type'>,
  errorMessage: string,
  now: Date = new Date(),
): {
  status: 'retrying' | 'dead_letter';
  attempts: number;
  next_run_at: string;
  last_error: string;
  requiresReconciliation: boolean;
} {
  const nextAttempts = job.attempts + 1;
  const isFinancialOrBooking = /payment|settlement|booking_create/i.test(job.job_type);

  // Never silently retry an uncertain financial or booking creation transaction.
  if (isFinancialOrBooking || nextAttempts >= job.max_attempts) {
    return {
      status: 'dead_letter',
      attempts: nextAttempts,
      next_run_at: now.toISOString(),
      last_error: errorMessage,
      requiresReconciliation: isFinancialOrBooking,
    };
  }

  const delayMs = computeBackoffDelayMs(nextAttempts - 1);
  return {
    status: 'retrying',
    attempts: nextAttempts,
    next_run_at: new Date(now.getTime() + delayMs).toISOString(),
    last_error: errorMessage,
    requiresReconciliation: false,
  };
}

export async function enqueueTravelDurableJob(
  db: SupabaseClient,
  args: {
    accountId: string;
    jobType: string;
    idempotencyKey: string;
    payload: Record<string, unknown>;
    maxAttempts?: number;
  },
) {
  return db
    .from('travel_durable_jobs')
    .upsert(
      {
        account_id: args.accountId,
        job_type: args.jobType,
        idempotency_key: args.idempotencyKey,
        payload: args.payload,
        status: 'queued',
        max_attempts: args.maxAttempts ?? 5,
        next_run_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'idempotency_key', ignoreDuplicates: true },
    )
    .select('*')
    .maybeSingle();
}

export async function logTravelIncident(
  db: SupabaseClient,
  args: {
    accountId: string;
    severity: 'info' | 'warning' | 'critical';
    category: string;
    summary: string;
    details?: Record<string, unknown>;
  },
) {
  try {
    await db.from('travel_incidents').insert({
      account_id: args.accountId,
      severity: args.severity,
      category: args.category,
      summary: args.summary,
      details: args.details ?? {},
    });
  } catch (err) {
    console.error('[guruji-travel] incident insert failed:', err);
  }
}

export async function replayDeadLetterJob(
  db: SupabaseClient,
  accountId: string,
  jobId: string,
) {
  const { data: job, error } = await db
    .from('travel_durable_jobs')
    .select('*')
    .eq('account_id', accountId)
    .eq('id', jobId)
    .maybeSingle();

  if (error || !job) {
    return { replayed: false, error: error?.message ?? 'Job not found' };
  }

  const { error: updErr } = await db
    .from('travel_durable_jobs')
    .update({
      status: 'queued',
      attempts: 0,
      last_error: null,
      next_run_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId)
    .eq('account_id', accountId);

  if (updErr) {
    return { replayed: false, error: updErr.message };
  }
  return { replayed: true, jobId };
}
