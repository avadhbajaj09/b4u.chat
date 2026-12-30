import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { decrypt } from '@/lib/whatsapp/encryption';
import { triggerSmbAppDataSync, MetaApiError } from '@/lib/whatsapp/meta-api';
import {
  explainCoexistenceError,
  isWithinSmbSyncWindow,
  type SmbAppDataSyncType,
} from '@/lib/whatsapp/coexistence';

export const dynamic = 'force-dynamic';

/**
 * POST /api/whatsapp/coexistence/sync
 *
 * Manually triggers Meta's one-time Coexistence `smb_app_data` sync calls
 * (`smb_app_state_sync` and/or `history`) within the 24-hour onboarding window.
 * Strictly tenant-scoped; never exposes tokens in responses or logs.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle();

  const accountId = profile?.account_id;
  if (!accountId) {
    return NextResponse.json({ error: 'No account linked to profile' }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    sync_type?: SmbAppDataSyncType;
  };
  const syncType = body.sync_type;
  if (syncType !== 'smb_app_state_sync' && syncType !== 'history') {
    return NextResponse.json(
      { error: "sync_type must be 'smb_app_state_sync' or 'history'" },
      { status: 400 },
    );
  }

  const { data: config, error: cfgErr } = await supabaseAdmin()
    .from('whatsapp_config')
    .select(
      'phone_number_id, access_token, connection_mode, is_on_biz_app, connected_at, smb_sync_deadline_at',
    )
    .eq('account_id', accountId)
    .maybeSingle();

  if (cfgErr || !config) {
    return NextResponse.json(
      { error: 'WhatsApp configuration not found for this account.' },
      { status: 404 },
    );
  }

  if (config.connection_mode !== 'coexistence' && !config.is_on_biz_app) {
    return NextResponse.json(
      {
        error:
          'Coexistence sync is only available for numbers connected via WhatsApp Business App Coexistence.',
      },
      { status: 400 },
    );
  }

  const windowAnchor = config.smb_sync_deadline_at || config.connected_at;
  if (
    windowAnchor &&
    !isWithinSmbSyncWindow(windowAnchor, {
      isDeadline: Boolean(config.smb_sync_deadline_at),
    })
  ) {
    const guide = explainCoexistenceError(131000, 'only available to whatsapp business app');
    return NextResponse.json(
      {
        error: 'The 24-hour Coexistence sync window has expired for this onboarding session.',
        troubleshooting: guide,
      },
      { status: 400 },
    );
  }

  let accessToken: string;
  try {
    accessToken = decrypt(config.access_token);
  } catch {
    return NextResponse.json(
      { error: 'Stored access token could not be decrypted. Reconnect WhatsApp first.' },
      { status: 400 },
    );
  }

  const nowIso = new Date().toISOString();
  try {
    const result = await triggerSmbAppDataSync({
      phoneNumberId: config.phone_number_id,
      accessToken,
      syncType,
    });

    await supabaseAdmin()
      .from('whatsapp_config')
      .update({
        ...(syncType === 'smb_app_state_sync'
          ? { contacts_sync_status: 'requested' }
          : { history_sync_status: 'requested' }),
        coexistence_status: 'syncing',
        smb_sync_requested_at: nowIso,
        coexistence_error: null,
        updated_at: nowIso,
      })
      .eq('account_id', accountId);

    await supabaseAdmin()
      .from('whatsapp_coexistence_events')
      .upsert(
        {
          account_id: accountId,
          event_key: `smb_sync_req:${syncType}:${result.requestId ?? nowIso}`,
          event_type: 'smb_sync_request',
          payload_summary: {
            sync_type: syncType,
            request_id: result.requestId,
          },
          status: 'processed',
        },
        { onConflict: 'account_id,event_key', ignoreDuplicates: true },
      );

    return NextResponse.json({
      success: true,
      sync_type: syncType,
      request_id: result.requestId,
    });
  } catch (err) {
    const metaErr = err instanceof MetaApiError ? err : null;
    const msg = metaErr?.message ?? (err instanceof Error ? err.message : 'Sync failed');
    const guide = explainCoexistenceError(metaErr?.code, msg);

    await supabaseAdmin()
      .from('whatsapp_config')
      .update({
        ...(syncType === 'smb_app_state_sync'
          ? { contacts_sync_status: 'failed' }
          : { history_sync_status: 'failed' }),
        coexistence_error: msg,
        updated_at: nowIso,
      })
      .eq('account_id', accountId);

    return NextResponse.json(
      {
        error: msg,
        meta: metaErr
          ? {
              code: metaErr.code,
              subcode: metaErr.subcode,
              fbtrace_id: metaErr.fbtraceId,
            }
          : null,
        troubleshooting: guide,
      },
      { status: 502 },
    );
  }
}
