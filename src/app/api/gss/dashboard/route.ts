import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { buildCampaignPrelaunchReport } from '@/lib/gss/campaign';
import { GSS_ACCOUNT_TARGET } from '@/lib/gss/constants';
import {
  getGssDashboardSnapshot,
  verifyAuthorizedGssAccount,
} from '@/lib/gss/runtime';

async function requireAuthorizedGssCaller(minRole: 'viewer' | 'admin') {
  const ctx = await requireRole(minRole);
  const db = supabaseAdmin();
  const { data: profile } = await db
    .from('profiles')
    .select('email')
    .eq('user_id', ctx.userId)
    .maybeSingle();
  const email = String(profile?.email ?? '').toLowerCase().trim();
  if (email !== GSS_ACCOUNT_TARGET.accountEmail) {
    throw new Error('RESTRICTED_ACCOUNT');
  }
  return { ctx, db, email };
}

export async function GET(request: Request) {
  let caller: Awaited<ReturnType<typeof requireAuthorizedGssCaller>>;
  try {
    caller = await requireAuthorizedGssCaller('viewer');
  } catch (err) {
    if (err instanceof Error && err.message === 'RESTRICTED_ACCOUNT') {
      return NextResponse.json(
        { error: 'Forbidden: unauthorized workspace for GSS Admission Intelligence 2027.' },
        { status: 403 },
      );
    }
    return toErrorResponse(err);
  }

  const { ctx, db, email } = caller;
  const authCheck = await verifyAuthorizedGssAccount(db, {
    accountId: ctx.accountId,
    userEmail: email,
    verifyMetaLive: false,
  });

  const snapshot = await getGssDashboardSnapshot(db, ctx.accountId);
  const url = new URL(request.url);
  if (url.searchParams.get('export') === 'csv') {
    const appStatus = url.searchParams.get('application_status');
    const examStatus = url.searchParams.get('exam_appearance_status');
    const interest = url.searchParams.get('current_gss_interest');
    const leadCategory = url.searchParams.get('lead_category');

    const filtered = snapshot.applicants.filter((r) => {
      if (appStatus && r.application_status !== appStatus) return false;
      if (examStatus && r.exam_appearance_status !== examStatus) return false;
      if (interest && r.current_gss_interest !== interest) return false;
      if (leadCategory && r.lead_category !== leadCategory) return false;
      return true;
    });

    const header = [
      'contact_id',
      'preferred_language',
      'application_status',
      'exam_appearance_status',
      'preferred_school_type',
      'current_gss_interest',
      'primary_objection',
      'lead_category',
      'lead_score',
      'admission_stage',
      'parent_city',
      'callback_date',
      'callback_time',
      'do_not_contact',
    ].join(',');
    const lines = filtered.map((r) =>
      [
        r.contact_id,
        r.preferred_language,
        r.application_status,
        r.exam_appearance_status,
        r.preferred_school_type,
        r.current_gss_interest,
        r.primary_objection ?? '',
        r.lead_category,
        r.lead_score,
        r.admission_stage,
        r.parent_city ?? '',
        r.callback_date ?? '',
        r.callback_time ?? '',
        r.do_not_contact,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    return new NextResponse([header, ...lines].join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition':
          'attachment; filename="gss-aissee-2027-confirmed-applicants.csv"',
      },
    });
  }

  return NextResponse.json({
    authorization: {
      authorized: authCheck.authorized,
      reason: authCheck.reason ?? null,
      accountEmail: GSS_ACCOUNT_TARGET.accountEmail,
      authorizedWhatsappNumber: GSS_ACCOUNT_TARGET.authorizedWhatsappNumber,
    },
    ...snapshot,
  });
}

export async function PATCH(request: Request) {
  let caller: Awaited<ReturnType<typeof requireAuthorizedGssCaller>>;
  try {
    caller = await requireAuthorizedGssCaller('admin');
  } catch (err) {
    if (err instanceof Error && err.message === 'RESTRICTED_ACCOUNT') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return toErrorResponse(err);
  }

  const { ctx, db, email } = caller;
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const nowIso = new Date().toISOString();

  if (body.workspacePatch && typeof body.workspacePatch === 'object') {
    const wp = body.workspacePatch as Record<string, unknown>;
    const update: Record<string, unknown> = { updated_at: nowIso };
    if (typeof wp.enabled === 'boolean') update.enabled = wp.enabled;
    if (
      wp.mode === 'draft' ||
      wp.mode === 'test' ||
      wp.mode === 'live'
    ) {
      update.mode = wp.mode;
    }
    if (Array.isArray(wp.testRecipients)) {
      update.test_recipients = wp.testRecipients.map(String);
    }
    await db
      .from('gss_workspaces')
      .update(update)
      .eq('account_id', ctx.accountId);
  }

  if (body.examConfigPatch && typeof body.examConfigPatch === 'object') {
    const ec = body.examConfigPatch as Record<string, unknown>;
    await db
      .from('gss_exam_config')
      .update({
        ...(ec.regularRegistrationDeadline
          ? { regular_registration_deadline: ec.regularRegistrationDeadline }
          : {}),
        ...(ec.lateRegistrationDeadline
          ? { late_registration_deadline: ec.lateRegistrationDeadline }
          : {}),
        ...(ec.verifiedCutoffTime !== undefined
          ? { verified_cutoff_time: ec.verifiedCutoffTime }
          : {}),
        ...(ec.lateFee !== undefined ? { late_fee: Number(ec.lateFee) } : {}),
        ...(ec.registrationStatus
          ? { registration_status: ec.registrationStatus }
          : {}),
        ...(ec.manualStatusOverride !== undefined
          ? { manual_status_override: ec.manualStatusOverride || null }
          : {}),
        verified_by: email,
        last_verified_at: nowIso,
        updated_at: nowIso,
      })
      .eq('account_id', ctx.accountId);
  }

  if (body.knowledgeUpdate && typeof body.knowledgeUpdate === 'object') {
    const kb = body.knowledgeUpdate as Record<string, unknown>;
    if (typeof kb.entryKey === 'string') {
      await db
        .from('gss_knowledge_entries')
        .update({
          ...(typeof kb.contentHi === 'string'
            ? { content_hi: kb.contentHi }
            : {}),
          ...(typeof kb.contentEn === 'string'
            ? { content_en: kb.contentEn }
            : {}),
          ...(kb.approvalStatus === 'approved' ||
          kb.approvalStatus === 'draft' ||
          kb.approvalStatus === 'archived'
            ? { approval_status: kb.approvalStatus }
            : {}),
          ...(kb.approvalStatus === 'approved'
            ? { verified_at: nowIso, approved_by: email }
            : {}),
          updated_at: nowIso,
        })
        .eq('account_id', ctx.accountId)
        .eq('entry_key', kb.entryKey);
    }
  }

  if (body.mediaUpdate && typeof body.mediaUpdate === 'object') {
    const mu = body.mediaUpdate as Record<string, unknown>;
    if (typeof mu.assetKey === 'string') {
      await db
        .from('gss_media_assets')
        .update({
          ...(typeof mu.approvedUrl === 'string'
            ? { approved_url: mu.approvedUrl || null }
            : {}),
          ...(mu.approvalStatus === 'approved' ||
          mu.approvalStatus === 'draft' ||
          mu.approvalStatus === 'missing'
            ? { approval_status: mu.approvalStatus }
            : {}),
          last_updated: nowIso,
        })
        .eq('workspace_id', ctx.accountId)
        .eq('asset_key', mu.assetKey);
    }
  }

  if (body.campaignAction && typeof body.campaignAction === 'object') {
    const ca = body.campaignAction as Record<string, unknown>;
    if (ca.action === 'evaluate_prelaunch' && Array.isArray(ca.contacts)) {
      const { data: supp } = await db
        .from('gss_opt_out_suppressions')
        .select('phone_e164')
        .eq('account_id', ctx.accountId);
      const suppressed = new Set<string>(
        (supp ?? []).map((s: { phone_e164: string }) => s.phone_e164),
      );
      const report = buildCampaignPrelaunchReport({
        contacts: ca.contacts as Array<{
          phone: string;
          name?: string;
          verifiedWhatsappPermission?: boolean;
          optInSource?: string;
          optedOut?: boolean;
        }>,
        suppressedPhonesE164: suppressed,
      });
      await db
        .from('gss_campaigns')
        .update({
          prelaunch_report: {
            totalContacts: report.totalContacts,
            duplicateContacts: report.duplicateContacts,
            invalidNumbers: report.invalidNumbers,
            eligibleContacts: report.eligibleContacts,
            missingPermission: report.missingPermission,
            optedOutContacts: report.optedOutContacts,
            estimatedMessages: report.estimatedMessages,
            availableDailyCapacity: report.availableDailyCapacity,
            estimatedCostInr: report.estimatedCostInr,
          },
          updated_at: nowIso,
        })
        .eq('account_id', ctx.accountId);
      return NextResponse.json({ ok: true, prelaunchReport: report });
    }

    if (
      ca.action === 'pause' ||
      ca.action === 'resume' ||
      ca.action === 'cancel' ||
      ca.action === 'approve_bulk'
    ) {
      const patch: Record<string, unknown> = { updated_at: nowIso };
      if (ca.action === 'pause') patch.status = 'paused';
      if (ca.action === 'cancel') patch.status = 'cancelled';
      if (ca.action === 'approve_bulk') {
        patch.status = 'approved';
        patch.admin_approved_by = ctx.userId;
        patch.admin_approved_at = nowIso;
      }
      if (ca.action === 'resume') patch.status = 'approved';
      await db
        .from('gss_campaigns')
        .update(patch)
        .eq('account_id', ctx.accountId);
    }
  }

  return NextResponse.json({ ok: true });
}
