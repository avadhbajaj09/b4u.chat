import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/account';
import { encrypt } from '@/lib/whatsapp/encryption';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import { exchangeMetaUserCode, MetaGraphError } from '@/lib/meta-suite/graph';
import { getMetaApp, grantCookieOptions, OAUTH_GRANT, OAUTH_STATE } from '@/lib/meta-suite/oauth';

export async function GET(request: Request) {
  const origin = getCanonicalProductionOrigin();
  const params = new URL(request.url).searchParams;
  const code = params.get('code');
  const jar = await cookies();
  const rawState = jar.get(OAUTH_STATE)?.value;
  jar.delete(OAUTH_STATE);
  if (!code || !rawState) {
    return NextResponse.redirect(new URL('/social?error=Meta+sign-in+was+not+completed', origin));
  }

  try {
    const ctx = await requireRole('admin');
    const state = JSON.parse(rawState);
    if (state.nonce !== params.get('state') || state.accountId !== ctx.accountId || state.userId !== ctx.userId) {
      return NextResponse.redirect(new URL('/social?error=Meta+sign-in+expired', origin));
    }
    const app = getMetaApp();
    const token = await exchangeMetaUserCode({
      appId: app.id, appSecret: app.secret, code,
      redirectUri: `${origin}/api/meta/oauth/callback`,
    });
    const response = NextResponse.redirect(new URL('/social?select=meta', origin));
    response.cookies.set(OAUTH_GRANT, encrypt(JSON.stringify({
      userId: ctx.userId, accountId: ctx.accountId, token,
      includeAds: state.includeAds, expiresAt: Date.now() + 600_000,
    })), grantCookieOptions);
    return response;
  } catch (error) {
    const message = error instanceof MetaGraphError ? error.message : 'Could not complete Meta sign-in';
    return NextResponse.redirect(new URL(`/social?error=${encodeURIComponent(message)}`, origin));
  }
}
