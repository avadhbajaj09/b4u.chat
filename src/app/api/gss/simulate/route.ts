import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  createInitialGssState,
  processGssTurn,
} from '@/lib/gss/ai-router';
import { GSS_ACCOUNT_TARGET } from '@/lib/gss/constants';
import type {
  GssConversationState,
  GssExamConfig,
  GssKnowledgeEntry,
  GssMediaAsset,
} from '@/lib/gss/types';

export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const { data: profile } = await db
    .from('profiles')
    .select('email')
    .eq('user_id', ctx.userId)
    .maybeSingle();

  if (
    String(profile?.email ?? '').toLowerCase().trim() !==
    GSS_ACCOUNT_TARGET.accountEmail
  ) {
    return NextResponse.json(
      { error: `Simulator restricted to ${GSS_ACCOUNT_TARGET.accountEmail}.` },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    text?: string;
    payloadId?: string;
    state?: GssConversationState;
    simulatedDateIso?: string;
    counsellorAvailable?: boolean;
  } | null;

  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const [{ data: examRow }, { data: kbRows }, { data: mediaRows }] =
    await Promise.all([
      db
        .from('gss_exam_config')
        .select('*')
        .eq('account_id', ctx.accountId)
        .maybeSingle(),
      db
        .from('gss_knowledge_entries')
        .select('*')
        .eq('account_id', ctx.accountId),
      db
        .from('gss_media_assets')
        .select('*')
        .eq('workspace_id', ctx.accountId),
    ]);

  const examConfig: GssExamConfig = examRow
    ? {
        accountId: ctx.accountId,
        regularRegistrationDeadline: String(
          examRow.regular_registration_deadline,
        ),
        lateRegistrationDeadline: String(examRow.late_registration_deadline),
        verifiedCutoffTime: examRow.verified_cutoff_time
          ? String(examRow.verified_cutoff_time)
          : null,
        lateFee: Number(examRow.late_fee ?? 500),
        correctionStart: String(examRow.correction_start),
        correctionEnd: String(examRow.correction_end),
        cityIntimationDate: examRow.city_intimation_date
          ? String(examRow.city_intimation_date)
          : null,
        admitCardDate: examRow.admit_card_date
          ? String(examRow.admit_card_date)
          : null,
        examDate: examRow.exam_date ? String(examRow.exam_date) : null,
        resultDate: examRow.result_date ? String(examRow.result_date) : null,
        registrationStatus: examRow.registration_status,
        officialSourceUrl: examRow.official_source_url,
        extensionNotificationUrl: examRow.extension_notification_url,
        originalNotificationUrl: examRow.original_notification_url,
        lastVerifiedAt: examRow.last_verified_at,
        verifiedBy: examRow.verified_by,
        manualStatusOverride: examRow.manual_status_override,
      }
    : {
        accountId: ctx.accountId,
        regularRegistrationDeadline: '2026-12-05',
        lateRegistrationDeadline: '2026-12-09',
        verifiedCutoffTime: null,
        lateFee: 500,
        correctionStart: '2026-12-10',
        correctionEnd: '2026-12-12',
        cityIntimationDate: '2027-01-11',
        admitCardDate: '2027-01-25',
        examDate: '2027-01-31',
        resultDate: null,
        registrationStatus: 'verification_required',
        officialSourceUrl: 'https://exams.nta.nic.in/sainik-school-society/',
        extensionNotificationUrl:
          'https://nta.ac.in/Download/Notice/Notice_20261202190130.pdf',
        originalNotificationUrl:
          'https://nta.ac.in/Download/Notice/Notice_20261103151121.PDF',
        lastVerifiedAt: null,
        verifiedBy: null,
        manualStatusOverride: null,
      };

  const simNow = body.simulatedDateIso
    ? new Date(`${body.simulatedDateIso}T12:00:00+05:30`)
    : new Date();

  const outcome = await processGssTurn({
    state:
      body.state ??
      createInitialGssState(ctx.accountId, '00000000-0000-0000-0000-000000000000'),
    examConfig,
    knowledgeEntries: (kbRows ?? []) as unknown as GssKnowledgeEntry[],
    mediaAssets: (mediaRows ?? []) as unknown as GssMediaAsset[],
    text: body.text ?? '',
    payloadId: body.payloadId ?? null,
    inboundMessageId: `sim-${Date.now()}`,
    now: simNow,
    counsellorAvailable: Boolean(body.counsellorAvailable),
  });

  return NextResponse.json(outcome);
}
