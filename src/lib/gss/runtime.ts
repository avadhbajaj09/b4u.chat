import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  engineSendInteractiveButtons,
  engineSendInteractiveList,
  engineSendMedia,
  engineSendText,
} from '@/lib/flows/meta-send';
import { loadAiConfig } from '@/lib/ai/config';
import { decrypt } from '@/lib/whatsapp/encryption';
import { verifyPhoneNumber } from '@/lib/whatsapp/meta-api';
import { submitAccountTemplate } from '@/lib/whatsapp/submit-account-template';
import {
  GSS_ACCOUNT_TARGET,
  GSS_CAMPAIGN_NAME,
  GSS_CORE_SYSTEM_PROMPT,
  GSS_CUSTOM_FIELDS,
  GSS_FLOW_MODULES,
  GSS_INITIAL_TEMPLATE_NAME,
  GSS_INITIAL_TEMPLATE_PRIMARY,
  GSS_INITIAL_TEMPLATE_TWO_BUTTON_FALLBACK,
  GSS_KNOWLEDGE_DOC_TITLE,
  GSS_KNOWLEDGE_SEED,
  GSS_LEAD_THRESHOLDS,
  GSS_MEDIA_ASSETS_SEED,
  GSS_PIPELINE_NAME,
  GSS_PIPELINE_STAGES,
  GSS_SCORING_WEIGHTS,
  GSS_SKATING_ACADEMY_TEMPLATE,
  GSS_SKATING_TEMPLATE_NAME,
  GSS_STAGE_COLORS,
  GSS_TAGS,
} from './constants';
import { createInitialGssState, processGssTurn, shouldRouteInboundToGss } from './ai-router';
import { normalizeIndianPhoneE164 } from './campaign';
import { reconcileTags } from './scoring';
import {
  buildGssSkatingVisualFlowDefinition,
  buildGssVisualFlowDefinition,
} from './visual-flow';
import type {
  GssConversationState,
  GssExamConfig,
  GssKnowledgeEntry,
  GssMediaAsset,
  GssWorkspaceConfig,
} from './types';

export function maskPhoneForLog(phone: string | null | undefined): string {
  if (!phone) return '[unknown]';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `***${digits.slice(-4)}`;
}

export function normalizeDigitsOnly(phone: string | null | undefined): string {
  return (phone ?? '').replace(/\D/g, '');
}

function mapWorkspaceRow(row: Record<string, unknown>): GssWorkspaceConfig {
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    resolvedUserId: row.resolved_user_id ? String(row.resolved_user_id) : null,
    ownerEmail: String(row.owner_email),
    authorizedWhatsappNumber: String(row.authorized_whatsapp_number),
    resolvedWabaId: row.resolved_waba_id ? String(row.resolved_waba_id) : null,
    resolvedPhoneNumberId: row.resolved_phone_number_id
      ? String(row.resolved_phone_number_id)
      : null,
    verifiedDisplayPhone: row.verified_display_phone
      ? String(row.verified_display_phone)
      : null,
    connectionVerifiedAt: row.connection_verified_at
      ? String(row.connection_verified_at)
      : null,
    organizationName: String(
      row.organization_name ?? GSS_ACCOUNT_TARGET.organizationName,
    ),
    campaignBrand: String(row.campaign_brand ?? GSS_ACCOUNT_TARGET.campaignBrand),
    campaignName: String(row.campaign_name ?? GSS_ACCOUNT_TARGET.campaignName),
    academicSession: String(
      row.academic_session ?? GSS_ACCOUNT_TARGET.academicSession,
    ),
    timezone: String(row.timezone ?? GSS_ACCOUNT_TARGET.timezone),
    botName: String(row.bot_name ?? GSS_ACCOUNT_TARGET.botName),
    targetDatabaseSize: Number(row.target_database_size ?? 5000),
    enabled: Boolean(row.enabled),
    mode: (row.mode as GssWorkspaceConfig['mode']) ?? 'draft',
    voiceNotesEnabled: Boolean(row.voice_notes_enabled),
    testRecipients: Array.isArray(row.test_recipients)
      ? (row.test_recipients as string[])
      : [],
    bulkApprovedBy: row.bulk_approved_by ? String(row.bulk_approved_by) : null,
    bulkApprovedAt: row.bulk_approved_at ? String(row.bulk_approved_at) : null,
    pipelineId: row.pipeline_id ? String(row.pipeline_id) : null,
    flowId: row.flow_id ? String(row.flow_id) : null,
    templateId: row.template_id ? String(row.template_id) : null,
  };
}

function mapExamConfigRow(
  accountId: string,
  row: Record<string, unknown> | null,
): GssExamConfig {
  if (!row) {
    return {
      accountId,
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
  }
  return {
    accountId,
    regularRegistrationDeadline: String(row.regular_registration_deadline),
    lateRegistrationDeadline: String(row.late_registration_deadline),
    verifiedCutoffTime: row.verified_cutoff_time
      ? String(row.verified_cutoff_time)
      : null,
    lateFee: Number(row.late_fee ?? 500),
    correctionStart: String(row.correction_start),
    correctionEnd: String(row.correction_end),
    cityIntimationDate: row.city_intimation_date
      ? String(row.city_intimation_date)
      : null,
    admitCardDate: row.admit_card_date ? String(row.admit_card_date) : null,
    examDate: row.exam_date ? String(row.exam_date) : null,
    resultDate: row.result_date ? String(row.result_date) : null,
    registrationStatus:
      (row.registration_status as GssExamConfig['registrationStatus']) ??
      'verification_required',
    officialSourceUrl: String(
      row.official_source_url ?? 'https://exams.nta.nic.in/sainik-school-society/',
    ),
    extensionNotificationUrl: String(
      row.extension_notification_url ??
        'https://nta.ac.in/Download/Notice/Notice_20261202190130.pdf',
    ),
    originalNotificationUrl: String(
      row.original_notification_url ??
        'https://nta.ac.in/Download/Notice/Notice_20261103151121.PDF',
    ),
    lastVerifiedAt: row.last_verified_at ? String(row.last_verified_at) : null,
    verifiedBy: row.verified_by ? String(row.verified_by) : null,
    manualStatusOverride: row.manual_status_override
      ? (String(row.manual_status_override) as GssExamConfig['manualStatusOverride'])
      : null,
  };
}

export interface GssAuthorizationResult {
  authorized: boolean;
  reason?: string;
  userId?: string;
  accountId?: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  verifiedDisplayPhone?: string | null;
}

/**
 * Phase 1 Mandatory Account Restriction:
 * Confirms the caller's email & workspace match gsskhargone@gmail.com AND
 * verifies that the workspace's connected Meta phone number belongs to +919993197533
 * without assuming phone_number_id === mobile number.
 */
export async function verifyAuthorizedGssAccount(
  db: SupabaseClient,
  args: {
    accountId: string;
    userEmail?: string | null;
    verifyMetaLive?: boolean;
  },
): Promise<GssAuthorizationResult> {
  const { accountId, userEmail, verifyMetaLive = true } = args;

  const { data: account } = await db
    .from('accounts')
    .select('id, owner_user_id, name')
    .eq('id', accountId)
    .maybeSingle();

  if (!account) {
    return { authorized: false, reason: 'Account workspace not found.' };
  }

  let resolvedEmail = userEmail?.toLowerCase().trim() ?? '';
  if (!resolvedEmail) {
    const { data: ownerProfile } = await db
      .from('profiles')
      .select('email')
      .eq('account_id', accountId)
      .ilike('email', GSS_ACCOUNT_TARGET.accountEmail)
      .maybeSingle();
    resolvedEmail = String(ownerProfile?.email ?? '').toLowerCase().trim();
  }

  if (resolvedEmail !== GSS_ACCOUNT_TARGET.accountEmail) {
    return {
      authorized: false,
      reason: `Strict account restriction: GSS automation is permitted only for ${GSS_ACCOUNT_TARGET.accountEmail}.`,
    };
  }

  const { data: waConfig } = await db
    .from('whatsapp_config')
    .select('phone_number_id, waba_id, access_token')
    .eq('account_id', accountId)
    .maybeSingle();

  if (!waConfig?.phone_number_id || !waConfig?.waba_id) {
    return {
      authorized: false,
      reason:
        'WhatsApp Cloud API configuration (Phone Number ID and WABA ID) is missing for this workspace.',
    };
  }

  if (
    normalizeDigitsOnly(String(waConfig.phone_number_id)) ===
    GSS_ACCOUNT_TARGET.authorizedWhatsappDigits
  ) {
    return {
      authorized: false,
      reason:
        'Invalid configuration: phone_number_id cannot be assumed equal to mobile number.',
    };
  }

  let verifiedDisplayPhone: string | null = null;
  if (verifyMetaLive) {
    const token =
      waConfig.access_token && waConfig.access_token !== '__ENV__'
        ? decrypt(String(waConfig.access_token))
        : (process.env.META_SYSTEM_USER_TOKEN?.trim() ?? '');

    if (!token) {
      return {
        authorized: false,
        reason: 'Missing Meta access token to verify connected WhatsApp phone number.',
      };
    }

    try {
      const metaPhone = await verifyPhoneNumber({
        phoneNumberId: String(waConfig.phone_number_id),
        accessToken: token,
      });
      const digits = normalizeDigitsOnly(metaPhone.display_phone_number);
      if (digits !== GSS_ACCOUNT_TARGET.authorizedWhatsappDigits) {
        return {
          authorized: false,
          reason: `Connected WhatsApp number (${maskPhoneForLog(digits)}) does not match authorized number ${maskPhoneForLog(GSS_ACCOUNT_TARGET.authorizedWhatsappNumber)}.`,
        };
      }
      verifiedDisplayPhone = metaPhone.display_phone_number ?? null;
    } catch (err) {
      return {
        authorized: false,
        reason: `Meta phone verification failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }
  }

  return {
    authorized: true,
    userId: String(account.owner_user_id),
    accountId,
    wabaId: String(waConfig.waba_id),
    phoneNumberId: String(waConfig.phone_number_id),
    verifiedDisplayPhone:
      verifiedDisplayPhone ?? GSS_ACCOUNT_TARGET.authorizedWhatsappNumber,
  };
}

/**
 * Idempotent workspace provisioning API helper.
 * Aborts immediately unless verifyAuthorizedGssAccount succeeds.
 */
export async function provisionGssWorkspace(
  db: SupabaseClient,
  args: {
    accountId: string;
    actorUserId: string;
    actorEmail: string;
    submitTemplateToMeta?: boolean;
    verifyMetaLive?: boolean;
  },
) {
  const authCheck = await verifyAuthorizedGssAccount(db, {
    accountId: args.accountId,
    userEmail: args.actorEmail,
    verifyMetaLive: args.verifyMetaLive ?? true,
  });

  if (!authCheck.authorized || !authCheck.userId) {
    throw new Error(authCheck.reason ?? 'Unauthorized GSS provisioning target.');
  }

  const nowIso = new Date().toISOString();

  // 1) Upsert gss_workspaces (draft mode by default)
  const { data: wsRow, error: wsErr } = await db
    .from('gss_workspaces')
    .upsert(
      {
        account_id: args.accountId,
        resolved_user_id: authCheck.userId,
        owner_email: GSS_ACCOUNT_TARGET.accountEmail,
        authorized_whatsapp_number: GSS_ACCOUNT_TARGET.authorizedWhatsappNumber,
        resolved_waba_id: authCheck.wabaId ?? null,
        resolved_phone_number_id: authCheck.phoneNumberId ?? null,
        verified_display_phone: authCheck.verifiedDisplayPhone ?? null,
        connection_verified_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'account_id' },
    )
    .select('*')
    .single();
  if (wsErr) throw wsErr;

  // 2) Exam config (idempotent)
  await db.from('gss_exam_config').upsert(
    {
      account_id: args.accountId,
      regular_registration_deadline: '2026-12-05',
      late_registration_deadline: '2026-12-09',
      late_fee: 500,
      correction_start: '2026-12-10',
      correction_end: '2026-12-12',
      city_intimation_date: '2027-01-11',
      admit_card_date: '2027-01-25',
      exam_date: '2027-01-31',
      registration_status: 'verification_required',
    },
    { onConflict: 'account_id', ignoreDuplicates: true },
  );

  // 3) Knowledge entries (ignoreDuplicates preserves manual staff edits/approvals)
  await db.from('gss_knowledge_entries').upsert(
    GSS_KNOWLEDGE_SEED.map((k) => ({
      account_id: args.accountId,
      entry_key: k.entryKey,
      title: k.title,
      category: k.category,
      content_hi: k.contentHi,
      content_en: k.contentEn,
      source_url: k.sourceUrl,
      source_document: k.sourceDocument,
      approval_status: k.approvalStatus,
      verified_at: k.verifiedAt,
      approved_by: k.approvedBy,
      academic_session: k.academicSession,
      effective_from: k.effectiveFrom,
      effective_until: k.effectiveUntil,
    })),
    { onConflict: 'account_id,entry_key', ignoreDuplicates: true },
  );

  // 4) Media assets
  await db.from('gss_media_assets').upsert(
    GSS_MEDIA_ASSETS_SEED.map((m) => ({
      workspace_id: args.accountId,
      asset_key: m.assetKey,
      title_hi: m.titleHi,
      title_en: m.titleEn,
      asset_type: m.assetType,
      approved_url: m.approvedUrl,
      media_id: m.mediaId,
      topic: m.topic,
      approval_status: m.approvalStatus,
    })),
    { onConflict: 'workspace_id,asset_key', ignoreDuplicates: true },
  );

  // 5) Flow config (modules, scoring, prompt)
  await db.from('gss_flow_configs').upsert(
    {
      account_id: args.accountId,
      ai_system_prompt: GSS_CORE_SYSTEM_PROMPT,
      modules: GSS_FLOW_MODULES,
      scoring_weights: GSS_SCORING_WEIGHTS,
      lead_thresholds: GSS_LEAD_THRESHOLDS,
      updated_by: args.actorUserId,
    },
    { onConflict: 'account_id', ignoreDuplicates: true },
  );

  // 6) Native Custom Fields
  const { data: existingFields } = await db
    .from('custom_fields')
    .select('field_name')
    .eq('account_id', args.accountId);
  const existingFieldSet = new Set(
    (existingFields ?? []).map((f: { field_name: string }) => f.field_name),
  );
  const fieldsToInsert = GSS_CUSTOM_FIELDS.filter(
    (f) => !existingFieldSet.has(f.field_name),
  ).map((f) => ({
    account_id: args.accountId,
    user_id: authCheck.userId,
    field_name: f.field_name,
    field_type: f.field_type,
    field_options: f.field_options ?? null,
  }));
  if (fieldsToInsert.length > 0) {
    await db.from('custom_fields').insert(fieldsToInsert);
  }

  // 7) Native Tags
  const { data: existingTags } = await db
    .from('tags')
    .select('name')
    .eq('account_id', args.accountId);
  const existingTagSet = new Set(
    (existingTags ?? []).map((t: { name: string }) => t.name),
  );
  const tagsToInsert = GSS_TAGS.filter((t) => !existingTagSet.has(t.name)).map(
    (t) => ({
      account_id: args.accountId,
      user_id: authCheck.userId,
      name: t.name,
      color: t.color,
    }),
  );
  if (tagsToInsert.length > 0) {
    await db.from('tags').insert(tagsToInsert);
  }

  // 8) Native Pipeline + 20 Stages
  let pipelineId: string | null = wsRow.pipeline_id ?? null;
  if (!pipelineId) {
    const { data: existingPipe } = await db
      .from('pipelines')
      .select('id')
      .eq('account_id', args.accountId)
      .eq('name', GSS_PIPELINE_NAME)
      .maybeSingle();

    if (existingPipe?.id) {
      pipelineId = existingPipe.id;
    } else {
      const { data: newPipe } = await db
        .from('pipelines')
        .insert({
          account_id: args.accountId,
          user_id: authCheck.userId,
          name: GSS_PIPELINE_NAME,
        })
        .select('id')
        .single();
      pipelineId = newPipe?.id ?? null;
    }
  }
  if (pipelineId) {
    const { data: existingStages } = await db
      .from('pipeline_stages')
      .select('name')
      .eq('pipeline_id', pipelineId);
    const stageSet = new Set(
      (existingStages ?? []).map((s: { name: string }) => s.name),
    );
    const stagesToInsert = GSS_PIPELINE_STAGES.map((name, position) => ({
      pipeline_id: pipelineId,
      name,
      position,
      color: GSS_STAGE_COLORS[name] ?? '#3b82f6',
    })).filter((s) => !stageSet.has(s.name));
    if (stagesToInsert.length > 0) {
      await db.from('pipeline_stages').insert(stagesToInsert);
    }
  }

  // 9) Native AI Knowledge Base document
  const { data: existingKbDoc } = await db
    .from('ai_knowledge_documents')
    .select('id')
    .eq('account_id', args.accountId)
    .eq('title', GSS_KNOWLEDGE_DOC_TITLE)
    .maybeSingle();
  if (!existingKbDoc) {
    const approvedText = GSS_KNOWLEDGE_SEED.filter(
      (k) => k.approvalStatus === 'approved',
    )
      .map((k) => `## ${k.title} (${k.category})\n${k.contentEn}\n${k.contentHi}`)
      .join('\n\n');
    await db.from('ai_knowledge_documents').insert({
      account_id: args.accountId,
      created_by: authCheck.userId,
      title: GSS_KNOWLEDGE_DOC_TITLE,
      content: approvedText,
    });
  }

async function ensureVisualFlowExists(
  db: SupabaseClient,
  accountId: string,
  userId: string,
  flowDef: ReturnType<typeof buildGssVisualFlowDefinition> | ReturnType<typeof buildGssSkatingVisualFlowDefinition>,
): Promise<string | null> {
  const { data: existingFlow } = await db
    .from('flows')
    .select('id')
    .eq('account_id', accountId)
    .eq('name', flowDef.name)
    .maybeSingle();
  if (existingFlow?.id) {
    return existingFlow.id as string;
  }
  const { data: newFlow } = await db
    .from('flows')
    .insert({
      account_id: accountId,
      user_id: userId,
      name: flowDef.name,
      description: flowDef.description,
      status: flowDef.status,
      trigger_type: flowDef.trigger_type,
      trigger_config: flowDef.trigger_config,
      entry_node_id: flowDef.entry_node_id,
    })
    .select('id')
    .single();
  if (!newFlow?.id) return null;

  await db.from('flow_nodes').insert(
    flowDef.nodes.map((n) => ({
      flow_id: newFlow.id,
      node_key: n.node_key,
      node_type: n.node_type,
      config: n.config,
      position_x: n.position_x,
      position_y: n.position_y,
    })),
  );
  return newFlow.id as string;
}

  // 10) Native Visual Flow Builder graphs
  let flowId: string | null = wsRow.flow_id ?? null;
  if (!flowId) {
    flowId = await ensureVisualFlowExists(
      db,
      args.accountId,
      authCheck.userId,
      buildGssVisualFlowDefinition(),
    );
  }
  const skatingFlowId = await ensureVisualFlowExists(
    db,
    args.accountId,
    authCheck.userId,
    buildGssSkatingVisualFlowDefinition(),
  );

  // 11) 5 Draft Follow-Up Automations
  const followUpNames = [
    'GSS | Follow-up 1 — Examination Reminders',
    'GSS | Follow-up 2 — School Information',
    'GSS | Follow-up 3 — Application Reopening',
    'GSS | Follow-up 4 — Senior Callback Reminder',
    'GSS | Follow-up 5 — Campus Visit Reminder',
  ];
  const { data: existingAutos } = await db
    .from('automations')
    .select('name')
    .eq('account_id', args.accountId);
  const autoSet = new Set(
    (existingAutos ?? []).map((a: { name: string }) => a.name),
  );
  for (const name of followUpNames) {
    if (!autoSet.has(name)) {
      await db.from('automations').insert({
        account_id: args.accountId,
        user_id: authCheck.userId,
        name,
        trigger_type: 'manual',
        trigger_config: { draft_campaign_automation: true, timezone: 'Asia/Kolkata' },
        is_active: false,
      });
    }
  }

  // 12) Initial WhatsApp Template (create Draft row locally, or submit to Meta with 2-button fallback if rejected)
  let templateId: string | null = wsRow.template_id ?? null;
  let templateFallbackUsed = false;
  let templateStatus: string = 'Draft';
  let templateSubmissionError: string | null = null;

  const { data: existingTpl } = await db
    .from('message_templates')
    .select('id, status')
    .eq('account_id', args.accountId)
    .in('name', [
      GSS_INITIAL_TEMPLATE_NAME,
      GSS_INITIAL_TEMPLATE_TWO_BUTTON_FALLBACK.name,
    ])
    .maybeSingle();

  const existingPrimaryStatusUpper = String(existingTpl?.status ?? '').toUpperCase();
  if (
    existingTpl?.id &&
    !(
      args.submitTemplateToMeta &&
      (existingPrimaryStatusUpper === 'DRAFT' || existingPrimaryStatusUpper === 'REJECTED')
    )
  ) {
    templateId = existingTpl.id;
    templateStatus = existingTpl.status ?? 'DRAFT';
  } else if (args.submitTemplateToMeta) {
    const primaryRes = await submitAccountTemplate(
      db,
      args.accountId,
      authCheck.userId,
      GSS_INITIAL_TEMPLATE_PRIMARY,
    );
    if (primaryRes.ok) {
      const json = (await primaryRes.json()) as {
        template?: { id?: string; status?: string };
      };
      templateId = json.template?.id ?? null;
      templateStatus = json.template?.status ?? 'Pending';
    } else {
      const errJson = (await primaryRes.json().catch(() => ({}))) as {
        error?: string;
      };
      templateSubmissionError = errJson.error ?? 'Primary 4-button submit failed';

      // Retry 4-button primary without emoji in TEXT header (Meta rejects emojis in TEXT headers)
      const sanitizedPrimaryRes = await submitAccountTemplate(
        db,
        args.accountId,
        authCheck.userId,
        {
          ...GSS_INITIAL_TEMPLATE_PRIMARY,
          header_content: 'Sainik School Entrance Exam 2027',
        },
      );
      if (sanitizedPrimaryRes.ok) {
        const json = (await sanitizedPrimaryRes.json()) as {
          template?: { id?: string; status?: string };
        };
        templateId = json.template?.id ?? null;
        templateStatus = json.template?.status ?? 'Pending';
        templateSubmissionError = null;
      } else {
        const errSanJson = (await sanitizedPrimaryRes.json().catch(() => ({}))) as {
          error?: string;
        };
        templateSubmissionError = errSanJson.error ?? templateSubmissionError;

        // Retry with compliant 2-button bilingual fallback ONLY if Meta still rejects 4 quick replies
        const fallbackRes = await submitAccountTemplate(
          db,
          args.accountId,
          authCheck.userId,
          {
            ...GSS_INITIAL_TEMPLATE_TWO_BUTTON_FALLBACK,
            header_content: 'Sainik School Entrance Exam 2027',
          },
        );
        if (fallbackRes.ok) {
          const json = (await fallbackRes.json()) as {
            template?: { id?: string; status?: string };
          };
          templateId = json.template?.id ?? null;
          templateStatus = json.template?.status ?? 'Pending';
          templateFallbackUsed = true;
          templateSubmissionError = null;
        } else {
          const fbErrJson = (await fallbackRes.json().catch(() => ({}))) as {
            error?: string;
          };
          templateSubmissionError = fbErrJson.error ?? templateSubmissionError;
        }
      }
    }
  } else {
    const { data: draftTpl } = await db
      .from('message_templates')
      .insert({
        account_id: args.accountId,
        user_id: authCheck.userId,
        name: GSS_INITIAL_TEMPLATE_PRIMARY.name,
        category: GSS_INITIAL_TEMPLATE_PRIMARY.category,
        language: GSS_INITIAL_TEMPLATE_PRIMARY.language,
        header_type: GSS_INITIAL_TEMPLATE_PRIMARY.header_type,
        header_content: GSS_INITIAL_TEMPLATE_PRIMARY.header_content,
        body_text: GSS_INITIAL_TEMPLATE_PRIMARY.body_text,
        footer_text: GSS_INITIAL_TEMPLATE_PRIMARY.footer_text,
        buttons: GSS_INITIAL_TEMPLATE_PRIMARY.buttons,
        status: 'DRAFT',
      })
      .select('id')
      .single();
    templateId = draftTpl?.id ?? null;
  }

  // 12b) GPS Skating Academy Notice Template (Utility + Banner Image + 3 Buttons)
  let skatingTemplateId: string | null = null;
  let skatingTemplateStatus = 'DRAFT';
  let skatingTemplateSubmissionError: string | null = null;

  const { data: existingSkatingTpl } = await db
    .from('message_templates')
    .select('id, status')
    .eq('account_id', args.accountId)
    .eq('name', GSS_SKATING_TEMPLATE_NAME)
    .maybeSingle();

  const existingSkatingStatusUpper = String(existingSkatingTpl?.status ?? '').toUpperCase();
  if (
    existingSkatingTpl?.id &&
    !(
      args.submitTemplateToMeta &&
      (existingSkatingStatusUpper === 'DRAFT' || existingSkatingStatusUpper === 'REJECTED')
    )
  ) {
    skatingTemplateId = existingSkatingTpl.id;
    skatingTemplateStatus = existingSkatingTpl.status ?? 'DRAFT';
  } else if (args.submitTemplateToMeta) {
    const skatingRes = await submitAccountTemplate(
      db,
      args.accountId,
      authCheck.userId,
      GSS_SKATING_ACADEMY_TEMPLATE,
    );
    if (skatingRes.ok) {
      const json = (await skatingRes.json()) as {
        template?: { id?: string; status?: string };
      };
      skatingTemplateId = json.template?.id ?? null;
      skatingTemplateStatus = json.template?.status ?? 'PENDING';
    } else {
      const errJson = (await skatingRes.json().catch(() => ({}))) as {
        error?: string;
      };
      skatingTemplateSubmissionError =
        errJson.error ?? 'GPS Skating Academy template submit failed';
    }
  } else {
    const { data: draftSkatingTpl } = await db
      .from('message_templates')
      .insert({
        account_id: args.accountId,
        user_id: authCheck.userId,
        name: GSS_SKATING_ACADEMY_TEMPLATE.name,
        category: GSS_SKATING_ACADEMY_TEMPLATE.category,
        language: GSS_SKATING_ACADEMY_TEMPLATE.language,
        header_type: GSS_SKATING_ACADEMY_TEMPLATE.header_type,
        header_media_url: GSS_SKATING_ACADEMY_TEMPLATE.header_media_url,
        body_text: GSS_SKATING_ACADEMY_TEMPLATE.body_text,
        footer_text: GSS_SKATING_ACADEMY_TEMPLATE.footer_text,
        buttons: GSS_SKATING_ACADEMY_TEMPLATE.buttons,
        status: 'DRAFT',
      })
      .select('id')
      .single();
    skatingTemplateId = draftSkatingTpl?.id ?? null;
  }

  // 13) Draft Campaign
  await db.from('gss_campaigns').upsert(
    {
      account_id: args.accountId,
      name: GSS_CAMPAIGN_NAME,
      template_name: templateFallbackUsed
        ? GSS_INITIAL_TEMPLATE_TWO_BUTTON_FALLBACK.name
        : GSS_INITIAL_TEMPLATE_NAME,
      status: 'draft',
    },
    { onConflict: 'account_id,name', ignoreDuplicates: true },
  );

  await db
    .from('gss_workspaces')
    .update({
      pipeline_id: pipelineId,
      flow_id: flowId,
      template_id: templateId,
      updated_at: nowIso,
    })
    .eq('account_id', args.accountId);

  return {
    accountId: args.accountId,
    resolvedUserId: authCheck.userId,
    resolvedWabaId: authCheck.wabaId,
    resolvedPhoneNumberId: authCheck.phoneNumberId,
    verifiedDisplayPhone: authCheck.verifiedDisplayPhone,
    pipelineId,
    flowId,
    skatingFlowId,
    templateId,
    templateStatus,
    templateFallbackUsed,
    templateSubmissionError,
    skatingTemplateId,
    skatingTemplateStatus,
    skatingTemplateSubmissionError,
  };
}

/**
 * Isolated webhook hook called by /api/whatsapp/webhook.
 * Exits immediately for any account other than verified gsskhargone@gmail.com.
 */
export async function dispatchGssAdmissionInbound(args: {
  accountId: string;
  userId: string;
  contactId: string;
  contactPhone: string | null;
  conversationId: string;
  inboundMessageId: string;
  messageType: string;
  contentText: string;
  interactiveReplyId?: string | null;
  contextTemplateName?: string | null;
  conversationAiPaused?: boolean;
}): Promise<{ handled: boolean }> {
  const startedAt = Date.now();
  const db = supabaseAdmin();

  const { data: wsRow } = await db
    .from('gss_workspaces')
    .select('*')
    .eq('account_id', args.accountId)
    .eq('enabled', true)
    .maybeSingle();

  if (!wsRow) return { handled: false };
  const workspace = mapWorkspaceRow(wsRow as Record<string, unknown>);
  if (workspace.ownerEmail.toLowerCase() !== GSS_ACCOUNT_TARGET.accountEmail) {
    return { handled: false };
  }

  // Test mode gate: restrict to authorized internal test phones if mode === 'test'
  if (workspace.mode === 'draft') {
    return { handled: false };
  }
  if (workspace.mode === 'test') {
    const normalizedInbound = normalizeIndianPhoneE164(args.contactPhone ?? '');
    const allowedSet = new Set(
      workspace.testRecipients
        .map((p) => normalizeIndianPhoneE164(p))
        .filter(Boolean),
    );
    if (!normalizedInbound || !allowedSet.has(normalizedInbound)) {
      return { handled: false };
    }
  }

  // Load existing conversation state + check campaign routing eligibility
  const { data: stateRow } = await db
    .from('gss_conversation_states')
    .select('*')
    .eq('account_id', args.accountId)
    .eq('contact_id', args.contactId)
    .maybeSingle();

  const existingState: GssConversationState | null = stateRow
    ? ({
        accountId: String(stateRow.account_id),
        contactId: String(stateRow.contact_id),
        conversationId: stateRow.conversation_id
          ? String(stateRow.conversation_id)
          : args.conversationId,
        preferredLanguage: stateRow.preferred_language,
        currentModule: stateRow.current_module,
        currentFlowNode: stateRow.current_flow_node,
        mode: stateRow.mode,
        campaignMember: Boolean(stateRow.campaign_member),
        lastTemplateWamid: stateRow.last_template_wamid,
        lastTemplateName: stateRow.last_template_name,
        applicationStatus: stateRow.application_status,
        examAppearanceStatus: stateRow.exam_appearance_status,
        applicationPaymentStatus: stateRow.application_payment_status ?? 'unknown',
        missedDeadline: stateRow.missed_deadline,
        reasonNotAppearing: stateRow.reason_not_appearing,
        applicationAssistanceRequired: Boolean(
          stateRow.application_assistance_required,
        ),
        applicationConfirmedAt: stateRow.application_confirmed_at,
        parentName: stateRow.parent_name,
        parentCity: stateRow.parent_city,
        preferredSchoolType: stateRow.preferred_school_type ?? 'unknown',
        shortlistedSchools: stateRow.shortlisted_schools ?? [],
        schoolAwareness: stateRow.school_awareness ?? 'unknown',
        initialGssInterest: stateRow.initial_gss_interest ?? 'unknown',
        currentGssInterest: stateRow.current_gss_interest ?? 'unknown',
        parentPriorities: stateRow.parent_priorities ?? [],
        primaryObjection: stateRow.primary_objection,
        secondaryObjection: stateRow.secondary_objection,
        effectiveSellingPoint: stateRow.effective_selling_point,
        examUpdatesConsent: stateRow.exam_updates_consent ?? 'unknown',
        examUpdatesConsentAt: stateRow.exam_updates_consent_at,
        schoolUpdatesConsent: stateRow.school_updates_consent ?? 'unknown',
        schoolUpdatesConsentAt: stateRow.school_updates_consent_at,
        reopeningUpdatesConsent: stateRow.reopening_updates_consent ?? 'unknown',
        callbackConsent: Boolean(stateRow.callback_consent),
        marketingOptInStatus: stateRow.marketing_opt_in_status ?? 'unknown',
        marketingOptInSource: stateRow.marketing_opt_in_source,
        marketingOptInAt: stateRow.marketing_opt_in_at,
        doNotContact: Boolean(stateRow.do_not_contact),
        leadCategory: stateRow.lead_category ?? 'unknown',
        leadScore: Number(stateRow.lead_score ?? 0),
        scoredActions: stateRow.scored_actions ?? [],
        admissionStage: stateRow.admission_stage ?? 'Database imported',
        callbackRequested: Boolean(stateRow.callback_requested),
        callbackDate: stateRow.callback_date,
        callbackTime: stateRow.callback_time,
        callbackStatus: stateRow.callback_status,
        assignedCounsellor: stateRow.assigned_counsellor,
        campusVisitRequested: Boolean(stateRow.campus_visit_requested),
        campusVisitStatus: stateRow.campus_visit_status,
        conversationSummary: stateRow.conversation_summary,
        unknownStreak: Number(stateRow.unknown_streak ?? 0),
        lastInboundWamid: stateRow.last_inbound_wamid,
        historyJson: Array.isArray(stateRow.history_json)
          ? stateRow.history_json
          : [],
        lastConversationAt: stateRow.last_conversation_at,
      } as GssConversationState)
    : null;

  if (
    !shouldRouteInboundToGss({
      state: existingState,
      text: args.contentText,
      payloadId: args.interactiveReplyId,
      contextTemplateName: args.contextTemplateName,
    })
  ) {
    return { handled: false };
  }

  // Voice notes guard (Phase 25: do not invent transcriptions)
  if (args.messageType === 'audio' && !args.contentText.trim()) {
    await engineSendText({
      accountId: args.accountId,
      userId: args.userId,
      conversationId: args.conversationId,
      contactId: args.contactId,
      text:
        existingState?.preferredLanguage === 'en'
          ? 'Thank you for your voice message! For accuracy, please send a brief text reply or tap one of the menu buttons.'
          : 'आपके वॉइस संदेश के लिए धन्यवाद! सटीक सहायता के लिए कृपया संक्षिप्त टेक्स्ट लिखें या नीचे दिए बटन चुनें।',
    });
    return { handled: true };
  }

  const [{ data: examRow }, { data: kbRows }, { data: mediaRows }, { data: flowCfg }] =
    await Promise.all([
      db
        .from('gss_exam_config')
        .select('*')
        .eq('account_id', args.accountId)
        .maybeSingle(),
      db
        .from('gss_knowledge_entries')
        .select('*')
        .eq('account_id', args.accountId),
      db
        .from('gss_media_assets')
        .select('*')
        .eq('workspace_id', args.accountId),
      db
        .from('gss_flow_configs')
        .select('bilingual_scripts')
        .eq('account_id', args.accountId)
        .maybeSingle(),
    ]);

  let aiConfig = null;
  try {
    aiConfig = await loadAiConfig(db, args.accountId, { requireActive: false });
  } catch {
    aiConfig = null;
  }

  // Check if any admin/agent counsellor is online in member_presence
  const { data: onlineMembers } = await db
    .from('member_presence')
    .select('user_id')
    .eq('account_id', args.accountId)
    .eq('status', 'online')
    .limit(1);

  const outcome = await processGssTurn({
    state:
      existingState ??
      createInitialGssState(args.accountId, args.contactId, args.conversationId),
    examConfig: mapExamConfigRow(
      args.accountId,
      (examRow as Record<string, unknown>) ?? null,
    ),
    knowledgeEntries: (kbRows ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      entryKey: String(r.entry_key),
      title: String(r.title),
      category: String(r.category),
      contentHi: String(r.content_hi),
      contentEn: String(r.content_en),
      sourceUrl: r.source_url ? String(r.source_url) : null,
      sourceDocument: r.source_document ? String(r.source_document) : null,
      approvalStatus: r.approval_status as GssKnowledgeEntry['approvalStatus'],
      verifiedAt: r.verified_at ? String(r.verified_at) : null,
      approvedBy: r.approved_by ? String(r.approved_by) : null,
      academicSession: String(r.academic_session),
      effectiveFrom: r.effective_from ? String(r.effective_from) : null,
      effectiveUntil: r.effective_until ? String(r.effective_until) : null,
    })),
    mediaAssets: (mediaRows ?? []).map((m: Record<string, unknown>) => ({
      assetId: String(m.asset_id),
      workspaceId: String(m.workspace_id),
      assetKey: String(m.asset_key),
      titleHi: String(m.title_hi),
      titleEn: String(m.title_en),
      assetType: m.asset_type as GssMediaAsset['assetType'],
      approvedUrl: m.approved_url ? String(m.approved_url) : null,
      mediaId: m.media_id ? String(m.media_id) : null,
      topic: String(m.topic),
      approvalStatus: m.approval_status as GssMediaAsset['approvalStatus'],
    })),
    scriptOverrides:
      (flowCfg?.bilingual_scripts as Record<string, { hi?: string; en?: string }>) ??
      undefined,
    text: args.contentText,
    payloadId: args.interactiveReplyId,
    inboundMessageId: args.inboundMessageId,
    conversationAiPaused: args.conversationAiPaused,
    counsellorAvailable: (onlineMembers?.length ?? 0) > 0,
    aiConfig,
  });

  // Create tasks BEFORE sending confirmation (never claim success if write fails!)
  if (outcome.taskToCreate) {
    const { error: taskErr } = await db.from('gss_tasks').insert({
      account_id: args.accountId,
      contact_id: args.contactId,
      conversation_id: args.conversationId,
      task_type: outcome.taskToCreate.taskType,
      status: 'pending',
      requested_date: outcome.taskToCreate.requestedDate ?? null,
      requested_time: outcome.taskToCreate.requestedTime ?? null,
      visitors_count: outcome.taskToCreate.visitorsCount ?? null,
      summary: outcome.taskToCreate.summary,
      metadata: outcome.taskToCreate.metadata ?? {},
    });

    if (taskErr) {
      outcome.outbound = [
        {
          kind: 'text',
          body:
            outcome.nextState.preferredLanguage === 'en'
              ? 'We could not register your request automatically right now. Please message or call our admissions desk directly.'
              : 'तकनीकी कारण से आपकी रिक्वेस्ट अभी दर्ज नहीं हो सकी। कृपया हमारे एडमिशन नंबर पर सीधे संपर्क करें।',
        },
      ];
    }
  }

  // Send outbound replies
  for (const msg of outcome.outbound) {
    try {
      if (msg.kind === 'buttons' && msg.buttons?.length) {
        await engineSendInteractiveButtons({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          bodyText: msg.body,
          headerText: msg.header,
          footerText: msg.footer,
          buttons: msg.buttons,
        });
      } else if (msg.kind === 'list' && msg.sections?.length) {
        await engineSendInteractiveList({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          bodyText: msg.body,
          buttonLabel: msg.buttonLabel ?? 'Select',
          sections: msg.sections,
        });
      } else if (msg.kind === 'media' && msg.mediaUrl) {
        await engineSendMedia({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          kind: msg.mediaType ?? 'document',
          link: msg.mediaUrl,
          caption: msg.body,
          filename: msg.filename,
        });
      } else {
        await engineSendText({
          accountId: args.accountId,
          userId: args.userId,
          conversationId: args.conversationId,
          contactId: args.contactId,
          text: msg.body,
        });
      }
    } catch (sendErr) {
      console.error(
        '[gss] failed sending outbound message to',
        maskPhoneForLog(args.contactPhone),
        sendErr instanceof Error ? sendErr.message : sendErr,
      );
    }
  }

  // Persist conversation state
  const s = outcome.nextState;
  await db.from('gss_conversation_states').upsert(
    {
      account_id: args.accountId,
      contact_id: args.contactId,
      conversation_id: args.conversationId,
      preferred_language: s.preferredLanguage,
      current_module: s.currentModule,
      current_flow_node: s.currentFlowNode,
      mode: s.mode,
      campaign_member: s.campaignMember,
      application_status: s.applicationStatus,
      exam_appearance_status: s.examAppearanceStatus,
      application_payment_status: s.applicationPaymentStatus,
      missed_deadline: s.missedDeadline,
      reason_not_appearing: s.reasonNotAppearing,
      application_assistance_required: s.applicationAssistanceRequired,
      application_confirmed_at: s.applicationConfirmedAt,
      parent_name: s.parentName,
      parent_city: s.parentCity,
      preferred_school_type: s.preferredSchoolType,
      shortlisted_schools: s.shortlistedSchools,
      school_awareness: s.schoolAwareness,
      initial_gss_interest: s.initialGssInterest,
      current_gss_interest: s.currentGssInterest,
      parent_priorities: s.parentPriorities,
      primary_objection: s.primaryObjection,
      secondary_objection: s.secondaryObjection,
      effective_selling_point: s.effectiveSellingPoint,
      exam_updates_consent: s.examUpdatesConsent,
      exam_updates_consent_at: s.examUpdatesConsentAt,
      school_updates_consent: s.schoolUpdatesConsent,
      school_updates_consent_at: s.schoolUpdatesConsentAt,
      reopening_updates_consent: s.reopeningUpdatesConsent,
      callback_consent: s.callbackConsent,
      marketing_opt_in_status: s.marketingOptInStatus,
      marketing_opt_in_source: s.marketingOptInSource,
      marketing_opt_in_at: s.marketingOptInAt,
      do_not_contact: s.doNotContact,
      lead_category: s.leadCategory,
      lead_score: s.leadScore,
      scored_actions: s.scoredActions,
      admission_stage: s.admissionStage,
      callback_requested: s.callbackRequested,
      callback_date: s.callbackDate,
      callback_time: s.callbackTime,
      callback_status: s.callbackStatus,
      assigned_counsellor: s.assignedCounsellor,
      campus_visit_requested: s.campusVisitRequested,
      campus_visit_status: s.campusVisitStatus,
      conversation_summary: s.conversationSummary,
      unknown_streak: s.unknownStreak,
      last_inbound_wamid: s.lastInboundWamid,
      history_json: s.historyJson,
      last_conversation_at: s.lastConversationAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'account_id,contact_id' },
  );

  // Sync native Custom Fields + Reconciled Tags + Opt-out Suppression + Human Handover
  await syncCrmSideEffects(db, {
    accountId: args.accountId,
    contactId: args.contactId,
    contactPhone: args.contactPhone,
    conversationId: args.conversationId,
    inboundMessageId: args.inboundMessageId,
    pipelineId: workspace.pipelineId,
    ownerUserId: args.userId,
    outcome,
  });

  // Record latency telemetry
  await db.from('gss_latency_events').insert({
    account_id: args.accountId,
    route_type: outcome.recordGlobalOptOut
      ? 'deterministic_optout'
      : outcome.usedLlm
        ? 'ai_reply'
        : 'deterministic_button',
    latency_ms: Date.now() - startedAt,
    provider_timed_out: Boolean(outcome.providerTimedOut),
  });

  return { handled: true };
}

async function syncCrmSideEffects(
  db: SupabaseClient,
  args: {
    accountId: string;
    contactId: string;
    contactPhone: string | null;
    conversationId: string;
    inboundMessageId: string;
    pipelineId: string | null;
    ownerUserId: string;
    outcome: Awaited<ReturnType<typeof processGssTurn>>;
  },
) {
  const { outcome } = args;
  const s = outcome.nextState;

  // 1) Custom fields upsert
  const { data: fields } = await db
    .from('custom_fields')
    .select('id, field_name')
    .eq('account_id', args.accountId);

  if (fields?.length) {
    const mapValues: Record<string, string | null> = {
      preferred_language: s.preferredLanguage,
      parent_name: s.parentName,
      parent_city: s.parentCity,
      application_status: s.applicationStatus,
      exam_appearance_status: s.examAppearanceStatus,
      application_payment_status: s.applicationPaymentStatus,
      missed_deadline:
        s.missedDeadline === null ? 'unknown' : String(s.missedDeadline),
      reason_not_appearing: s.reasonNotAppearing,
      application_assistance_required: String(s.applicationAssistanceRequired),
      application_confirmed_at: s.applicationConfirmedAt,
      preferred_school_type: s.preferredSchoolType,
      shortlisted_schools: s.shortlistedSchools.join(', '),
      school_awareness: s.schoolAwareness,
      initial_gss_interest: s.initialGssInterest,
      current_gss_interest: s.currentGssInterest,
      parent_priorities: s.parentPriorities.join(', '),
      primary_objection: s.primaryObjection,
      secondary_objection: s.secondaryObjection,
      effective_selling_point: s.effectiveSellingPoint,
      exam_updates_consent: s.examUpdatesConsent,
      exam_updates_consent_at: s.examUpdatesConsentAt,
      school_updates_consent: s.schoolUpdatesConsent,
      school_updates_consent_at: s.schoolUpdatesConsentAt,
      reopening_updates_consent: s.reopeningUpdatesConsent,
      callback_consent: String(s.callbackConsent),
      marketing_opt_in_status: s.marketingOptInStatus,
      marketing_opt_in_source: s.marketingOptInSource,
      marketing_opt_in_at: s.marketingOptInAt,
      do_not_contact: String(s.doNotContact),
      lead_category: s.leadCategory,
      lead_score: String(s.leadScore),
      admission_stage: s.admissionStage,
      callback_requested: String(s.callbackRequested),
      callback_date: s.callbackDate,
      callback_time: s.callbackTime,
      callback_status: s.callbackStatus,
      assigned_counsellor: s.assignedCounsellor,
      campus_visit_requested: String(s.campusVisitRequested),
      campus_visit_status: s.campusVisitStatus,
      conversation_summary: s.conversationSummary,
      last_conversation_at: s.lastConversationAt,
      current_flow_node: s.currentFlowNode,
    };

    const upserts = fields
      .filter((f: { field_name: string }) => mapValues[f.field_name] !== undefined && mapValues[f.field_name] !== null)
      .map((f: { id: string; field_name: string }) => ({
        contact_id: args.contactId,
        custom_field_id: f.id,
        value: String(mapValues[f.field_name]),
      }));

    if (upserts.length > 0) {
      await db
        .from('contact_custom_values')
        .upsert(upserts, { onConflict: 'contact_id,custom_field_id' });
    }
  }

  // 2) Mutually exclusive tag reconciliation
  if (outcome.addedTags.length > 0 || outcome.removedTags.length > 0) {
    const [{ data: accountTags }, { data: currentJoin }] = await Promise.all([
      db
        .from('tags')
        .select('id, name')
        .eq('account_id', args.accountId),
      db
        .from('contact_tags')
        .select('tag_id, tags!inner(name)')
        .eq('contact_id', args.contactId),
    ]);

    const nameToId = new Map<string, string>(
      (accountTags ?? []).map((t: { id: string; name: string }) => [t.name, t.id]),
    );
    const currentNames = (currentJoin ?? [])
      .map((r: Record<string, unknown>) => {
        const tagObj = r.tags as { name?: string } | null;
        return tagObj?.name ?? '';
      })
      .filter(Boolean);

    const diff = reconcileTags(currentNames, outcome.addedTags, outcome.removedTags);
    for (const remName of diff.removed) {
      const remId = nameToId.get(remName);
      if (remId) {
        await db
          .from('contact_tags')
          .delete()
          .eq('contact_id', args.contactId)
          .eq('tag_id', remId);
      }
    }
    const addRows = diff.added
      .map((name) => nameToId.get(name))
      .filter((id): id is string => Boolean(id))
      .map((tagId) => ({ contact_id: args.contactId, tag_id: tagId }));
    if (addRows.length > 0) {
      await db
        .from('contact_tags')
        .upsert(addRows, { onConflict: 'contact_id,tag_id', ignoreDuplicates: true });
    }
    if (diff.transitions.length > 0) {
      await db.from('gss_activity_logs').insert(
        diff.transitions.map((tr) => ({
          account_id: args.accountId,
          contact_id: args.contactId,
          event_type: 'tag_transition',
          previous_value: tr.previous,
          new_value: tr.next,
        })),
      );
    }
  }

  // 3) Consent audit & Opt-out suppression
  if (outcome.consentEvents.length > 0) {
    await db.from('gss_consent_events').insert(
      outcome.consentEvents.map((ce) => ({
        account_id: args.accountId,
        contact_id: args.contactId,
        scope: ce.scope,
        consent_value: ce.value,
        source_message_id: args.inboundMessageId,
      })),
    );
  }
  if (outcome.recordGlobalOptOut || outcome.recordWrongNumber) {
    const e164 = normalizeIndianPhoneE164(args.contactPhone ?? '');
    if (e164) {
      await db.from('gss_opt_out_suppressions').upsert(
        {
          account_id: args.accountId,
          phone_e164: e164,
          reason: outcome.recordWrongNumber ? 'wrong_number' : 'opt_out',
          source_message_id: args.inboundMessageId,
        },
        { onConflict: 'account_id,phone_e164' },
      );
    }
    // Cancel pending campaign jobs
    await db
      .from('gss_campaign_queue')
      .update({ status: 'skipped_opt_out', updated_at: new Date().toISOString() })
      .eq('account_id', args.accountId)
      .eq('contact_id', args.contactId)
      .eq('status', 'queued');
  }

  // 4) Sync native Deal / Pipeline stage (never auto-set Admission confirmed)
  if (args.pipelineId && s.admissionStage !== 'Admission confirmed') {
    const { data: targetStage } = await db
      .from('pipeline_stages')
      .select('id')
      .eq('pipeline_id', args.pipelineId)
      .eq('name', s.admissionStage)
      .maybeSingle();

    if (targetStage?.id) {
      const { data: existingDeal } = await db
        .from('deals')
        .select('id')
        .eq('account_id', args.accountId)
        .eq('pipeline_id', args.pipelineId)
        .eq('contact_id', args.contactId)
        .maybeSingle();

      if (existingDeal?.id) {
        await db
          .from('deals')
          .update({
            stage_id: targetStage.id,
            notes: s.conversationSummary,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingDeal.id);
      } else {
        await db.from('deals').insert({
          account_id: args.accountId,
          user_id: args.ownerUserId,
          pipeline_id: args.pipelineId,
          stage_id: targetStage.id,
          contact_id: args.contactId,
          conversation_id: args.conversationId,
          title: `AISSEE 2027 Inquiry`,
          value: 0,
          currency: 'INR',
          notes: s.conversationSummary,
          status: 'active',
        });
      }
    }
  }

  // 5) Human handover pause + summary
  if (outcome.handoffToHuman) {
    await db
      .from('conversations')
      .update({
        ai_paused: outcome.handoffToHuman.pauseAi,
        ai_handoff_summary: outcome.handoffToHuman.summary,
      })
      .eq('id', args.conversationId);
  }
}

export async function getGssDashboardSnapshot(
  db: SupabaseClient,
  accountId: string,
) {
  const [
    { data: ws },
    { data: examConfig },
    { data: states },
    { data: kbEntries },
    { data: mediaAssets },
    { data: tasks },
    { data: campaigns },
    { data: latencies },
    { data: suppressions },
    { data: templateRows },
  ] = await Promise.all([
    db.from('gss_workspaces').select('*').eq('account_id', accountId).maybeSingle(),
    db.from('gss_exam_config').select('*').eq('account_id', accountId).maybeSingle(),
    db.from('gss_conversation_states').select('*').eq('account_id', accountId),
    db.from('gss_knowledge_entries').select('*').eq('account_id', accountId),
    db.from('gss_media_assets').select('*').eq('workspace_id', accountId),
    db
      .from('gss_tasks')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(50),
    db
      .from('gss_campaigns')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false }),
    db
      .from('gss_latency_events')
      .select('latency_ms, route_type')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(500),
    db
      .from('gss_opt_out_suppressions')
      .select('id', { count: 'exact', head: true })
      .eq('account_id', accountId),
    db
      .from('message_templates')
      .select('id, name, status, meta_template_id, submission_error, rejection_reason')
      .eq('account_id', accountId)
      .in('name', [
        GSS_INITIAL_TEMPLATE_NAME,
        GSS_INITIAL_TEMPLATE_TWO_BUTTON_FALLBACK.name,
      ]),
  ]);

  const rows = (states ?? []) as Array<Record<string, unknown>>;
  const countWhere = (fn: (r: Record<string, unknown>) => boolean) =>
    rows.filter(fn).length;

  const sortedLatencies = (latencies ?? [])
    .map((l: { latency_ms: number }) => Number(l.latency_ms))
    .sort((a, b) => a - b);
  const percentile = (p: number) =>
    sortedLatencies.length === 0
      ? 0
      : sortedLatencies[
          Math.min(
            sortedLatencies.length - 1,
            Math.floor(sortedLatencies.length * p),
          )
        ];

  const primaryCampaign = campaigns?.[0] as Record<string, unknown> | undefined;
  const prelaunch = (primaryCampaign?.prelaunch_report ?? {}) as Record<string, unknown>;

  return {
    workspace: ws ? mapWorkspaceRow(ws as Record<string, unknown>) : null,
    examConfig: mapExamConfigRow(
      accountId,
      (examConfig as Record<string, unknown>) ?? null,
    ),
    metrics: {
      totalImportedContacts: Number(prelaunch.totalContacts ?? rows.length),
      eligibleContacts: Number(prelaunch.eligibleContacts ?? 0),
      uniqueRespondingParents: rows.length,
      submittedApplications: countWhere((r) => r.application_status === 'submitted'),
      confirmedExamParticipation: countWhere(
        (r) => r.exam_appearance_status === 'confirmed_by_parent',
      ),
      notSubmittedApplications: countWhere(
        (r) => r.application_status === 'not_submitted',
      ),
      incompleteApplications: countWhere(
        (r) =>
          r.application_status === 'incomplete' ||
          r.application_status === 'payment_pending',
      ),
      missedDeadlines: countWhere((r) => r.missed_deadline === true),
      unknownApplicationStatus: countWhere(
        (r) => r.application_status === 'unknown',
      ),
      hindiResponses: countWhere(
        (r) =>
          r.preferred_language === 'hi' || r.preferred_language === 'hinglish',
      ),
      englishResponses: countWhere((r) => r.preferred_language === 'en'),
      interestedInGss: countWhere((r) => r.current_gss_interest === 'interested'),
      preferringTraditionalSainik: countWhere(
        (r) => r.preferred_school_type === 'old_sainik_only',
      ),
      consideringNewSainik: countWhere(
        (r) => r.preferred_school_type === 'new_sainik_considering',
      ),
      convertedAfterCounselling: countWhere(
        (r) =>
          r.initial_gss_interest !== 'interested' &&
          r.current_gss_interest === 'interested',
      ),
      examUpdateSubscribers: countWhere(
        (r) => r.exam_updates_consent === 'granted',
      ),
      schoolUpdateSubscribers: countWhere(
        (r) => r.school_updates_consent === 'granted',
      ),
      callbacksRequested: countWhere((r) => Boolean(r.callback_requested)),
      campusVisitsRequested: countWhere((r) =>
        Boolean(r.campus_visit_requested),
      ),
      confirmedAdmissions: countWhere(
        (r) => r.admission_stage === 'Admission confirmed',
      ),
      optOuts: countWhere((r) => Boolean(r.do_not_contact)) || (suppressions?.length ?? 0),
      hotLeads: countWhere((r) => r.lead_category === 'hot'),
      warmLeads: countWhere((r) => r.lead_category === 'warm'),
      potentialLeads: countWhere((r) => r.lead_category === 'potential'),
      p50LatencyMs: percentile(0.5),
      p95LatencyMs: percentile(0.95),
      p99LatencyMs: percentile(0.99),
    },
    applicants: rows,
    knowledgeEntries: kbEntries ?? [],
    mediaAssets: mediaAssets ?? [],
    tasks: tasks ?? [],
    campaigns: campaigns ?? [],
    templates: templateRows ?? [],
  };
}
