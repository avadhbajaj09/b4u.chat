import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireRole, UnauthorizedError } from '@/lib/auth/account';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import { buildMetaSuiteOAuthUrl } from '@/lib/meta-suite/social';
import { getMetaApp, getMetaLoginConfiguration, grantCookieOptions, OAUTH_GRANT, OAUTH_STATE } from '@/lib/meta-suite/oauth';

export async function GET(request: Request) {
  const origin = getCanonicalProductionOrigin();
  try {
    const ctx = await requireRole('admin');
    const app = getMetaApp();
    if (!app.id || !app.secret) {
      return NextResponse.redirect(new URL('/social?error=Meta+server+credentials+are+missing', origin));
    }
    const nonce = randomBytes(24).toString('hex');
    const includeAds = new URL(request.url).searchParams.get('ads') !== 'false';
    const authUrl = buildMetaSuiteOAuthUrl({
      appId: app.id,
      redirectUri: `${origin}/api/meta/oauth/callback`,
      state: nonce,
      includeAds,
      configurationId: getMetaLoginConfiguration(app.id, includeAds),
    });
    const response = NextResponse.redirect(authUrl);
    response.cookies.delete(OAUTH_GRANT);
    response.cookies.set(OAUTH_STATE, JSON.stringify({
      nonce, userId: ctx.userId, accountId: ctx.accountId, includeAds,
    }), grantCookieOptions);
    return response;
  } catch (error) {
    const path = error instanceof UnauthorizedError ? '/login?next=/social' : '/social?error=An+admin+must+connect+Meta';
    return NextResponse.redirect(new URL(path, origin));
  }
}
