import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { GSS_ACCOUNT_TARGET } from '@/lib/gss/constants';
import { provisionGssWorkspace } from '@/lib/gss/runtime';

export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('admin');
  } catch (err) {
    return toErrorResponse(err);
  }

  const db = supabaseAdmin();
  const { data: userProfile } = await db
    .from('profiles')
    .select('email')
    .eq('user_id', ctx.userId)
    .maybeSingle();

  const email = String(userProfile?.email ?? '').toLowerCase().trim();
  if (email !== GSS_ACCOUNT_TARGET.accountEmail) {
    return NextResponse.json(
      {
        error: `Forbidden: GSS provisioning is strictly restricted to ${GSS_ACCOUNT_TARGET.accountEmail}.`,
      },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    submitTemplateToMeta?: boolean;
    verifyMetaLive?: boolean;
  };

  try {
    const result = await provisionGssWorkspace(db, {
      accountId: ctx.accountId,
      actorUserId: ctx.userId,
      actorEmail: email,
      submitTemplateToMeta: Boolean(body.submitTemplateToMeta),
      verifyMetaLive: body.verifyMetaLive !== false,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Provisioning failed' },
      { status: 400 },
    );
  }
}
