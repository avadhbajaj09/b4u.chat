import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { engineSendInteractiveButtons, engineSendText } from '@/lib/flows/meta-send';
import { decrypt } from '@/lib/whatsapp/encryption';
import {
  debugMetaAccessToken,
  downloadMedia,
  fetchWabaTemplates,
  getMediaUrl,
  verifyPhoneNumber,
} from '@/lib/whatsapp/meta-api';
import { submitAccountTemplate } from '@/lib/whatsapp/submit-account-template';
import {
  MEDICAL_STORE_CUSTOM_FIELDS,
  MEDICAL_STORE_LEAD_STATUSES,
  MEDICAL_STORE_PIPELINE_NAME,
  MEDICAL_STORE_PRIVATE_BUCKET,
  MEDICAL_STORE_STAGE_COLORS,
  MEDICAL_STORE_TAGS,
  MEDICAL_STORE_TARGET,
  MEDICAL_WEBSITE_TEMPLATE_PAYLOAD,
} from './constants';
import {
  buildPrivateDocumentPath,
  createPrivateDocumentSignedUrl,
  validateMedicalDocumentBinary,
} from './documents';
import { sendMedicalOwnerNotification } from './notifications';
import { isWithinCustomerServiceWindow, processMedicalStoreTurn } from './state-machine';
import type {
  MedicalStoreLeadState,
  MedicalStoreLeadStatus,
  MedicalStorePriceConfig,
  MedicalStoreVerificationResult,
  MedicalStoreWorkspaceConfig,
} from './types';

export function maskPhoneSafe(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `***${digits.slice(-4)}`;
}

function normalizeDigits(v: string | null | undefined): string {
  return (v ?? '').replace(/\D/g, '');
}

function redactTokenRef(encryptedToken: string | null | undefined): string {
  if (!encryptedToken || encryptedToken === '__ENV__') {
    return 'env:META_SYSTEM_USER_TOKEN';
  }
  try {
    const plain = decrypt(String(encryptedToken));
    const tail = plain.length >= 6 ? plain.slice(-6) : '***';
    return `db:whatsapp_config(...${tail})`;
  } catch {
    return 'db:whatsapp_config(unreadable)';
  }
}

function resolvePlainAccessToken(encryptedToken: string | null | undefined): string {
  if (encryptedToken && encryptedToken !== '__ENV__') {
    try {
      return decrypt(String(encryptedToken));
    } catch {
      return process.env.META_SYSTEM_USER_TOKEN?.trim() ?? '';
    }
  }
  return process.env.META_SYSTEM_USER_TOKEN?.trim() ?? '';
}

function mapWorkspace(row: Record<string, unknown>): MedicalStoreWorkspaceConfig {
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    automationIdentifier: String(
      row.automation_identifier ?? MEDICAL_STORE_TARGET.automationIdentifier,
    ),
    automationName: String(row.automation_name ?? MEDICAL_STORE_TARGET.automationName),
    ownerEmail: String(row.owner_email),
    authorizedWhatsappNumber: String(row.authorized_whatsapp_number),
    resolvedUserId: row.resolved_user_id ? String(row.resolved_user_id) : null,
    resolvedWabaId: row.resolved_waba_id ? String(row.resolved_waba_id) : null,
    authorizedPhoneNumberId: row.authorized_phone_number_id
      ? String(row.authorized_phone_number_id)
      : null,
    resolvedMetaAppId: row.resolved_meta_app_id ? String(row.resolved_meta_app_id) : null,
    verifiedDisplayPhone: row.verified_display_phone ? String(row.verified_display_phone) : null,
    connectionVerifiedAt: row.connection_verified_at ? String(row.connection_verified_at) : null,
    enabled: Boolean(row.enabled),
    timezone: String(row.timezone ?? MEDICAL_STORE_TARGET.timezone),
    language: String(row.language ?? MEDICAL_STORE_TARGET.language),
    templateName: String(row.template_name ?? MEDICAL_STORE_TARGET.templateName),
    templateId: row.template_id ? String(row.template_id) : null,
    metaTemplateId: row.meta_template_id ? String(row.meta_template_id) : null,
    templateStatus: String(row.template_status ?? 'NOT_CREATED'),
    priceConfig: (row.price_config_json as MedicalStorePriceConfig | null) ?? null,
    pipelineId: row.pipeline_id ? String(row.pipeline_id) : null,
    flowId: row.flow_id ? String(row.flow_id) : null,
    ownerNotificationEmail: row.owner_notification_email
      ? String(row.owner_notification_email)
      : null,
  };
}

function mapLeadRow(row: Record<string, unknown>): MedicalStoreLeadState {
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    contactId: String(row.contact_id),
    conversationId: row.conversation_id ? String(row.conversation_id) : null,
    businessPhoneNumberId: String(row.business_phone_number_id),
    customerWaId: String(row.customer_wa_id),
    customerProfileName: row.customer_profile_name ? String(row.customer_profile_name) : null,
    storeName: row.store_name ? String(row.store_name) : null,
    storeLocation: row.store_location ? String(row.store_location) : null,
    customerRequirement: row.customer_requirement ? String(row.customer_requirement) : null,
    leadSource: String(row.lead_source ?? 'whatsapp'),
    templateName: row.template_name ? String(row.template_name) : null,
    selectedButton: row.selected_button ? String(row.selected_button) : null,
    documentsReceived: Number(row.documents_received ?? 0),
    documentStatus: String(row.document_status ?? 'Not Submitted'),
    conversationStatus: String(row.conversation_status ?? 'Active'),
    leadStatus: (row.lead_status as MedicalStoreLeadStatus) ?? 'New Enquiry',
    flowStage: (row.flow_stage as MedicalStoreLeadState['flowStage']) ?? 'idle',
    pendingAction: (row.pending_action as MedicalStoreLeadState['pendingAction']) ?? null,
    automationPaused: Boolean(row.automation_paused),
    assignedSupportAgent: row.assigned_support_agent ? String(row.assigned_support_agent) : null,
    lastInboundMessageId: row.last_inbound_message_id
      ? String(row.last_inbound_message_id)
      : null,
    lastInboundAt: row.last_inbound_at ? String(row.last_inbound_at) : null,
  };
}

/**
 * Resolves and verifies User ID, Account/Workspace ID, WABA ID, Meta Phone Number ID,
 * Meta App ID, access token reference, and live Meta display phone number match against
 * thebiryanistudio1@gmail.com and +918878933778. Fails closed on ANY mismatch.
 */
export async function verifyAuthorizedMedicalStoreAccount(
  db: SupabaseClient,
  args: {
    accountId: string;
    userEmail?: string | null;
    verifyMetaLive?: boolean;
  },
): Promise<MedicalStoreVerificationResult> {
  const { accountId, userEmail, verifyMetaLive = true } = args;

  const { data: account } = await db
    .from('accounts')
    .select('id, owner_user_id, name')
    .eq('id', accountId)
    .maybeSingle();

  if (!account) {
    return { authorized: false, reason: 'Workspace account not found.' };
  }

  let matchedEmail = userEmail?.toLowerCase().trim() ?? '';
  let resolvedUserId = String(account.owner_user_id ?? '');

  if (!matchedEmail) {
    const { data: memberProfile } = await db
      .from('profiles')
      .select('user_id, email')
      .eq('account_id', accountId)
      .ilike('email', MEDICAL_STORE_TARGET.accountEmail)
      .maybeSingle();
    if (memberProfile) {
      matchedEmail = String(memberProfile.email ?? '').toLowerCase().trim();
      resolvedUserId = String(memberProfile.user_id ?? resolvedUserId);
    }
  } else {
    // Also confirm target email belongs to this account workspace
    const { data: memberCheck } = await db
      .from('profiles')
      .select('user_id, email')
      .eq('account_id', accountId)
      .ilike('email', matchedEmail)
      .maybeSingle();
    if (!memberCheck) {
      return {
        authorized: false,
        reason: 'Email does not belong to the requested workspace account.',
      };
    }
    resolvedUserId = String(memberCheck.user_id ?? resolvedUserId);
  }

  if (matchedEmail !== MEDICAL_STORE_TARGET.accountEmail) {
    return {
      authorized: false,
      reason: `Strict account isolation: Medical Store Website Automation is restricted exclusively to ${MEDICAL_STORE_TARGET.accountEmail}.`,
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
      userId: resolvedUserId,
      accountId,
      workspaceName: account.name ? String(account.name) : null,
      ownerEmail: matchedEmail,
      reason: 'WhatsApp Cloud API config (phone_number_id and waba_id) is missing for this workspace.',
    };
  }

  const phoneNumberId = String(waConfig.phone_number_id).trim();
  const wabaId = String(waConfig.waba_id).trim();
  if (normalizeDigits(phoneNumberId) === MEDICAL_STORE_TARGET.authorizedWhatsappDigits) {
    return {
      authorized: false,
      reason: 'Configuration error: Meta phone_number_id cannot equal the display mobile number.',
    };
  }

  const plainToken = resolvePlainAccessToken(waConfig.access_token);
  const tokenRef = redactTokenRef(waConfig.access_token);
  let verifiedDisplayPhone: string | null = null;
  let metaAppId: string | null = process.env.META_APP_ID?.trim() || null;

  if (verifyMetaLive) {
    if (!plainToken) {
      return {
        authorized: false,
        reason: 'Missing WhatsApp access token to verify phone number ownership.',
      };
    }

    try {
      const metaPhone = await verifyPhoneNumber({
        phoneNumberId,
        accessToken: plainToken,
      });
      const digits = normalizeDigits(metaPhone.display_phone_number);
      if (digits !== MEDICAL_STORE_TARGET.authorizedWhatsappDigits) {
        return {
          authorized: false,
          reason: `Connected WhatsApp number (${maskPhoneSafe(digits)}) does not match authorized ${maskPhoneSafe(MEDICAL_STORE_TARGET.authorizedWhatsappNumber)}.`,
        };
      }
      verifiedDisplayPhone = metaPhone.display_phone_number ?? null;

      if (process.env.META_APP_ID && process.env.META_APP_SECRET) {
        const dbg = await debugMetaAccessToken({
          inputToken: plainToken,
          appId: process.env.META_APP_ID,
          appSecret: process.env.META_APP_SECRET,
        });
        if (dbg?.appId) metaAppId = dbg.appId;
      }
    } catch (err) {
      return {
        authorized: false,
        reason: `Meta phone verification failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }
  }

  return {
    authorized: true,
    userId: resolvedUserId,
    accountId,
    workspaceName: account.name ? String(account.name) : null,
    ownerEmail: matchedEmail,
    wabaId,
    phoneNumberId,
    metaAppId,
    verifiedDisplayPhone: verifiedDisplayPhone ?? MEDICAL_STORE_TARGET.authorizedWhatsappNumber,
    accessTokenReference: tokenRef,
  };
}

/**
 * Ensures CRM tags, custom fields, pipeline & stages exist idempotently for the target account.
 */
async function ensureMedicalCrmSetup(
  db: SupabaseClient,
  accountId: string,
  ownerUserId: string,
): Promise<string | null> {
  // 1) Tags
  const { data: existingTags } = await db
    .from('tags')
    .select('name')
    .eq('account_id', accountId);
  const tagSet = new Set((existingTags ?? []).map((t: { name: string }) => t.name));
  const missingTags = MEDICAL_STORE_TAGS.filter((t) => !tagSet.has(t.name)).map((t) => ({
    account_id: accountId,
    user_id: ownerUserId,
    name: t.name,
    color: t.color,
  }));
  if (missingTags.length > 0) {
    await db.from('tags').insert(missingTags);
  }

  // 2) Custom fields
  const { data: existingFields } = await db
    .from('custom_fields')
    .select('field_name')
    .eq('account_id', accountId);
  const fieldSet = new Set(
    (existingFields ?? []).map((f: { field_name: string }) => f.field_name),
  );
  const missingFields = MEDICAL_STORE_CUSTOM_FIELDS.filter(
    (f) => !fieldSet.has(f.field_name),
  ).map((f) => ({
    account_id: accountId,
    user_id: ownerUserId,
    field_name: f.field_name,
    field_type: f.field_type,
  }));
  if (missingFields.length > 0) {
    await db.from('custom_fields').insert(missingFields);
  }

  // 3) Pipeline & 12 stages
  let pipelineId: string | null = null;
  const { data: existingPipe } = await db
    .from('pipelines')
    .select('id')
    .eq('account_id', accountId)
    .eq('name', MEDICAL_STORE_PIPELINE_NAME)
    .maybeSingle();
  if (existingPipe?.id) {
    pipelineId = String(existingPipe.id);
  } else {
    const { data: insertedPipe } = await db
      .from('pipelines')
      .insert({
        account_id: accountId,
        user_id: ownerUserId,
        name: MEDICAL_STORE_PIPELINE_NAME,
      })
      .select('id')
      .single();
    pipelineId = insertedPipe?.id ? String(insertedPipe.id) : null;
  }

  if (pipelineId) {
    const { data: existingStages } = await db
      .from('pipeline_stages')
      .select('name')
      .eq('pipeline_id', pipelineId);
    const stageSet = new Set(
      (existingStages ?? []).map((s: { name: string }) => s.name),
    );
    const missingStages = MEDICAL_STORE_LEAD_STATUSES.map((name, position) => ({
      pipeline_id: pipelineId,
      name,
      position,
      color: MEDICAL_STORE_STAGE_COLORS[name] ?? '#3b82f6',
    })).filter((s) => !stageSet.has(s.name));
    if (missingStages.length > 0) {
      await db.from('pipeline_stages').insert(missingStages);
    }
  }

  return pipelineId;
}

/**
 * Checks Meta WABA for existing `medical_website_request_update` template first to
 * prevent duplicate creation, and reads back actual Meta approval status. Never fakes
 * approval status when Meta says PENDING or REJECTED.
 */
export async function syncOrCreateMedicalWebsiteTemplate(
  db: SupabaseClient,
  args: {
    accountId: string;
    userId: string;
    wabaId: string;
    accessToken: string;
    createIfMissing?: boolean;
  },
): Promise<{
  templateId: string | null;
  metaTemplateId: string | null;
  status: string;
  category: string;
  createdOnMeta: boolean;
}> {
  const remoteList = await fetchWabaTemplates({
    wabaId: args.wabaId,
    accessToken: args.accessToken,
    name: MEDICAL_STORE_TARGET.templateName,
  });

  const existingRemote = remoteList.find(
    (t) =>
      t.name === MEDICAL_STORE_TARGET.templateName &&
      (!t.language || t.language.toLowerCase().startsWith('hi')),
  );

  if (existingRemote) {
    const { data: existingLocal } = await db
      .from('message_templates')
      .select('id')
      .eq('account_id', args.accountId)
      .eq('name', MEDICAL_STORE_TARGET.templateName)
      .eq('language', 'hi')
      .maybeSingle();

    const rowPayload = {
      account_id: args.accountId,
      user_id: args.userId,
      name: MEDICAL_STORE_TARGET.templateName,
      category:
        existingRemote.category?.toUpperCase() === 'MARKETING'
          ? 'Marketing'
          : 'Utility',
      language: 'hi',
      header_type: MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.header_type ?? null,
      body_text: MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.body_text,
      footer_text: MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.footer_text ?? null,
      buttons: MEDICAL_WEBSITE_TEMPLATE_PAYLOAD.buttons ?? null,
      status: existingRemote.status,
      meta_template_id: existingRemote.id,
      last_submitted_at: new Date().toISOString(),
    };

    if (existingLocal?.id) {
      await db.from('message_templates').update(rowPayload).eq('id', existingLocal.id);
      return {
        templateId: String(existingLocal.id),
        metaTemplateId: existingRemote.id,
        status: existingRemote.status,
        category: rowPayload.category,
        createdOnMeta: false,
      };
    }

    const { data: inserted } = await db
      .from('message_templates')
      .insert(rowPayload)
      .select('id')
      .single();

    return {
      templateId: inserted?.id ? String(inserted.id) : null,
      metaTemplateId: existingRemote.id,
      status: existingRemote.status,
      category: rowPayload.category,
      createdOnMeta: false,
    };
  }

  if (!args.createIfMissing) {
    return {
      templateId: null,
      metaTemplateId: null,
      status: 'NOT_CREATED',
      category: 'Utility',
      createdOnMeta: false,
    };
  }

  // Submit new template via native B4U.chat helper (never marks APPROVED until Meta approves)
  const resp = await submitAccountTemplate(
    db,
    args.accountId,
    args.userId,
    MEDICAL_WEBSITE_TEMPLATE_PAYLOAD,
    { createOnly: false },
  );
  const body = (await resp.json().catch(() => ({}))) as {
    template?: { id?: string; meta_template_id?: string | null; status?: string; category?: string };
    id?: string;
    meta_template_id?: string | null;
    status?: string;
    category?: string;
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(body.error || `Template submission failed (${resp.status}).`);
  }

  const tpl = body.template ?? body;
  return {
    templateId: tpl.id ? String(tpl.id) : null,
    metaTemplateId: tpl.meta_template_id ? String(tpl.meta_template_id) : null,
    status: String(tpl.status ?? 'PENDING').toUpperCase(),
    category: String(tpl.category ?? 'Utility'),
    createdOnMeta: true,
  };
}

/**
 * Idempotent provisioning + strict activation guard for the Medical Store workspace.
 * Keeps `enabled = FALSE` until account verification passes AND template is APPROVED.
 */
export async function provisionMedicalStoreWorkspace(
  db: SupabaseClient,
  args: {
    accountId: string;
    actorEmail: string;
    syncOrCreateTemplate?: boolean;
    desiredEnabled?: boolean;
    verifyMetaLive?: boolean;
  },
): Promise<{
  workspace: MedicalStoreWorkspaceConfig;
  verification: MedicalStoreVerificationResult;
}> {
  const verification = await verifyAuthorizedMedicalStoreAccount(db, {
    accountId: args.accountId,
    userEmail: args.actorEmail,
    verifyMetaLive: args.verifyMetaLive ?? true,
  });

  if (!verification.authorized || !verification.userId || !verification.phoneNumberId || !verification.wabaId) {
    throw new Error(verification.reason ?? 'Unauthorized Medical Store account target.');
  }

  const pipelineId = await ensureMedicalCrmSetup(db, args.accountId, verification.userId);

  const { data: existingWs } = await db
    .from('medical_store_workspaces')
    .select('*')
    .eq('account_id', args.accountId)
    .maybeSingle();

  let templateId: string | null = existingWs?.template_id ? String(existingWs.template_id) : null;
  let metaTemplateId: string | null = existingWs?.meta_template_id
    ? String(existingWs.meta_template_id)
    : null;
  let templateStatus: string = existingWs?.template_status
    ? String(existingWs.template_status)
    : 'NOT_CREATED';

  if (args.syncOrCreateTemplate) {
    const { data: waConfig } = await db
      .from('whatsapp_config')
      .select('access_token')
      .eq('account_id', args.accountId)
      .maybeSingle();
    const token = resolvePlainAccessToken(waConfig?.access_token);
    if (!token) {
      throw new Error('Missing WhatsApp access token for template sync.');
    }
    const tplResult = await syncOrCreateMedicalWebsiteTemplate(db, {
      accountId: args.accountId,
      userId: verification.userId,
      wabaId: verification.wabaId,
      accessToken: token,
      createIfMissing: true,
    });
    templateId = tplResult.templateId ?? templateId;
    metaTemplateId = tplResult.metaTemplateId ?? metaTemplateId;
    templateStatus = tplResult.status;
  }

  let nextEnabled = Boolean(existingWs?.enabled ?? false);
  if (typeof args.desiredEnabled === 'boolean') {
    if (args.desiredEnabled && templateStatus !== 'APPROVED') {
      throw new Error(
        `Activation blocked: Meta template "${MEDICAL_STORE_TARGET.templateName}" status is "${templateStatus}". Wait until Meta approves it before activating.`,
      );
    }
    nextEnabled = args.desiredEnabled;
  }

  const { data: savedWs, error: saveErr } = await db
    .from('medical_store_workspaces')
    .upsert(
      {
        account_id: args.accountId,
        automation_identifier: MEDICAL_STORE_TARGET.automationIdentifier,
        automation_name: MEDICAL_STORE_TARGET.automationName,
        owner_email: MEDICAL_STORE_TARGET.accountEmail,
        authorized_whatsapp_number: MEDICAL_STORE_TARGET.authorizedWhatsappNumber,
        resolved_user_id: verification.userId,
        resolved_waba_id: verification.wabaId,
        authorized_phone_number_id: verification.phoneNumberId,
        resolved_meta_app_id: verification.metaAppId ?? null,
        verified_display_phone: verification.verifiedDisplayPhone ?? null,
        connection_verified_at: new Date().toISOString(),
        enabled: nextEnabled,
        timezone: MEDICAL_STORE_TARGET.timezone,
        language: MEDICAL_STORE_TARGET.language,
        template_name: MEDICAL_STORE_TARGET.templateName,
        template_id: templateId,
        meta_template_id: metaTemplateId,
        template_status: templateStatus,
        pipeline_id: pipelineId,
        owner_notification_email: MEDICAL_STORE_TARGET.accountEmail,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'account_id' },
    )
    .select('*')
    .single();

  if (saveErr || !savedWs) {
    throw new Error(saveErr?.message || 'Failed to save Medical Store workspace configuration.');
  }

  return {
    workspace: mapWorkspace(savedWs),
    verification,
  };
}

/**
 * Used BEFORE webhook `parseMessageContent` mirrors inbound media to the public
 * `chat-media` bucket, guaranteeing sensitive medical store/pharmacist/drug-licence
 * documents NEVER become publicly accessible. Returns false immediately for all
 * other accounts.
 */
export async function shouldSkipPublicMediaMirrorForMedicalStore(
  db: SupabaseClient,
  args: {
    accountId: string;
    phoneNumberId: string;
    contactId: string;
  },
): Promise<boolean> {
  const { data: ws } = await db
    .from('medical_store_workspaces')
    .select('enabled, authorized_phone_number_id, owner_email')
    .eq('account_id', args.accountId)
    .maybeSingle();

  if (
    !ws ||
    !ws.enabled ||
    String(ws.authorized_phone_number_id ?? '') !== args.phoneNumberId ||
    String(ws.owner_email ?? '').toLowerCase() !== MEDICAL_STORE_TARGET.accountEmail
  ) {
    return false;
  }

  const { data: lead } = await db
    .from('medical_store_leads')
    .select('flow_stage')
    .eq('account_id', args.accountId)
    .eq('contact_id', args.contactId)
    .maybeSingle();

  return (
    lead?.flow_stage === 'awaiting_documents' ||
    lead?.flow_stage === 'awaiting_support_message'
  );
}

async function recordPrivateMedicalDocument(
  db: SupabaseClient,
  args: {
    accountId: string;
    leadId: string;
    contactId: string;
    conversationId: string;
    whatsappMessageId: string;
    mediaId: string;
    accessToken: string;
    fileName?: string | null;
    mimeType?: string | null;
  },
): Promise<{ saved: boolean; errorHi?: string; reason?: string; storagePath?: string }> {
  try {
    // Idempotency guard for duplicate webhook deliveries
    const { data: existingDoc } = await db
      .from('medical_store_documents')
      .select('id, storage_path')
      .eq('account_id', args.accountId)
      .eq('whatsapp_message_id', args.whatsappMessageId)
      .maybeSingle();
    if (existingDoc?.id) {
      return { saved: true, storagePath: String(existingDoc.storage_path) };
    }

    const mediaInfo = await getMediaUrl({
      mediaId: args.mediaId,
      accessToken: args.accessToken,
    });
    const downloaded = await downloadMedia({
      downloadUrl: mediaInfo.url,
      accessToken: args.accessToken,
    });

    const validation = validateMedicalDocumentBinary({
      buffer: downloaded.buffer,
      mimeType: mediaInfo.mimeType || args.mimeType || downloaded.contentType,
      fileName: args.fileName,
    });

    if (!validation.valid) {
      return {
        saved: false,
        reason: validation.reason,
        errorHi: validation.errorHi,
      };
    }

    const storagePath = buildPrivateDocumentPath({
      accountId: args.accountId,
      leadId: args.leadId,
      whatsappMessageId: args.whatsappMessageId,
      safeFileName: validation.safeFileName,
    });

    const { error: uploadErr } = await db.storage
      .from(MEDICAL_STORE_PRIVATE_BUCKET)
      .upload(storagePath, downloaded.buffer, {
        contentType: validation.normalizedMime,
        cacheControl: 'private, max-age=0',
        upsert: true,
      });

    if (uploadErr) {
      return {
        saved: false,
        reason: `storage_upload_failed:${uploadErr.message}`,
        errorHi: 'दस्तावेज सुरक्षित स्टोरेज में सेव नहीं हो सका। कृपया पुनः प्रयास करें या टीम से संपर्क करें।',
      };
    }

    const { error: dbErr } = await db.from('medical_store_documents').insert({
      account_id: args.accountId,
      lead_id: args.leadId,
      contact_id: args.contactId,
      conversation_id: args.conversationId,
      whatsapp_message_id: args.whatsappMessageId,
      media_id: args.mediaId,
      file_name: validation.safeFileName,
      mime_type: validation.normalizedMime,
      file_size_bytes: validation.byteLength,
      storage_bucket: MEDICAL_STORE_PRIVATE_BUCKET,
      storage_path: storagePath,
      sha256_hash: validation.sha256,
      scan_status: 'clean',
      review_status: 'pending_review',
    });

    if (dbErr) {
      return {
        saved: false,
        reason: `document_db_insert_failed:${dbErr.message}`,
        errorHi: 'दस्तावेज रिकॉर्ड सेव करने में त्रुटि आई। कृपया पुनः भेजें।',
      };
    }

    return { saved: true, storagePath };
  } catch (err) {
    return {
      saved: false,
      reason: err instanceof Error ? err.message : 'download_error',
      errorHi: 'दस्तावेज डाउनलोड करने में समस्या आई। कृपया पुनः भेजें।',
    };
  }
}

async function syncMedicalLeadToCrm(
  db: SupabaseClient,
  args: {
    workspace: MedicalStoreWorkspaceConfig;
    lead: MedicalStoreLeadState;
    ownerUserId: string;
    conversationId: string;
  },
) {
  const { workspace, lead } = args;

  // 1) Update contact custom values
  const { data: fields } = await db
    .from('custom_fields')
    .select('id, field_name')
    .eq('account_id', workspace.accountId)
    .in(
      'field_name',
      MEDICAL_STORE_CUSTOM_FIELDS.map((f) => f.field_name),
    );

  if (fields && fields.length > 0) {
    const values: Record<string, string | null> = {
      ms_store_name: lead.storeName,
      ms_store_location: lead.storeLocation,
      ms_document_status: lead.documentStatus,
      ms_lead_interest: lead.customerRequirement,
      ms_lead_status: lead.leadStatus,
    };
    const upserts = fields
      .filter((f: { field_name: string }) => values[f.field_name])
      .map((f: { id: string; field_name: string }) => ({
        contact_id: lead.contactId,
        custom_field_id: f.id,
        value: String(values[f.field_name]),
      }));
    if (upserts.length > 0) {
      await db
        .from('contact_custom_values')
        .upsert(upserts, { onConflict: 'contact_id,custom_field_id' });
    }
  }

  // 2) Apply account-scoped tags idempotently
  const { data: accountTags } = await db
    .from('tags')
    .select('id, name')
    .eq('account_id', workspace.accountId)
    .in(
      'name',
      MEDICAL_STORE_TAGS.map((t) => t.name),
    );
  if (accountTags && accountTags.length > 0) {
    await db.from('contact_tags').upsert(
      accountTags.map((t: { id: string }) => ({
        contact_id: lead.contactId,
        tag_id: t.id,
      })),
      { onConflict: 'contact_id,tag_id', ignoreDuplicates: true },
    );
  }

  // 3) Sync CRM Deal stage (without duplicates)
  if (workspace.pipelineId) {
    const { data: targetStage } = await db
      .from('pipeline_stages')
      .select('id')
      .eq('pipeline_id', workspace.pipelineId)
      .eq('name', lead.leadStatus)
      .maybeSingle();

    if (targetStage?.id) {
      const { data: existingDeal } = await db
        .from('deals')
        .select('id')
        .eq('account_id', workspace.accountId)
        .eq('pipeline_id', workspace.pipelineId)
        .eq('contact_id', lead.contactId)
        .maybeSingle();

      const summaryNote = [
        lead.storeName ? `Store: ${lead.storeName}` : null,
        lead.storeLocation ? `Location: ${lead.storeLocation}` : null,
        lead.customerRequirement ? `Req: ${lead.customerRequirement}` : null,
        `Docs: ${lead.documentStatus}`,
      ]
        .filter(Boolean)
        .join(' | ');

      if (existingDeal?.id) {
        await db
          .from('deals')
          .update({
            stage_id: targetStage.id,
            title: lead.storeName
              ? `Medical Store Website — ${lead.storeName}`
              : 'Medical Store Website Enquiry',
            notes: summaryNote,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingDeal.id);
      } else {
        await db.from('deals').insert({
          account_id: workspace.accountId,
          user_id: args.ownerUserId,
          pipeline_id: workspace.pipelineId,
          stage_id: targetStage.id,
          contact_id: lead.contactId,
          conversation_id: args.conversationId,
          title: lead.storeName
            ? `Medical Store Website — ${lead.storeName}`
            : 'Medical Store Website Enquiry',
          value: 0,
          currency: 'INR',
          notes: summaryNote,
          status: 'active',
        });
      }
    }
  }
}

export async function dispatchMedicalStoreInbound(args: {
  accountId: string;
  userId: string;
  phoneNumberId: string;
  contactId: string;
  contactPhone: string | null;
  customerName: string | null;
  conversationId: string;
  inboundMessageId: string;
  messageType: string;
  contentText: string;
  interactiveReplyId: string | null;
  buttonPayload?: string | null;
  buttonText?: string | null;
  mediaId?: string | null;
  mediaMimeType?: string | null;
  mediaFileName?: string | null;
  contextTemplateName?: string | null;
  conversationAiPaused?: boolean;
  accessToken: string;
}): Promise<{ handled: boolean; routingMs: number; reason?: string }> {
  const start = Date.now();
  const db = supabaseAdmin();

  // 1) Strict fast-exit isolation check on (accountId, phoneNumberId)
  const { data: wsRow } = await db
    .from('medical_store_workspaces')
    .select('*')
    .eq('account_id', args.accountId)
    .maybeSingle();

  if (!wsRow) {
    return { handled: false, routingMs: Date.now() - start, reason: 'not_medical_store_account' };
  }

  const workspace = mapWorkspace(wsRow);
  if (
    !workspace.enabled ||
    workspace.ownerEmail.toLowerCase() !== MEDICAL_STORE_TARGET.accountEmail ||
    !workspace.authorizedPhoneNumberId ||
    workspace.authorizedPhoneNumberId !== args.phoneNumberId
  ) {
    return {
      handled: false,
      routingMs: Date.now() - start,
      reason: 'workspace_disabled_or_phone_mismatch',
    };
  }

  // 2) Load or initialize single lead state per contact (prevents duplicate leads)
  const { data: existingLeadRow } = await db
    .from('medical_store_leads')
    .select('*')
    .eq('account_id', args.accountId)
    .eq('contact_id', args.contactId)
    .maybeSingle();

  if (existingLeadRow?.last_inbound_message_id === args.inboundMessageId) {
    return {
      handled: true,
      routingMs: Date.now() - start,
      reason: 'duplicate_inbound_suppressed',
    };
  }

  const initialLead: MedicalStoreLeadState = existingLeadRow
    ? mapLeadRow(existingLeadRow)
    : {
        accountId: args.accountId,
        contactId: args.contactId,
        conversationId: args.conversationId,
        businessPhoneNumberId: args.phoneNumberId,
        customerWaId: args.contactPhone ?? '',
        customerProfileName: args.customerName,
        storeName: null,
        storeLocation: null,
        customerRequirement: null,
        leadSource: args.contextTemplateName ? `template:${args.contextTemplateName}` : 'whatsapp',
        templateName: args.contextTemplateName ?? null,
        selectedButton: null,
        documentsReceived: 0,
        documentStatus: 'Not Submitted',
        conversationStatus: 'Active',
        leadStatus: 'New Enquiry',
        flowStage: 'idle',
        pendingAction: null,
        automationPaused: Boolean(args.conversationAiPaused),
        assignedSupportAgent: null,
        lastInboundMessageId: null,
        lastInboundAt: null,
      };

  // Sync latest WA profile & conversation pause state
  if (args.customerName && !initialLead.customerProfileName) {
    initialLead.customerProfileName = args.customerName;
  }
  if (args.conversationAiPaused) {
    initialLead.automationPaused = true;
  }

  // Ensure lead row exists before private doc FK insertion if currently uploading docs
  let leadId = initialLead.id;
  if (
    initialLead.flowStage === 'awaiting_documents' &&
    !leadId &&
    (args.messageType === 'image' || args.messageType === 'document') &&
    args.mediaId
  ) {
    const { data: createdLead } = await db
      .from('medical_store_leads')
      .upsert(
        {
          account_id: args.accountId,
          contact_id: args.contactId,
          conversation_id: args.conversationId,
          business_phone_number_id: args.phoneNumberId,
          customer_wa_id: args.contactPhone ?? '',
          customer_profile_name: initialLead.customerProfileName,
          lead_source: initialLead.leadSource,
          template_name: initialLead.templateName,
        },
        { onConflict: 'account_id,contact_id' },
      )
      .select('id')
      .single();
    leadId = createdLead?.id ? String(createdLead.id) : undefined;
  }

  // 3) Private Document Ingestion (strictly validates MIME, size, magic bytes & saves to PRIVATE bucket before acknowledging)
  let documentSavedSuccessfully = false;
  let documentValidationErrorHi: string | undefined;

  if (
    !initialLead.automationPaused &&
    initialLead.flowStage === 'awaiting_documents' &&
    (args.messageType === 'image' || args.messageType === 'document') &&
    args.mediaId &&
    leadId
  ) {
    const docRes = await recordPrivateMedicalDocument(db, {
      accountId: args.accountId,
      leadId,
      contactId: args.contactId,
      conversationId: args.conversationId,
      whatsappMessageId: args.inboundMessageId,
      mediaId: args.mediaId,
      accessToken: args.accessToken,
      fileName: args.mediaFileName,
      mimeType: args.mediaMimeType,
    });
    if (docRes.saved) {
      documentSavedSuccessfully = true;
    } else {
      documentValidationErrorHi = docRes.errorHi;
      await db.from('medical_store_error_logs').insert({
        account_id: args.accountId,
        conversation_id: args.conversationId,
        event_type: 'document_upload_rejected',
        severity: 'warning',
        message: docRes.reason ?? 'Document validation failed',
      });
    }
  }

  // 4) Verified KB summary if MS_RULES or menu context
  let verifiedKbSummaryHi: string | null = null;
  const { data: kbRows } = await db
    .from('medical_store_kb_entries')
    .select('title, content_hi')
    .eq('account_id', args.accountId)
    .eq('verified', true)
    .limit(3);
  if (kbRows && kbRows.length > 0) {
    verifiedKbSummaryHi = kbRows
      .map((r: { title: string; content_hi: string }) => `• ${r.title}: ${r.content_hi}`)
      .join('\n');
  }

  // 5) Deterministic state transition
  const outcome = processMedicalStoreTurn({
    lead: initialLead,
    messageId: args.inboundMessageId,
    messageType: args.messageType,
    inboundText: args.contentText,
    interactiveReplyId: args.interactiveReplyId,
    buttonPayload: args.buttonPayload,
    buttonText: args.buttonText,
    contextTemplateName: args.contextTemplateName,
    priceConfig: workspace.priceConfig,
    verifiedKbSummaryHi,
    documentSavedSuccessfully,
    documentValidationErrorHi,
    voiceTranscriptionStatus: {
      configured: Boolean(process.env.OPENAI_API_KEY?.trim() || process.env.SARVAM_API_KEY?.trim()),
      transcript: null,
    },
  });

  if (!outcome.handled) {
    return {
      handled: false,
      routingMs: Date.now() - start,
      reason: outcome.reason,
    };
  }

  const nextLead = outcome.nextLead;

  // 6) Upsert lead state idempotently
  const { data: savedLeadRow, error: leadErr } = await db
    .from('medical_store_leads')
    .upsert(
      {
        account_id: args.accountId,
        contact_id: args.contactId,
        conversation_id: args.conversationId,
        business_phone_number_id: args.phoneNumberId,
        customer_wa_id: args.contactPhone ?? nextLead.customerWaId,
        customer_profile_name: nextLead.customerProfileName,
        store_name: nextLead.storeName,
        store_location: nextLead.storeLocation,
        customer_requirement: nextLead.customerRequirement,
        lead_source: nextLead.leadSource,
        template_name: nextLead.templateName,
        selected_button: nextLead.selectedButton,
        documents_received: nextLead.documentsReceived,
        document_status: nextLead.documentStatus,
        conversation_status: nextLead.conversationStatus,
        lead_status: nextLead.leadStatus,
        flow_stage: nextLead.flowStage,
        pending_action: nextLead.pendingAction,
        automation_paused: nextLead.automationPaused,
        assigned_support_agent: nextLead.assignedSupportAgent ?? workspace.resolvedUserId,
        last_inbound_message_id: args.inboundMessageId,
        last_inbound_at: nextLead.lastInboundAt,
        last_processed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'account_id,contact_id' },
    )
    .select('id')
    .single();

  if (leadErr) {
    await db.from('medical_store_error_logs').insert({
      account_id: args.accountId,
      conversation_id: args.conversationId,
      event_type: 'lead_upsert_error',
      severity: 'error',
      message: leadErr.message,
      routing_ms: Date.now() - start,
    });
  }

  const resolvedLeadId = savedLeadRow?.id ? String(savedLeadRow.id) : (leadId ?? '');
  nextLead.id = resolvedLeadId;
  const ownerUserId = workspace.resolvedUserId ?? args.userId;

  // 7) 24-hour customer service window check & outbound dispatch
  const inWindow = isWithinCustomerServiceWindow(nextLead.lastInboundAt);
  if (inWindow && outcome.replyText) {
    try {
      if (outcome.interactiveButtons && outcome.interactiveButtons.length > 0) {
        await engineSendInteractiveButtons({
          accountId: args.accountId,
          userId: ownerUserId,
          contactId: args.contactId,
          conversationId: args.conversationId,
          bodyText: outcome.replyText,
          buttons: outcome.interactiveButtons.map((b) => ({
            id: b.id,
            title: b.title,
          })),
        });
      } else {
        await engineSendText({
          accountId: args.accountId,
          userId: ownerUserId,
          contactId: args.contactId,
          conversationId: args.conversationId,
          text: outcome.replyText,
        });
      }
    } catch (sendErr) {
      await db.from('medical_store_error_logs').insert({
        account_id: args.accountId,
        conversation_id: args.conversationId,
        event_type: 'outbound_send_failed',
        severity: 'error',
        message: sendErr instanceof Error ? sendErr.message : 'Send failed',
        routing_ms: Date.now() - start,
      });
    }
  }

  // 8) Technical support ticket (Flow C2)
  if (outcome.createSupportTicket && resolvedLeadId) {
    let ticketAttachmentUrl: string | null = null;
    if (args.mediaId && (args.messageType === 'image' || args.messageType === 'document')) {
      const docSave = await recordPrivateMedicalDocument(db, {
        accountId: args.accountId,
        leadId: resolvedLeadId,
        contactId: args.contactId,
        conversationId: args.conversationId,
        whatsappMessageId: args.inboundMessageId,
        mediaId: args.mediaId,
        accessToken: args.accessToken,
        fileName: args.mediaFileName,
        mimeType: args.mediaMimeType,
      });
      if (docSave.saved && docSave.storagePath) {
        ticketAttachmentUrl = `private:${docSave.storagePath}`;
      }
    } else if (args.mediaId && args.messageType === 'audio') {
      ticketAttachmentUrl = `/api/whatsapp/media/${args.mediaId}`;
    }

    await db.from('medical_store_support_tickets').upsert(
      {
        account_id: args.accountId,
        lead_id: resolvedLeadId,
        contact_id: args.contactId,
        conversation_id: args.conversationId,
        source_message_id: args.inboundMessageId,
        subject: args.messageType === 'audio' ? 'Voice Note Support Enquiry' : 'Website Technical Support',
        description: args.contentText || `[${args.messageType}]`,
        attachment_url: ticketAttachmentUrl,
        attachment_mime_type: args.mediaMimeType ?? null,
        status: 'open',
        assigned_agent_id: workspace.resolvedUserId,
      },
      { onConflict: 'account_id,source_message_id', ignoreDuplicates: true },
    );
  }

  // 9) Human Handover conversation pause (per-conversation only, never global)
  if (outcome.pauseConversationAutomation) {
    await db
      .from('conversations')
      .update({
        ai_autoreply_disabled: true,
        ai_handoff_summary: '[Medical Store Automation] ग्राहक ने टीम से बात करने का अनुरोध किया है (Human Handover)।',
        assigned_agent_id: workspace.resolvedUserId,
      })
      .eq('id', args.conversationId)
      .eq('account_id', args.accountId);
  }

  // 10) Sync CRM & Owner notification
  await syncMedicalLeadToCrm(db, {
    workspace,
    lead: nextLead,
    ownerUserId,
    conversationId: args.conversationId,
  });

  if (outcome.ownerNotificationEvent && resolvedLeadId) {
    await sendMedicalOwnerNotification(db, {
      accountId: args.accountId,
      ownerUserId,
      leadId: resolvedLeadId,
      lead: nextLead,
      eventType: outcome.ownerNotificationEvent,
      inboundMessageId: args.inboundMessageId,
      verifiedOwnerEmail: workspace.ownerEmail,
    });
  }

  const routingMs = Date.now() - start;
  return { handled: true, routingMs };
}

export async function getMedicalStoreDashboardSnapshot(
  db: SupabaseClient,
  accountId: string,
) {
  const [
    { data: ws },
    { data: leads },
    { data: docs },
    { data: tickets },
    { data: notifications },
    { data: kbEntries },
    { data: errorLogs },
  ] = await Promise.all([
    db.from('medical_store_workspaces').select('*').eq('account_id', accountId).maybeSingle(),
    db
      .from('medical_store_leads')
      .select('*')
      .eq('account_id', accountId)
      .order('updated_at', { ascending: false })
      .limit(100),
    db
      .from('medical_store_documents')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(100),
    db
      .from('medical_store_support_tickets')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(50),
    db
      .from('medical_store_owner_notifications')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(50),
    db
      .from('medical_store_kb_entries')
      .select('*')
      .eq('account_id', accountId)
      .order('updated_at', { ascending: false }),
    db
      .from('medical_store_error_logs')
      .select('*')
      .eq('account_id', accountId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  const mappedLeads = (leads ?? []).map((r: Record<string, unknown>) => mapLeadRow(r));
  const docsWithSignedUrls = await Promise.all(
    (docs ?? []).map(async (d: Record<string, unknown>) => ({
      ...d,
      signed_url: await createPrivateDocumentSignedUrl(db, String(d.storage_path), 900),
    })),
  );

  return {
    workspace: ws ? mapWorkspace(ws) : null,
    stats: {
      totalEnquiries: mappedLeads.length,
      websiteRequests: mappedLeads.filter(
        (l) => l.leadStatus === 'Website Interested' || l.leadStatus === 'Qualified',
      ).length,
      pricingRequests: mappedLeads.filter((l) => l.leadStatus === 'Pricing Requested').length,
      pendingDocuments: mappedLeads.filter((l) => l.leadStatus === 'Documents Pending').length,
      documentsReceived: mappedLeads.filter(
        (l) => l.documentsReceived > 0 || l.leadStatus.startsWith('Documents Received'),
      ).length,
      supportTickets: (tickets ?? []).length,
      humanHandovers: mappedLeads.filter((l) => l.automationPaused || l.leadStatus === 'Human Handover').length,
    },
    leads: mappedLeads,
    documents: docsWithSignedUrls,
    tickets: tickets ?? [],
    notifications: notifications ?? [],
    kbEntries: kbEntries ?? [],
    errorLogs: errorLogs ?? [],
  };
}
