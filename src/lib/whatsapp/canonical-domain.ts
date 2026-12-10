export const CANONICAL_PRODUCTION_HOST = 'b4u.chat';
export const CANONICAL_PRODUCTION_ORIGIN = `https://${CANONICAL_PRODUCTION_HOST}`;
export const CANONICAL_WEBHOOK_PATH = '/api/whatsapp/webhook';
export const CANONICAL_WEBHOOK_URL = `${CANONICAL_PRODUCTION_ORIGIN}${CANONICAL_WEBHOOK_PATH}`;
export const CANONICAL_OAUTH_CALLBACK_URL = `${CANONICAL_PRODUCTION_ORIGIN}/api/whatsapp/oauth/callback`;

/**
 * Normalize an origin/URL string so `www.b4u.chat` collapses to the canonical
 * apex origin `https://b4u.chat` and any trailing slash is removed.
 */
export function getCanonicalProductionOrigin(envOrOrigin?: string | null): string {
  const raw = (
    envOrOrigin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    CANONICAL_PRODUCTION_ORIGIN
  ).trim();
  try {
    const parsed = new URL(raw);
    const host =
      parsed.hostname.toLowerCase() === `www.${CANONICAL_PRODUCTION_HOST}`
        ? CANONICAL_PRODUCTION_HOST
        : parsed.hostname.toLowerCase();
    const protocol = host.endsWith(CANONICAL_PRODUCTION_HOST) ? 'https:' : parsed.protocol;
    const portPart = parsed.port ? `:${parsed.port}` : '';
    return `${protocol}//${host}${portPart}`;
  } catch {
    return CANONICAL_PRODUCTION_ORIGIN;
  }
}

export function getCanonicalProductionHost(envOrOrigin?: string | null): string {
  try {
    return new URL(getCanonicalProductionOrigin(envOrOrigin)).hostname.toLowerCase();
  } catch {
    return CANONICAL_PRODUCTION_HOST;
  }
}

export function getCanonicalWebhookUrl(envOrOrigin?: string | null): string {
  return `${getCanonicalProductionOrigin(envOrOrigin)}${CANONICAL_WEBHOOK_PATH}`;
}

export function getCanonicalOAuthCallbackUrl(envOrOrigin?: string | null): string {
  return `${getCanonicalProductionOrigin(envOrOrigin)}/api/whatsapp/oauth/callback`;
}

/**
 * Extract the normalized client-facing hostname (port stripped, lowercased)
 * from proxy headers first, falling back to `request.nextUrl.hostname`.
 */
export function extractRequestHostname(request: {
  headers: Pick<Headers, 'get'>;
  nextUrl?: { hostname?: string };
}): string {
  const forwarded = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const hostHeader = request.headers.get('host')?.trim();
  const rawHost = forwarded || hostHeader || request.nextUrl?.hostname || '';
  return rawHost.split(':')[0].trim().toLowerCase();
}

/**
 * True only for navigational GET/HEAD browser traffic hitting `www.b4u.chat`
 * outside `/api/*` and `/.well-known/*`. Webhook POST/GET requests on `www.`
 * are never redirected so request bodies and Meta delivery remain intact.
 */
export function isWwwCanonicalRedirectCandidate(args: {
  hostname: string;
  pathname: string;
  method: string;
}): boolean {
  const { hostname, pathname, method } = args;
  if (hostname !== `www.${CANONICAL_PRODUCTION_HOST}`) return false;
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/.well-known/')
  ) {
    return false;
  }
  const upperMethod = method.toUpperCase();
  return upperMethod === 'GET' || upperMethod === 'HEAD';
}

/**
 * Matches only `https://www.<expectedHost>/api/whatsapp/webhook` so an older
 * cached UI tab sending `www.` is stripped back to App Default rather than
 * bouncing the admin with a 400 error.
 */
export function isWwwMirrorWebhookUri(
  uri: string | null | undefined,
  expectedHost: string = CANONICAL_PRODUCTION_HOST,
): boolean {
  if (!uri || !uri.trim()) return false;
  try {
    const parsed = new URL(uri.trim());
    const cleanExpected = expectedHost.toLowerCase().replace(/^www\./, '');
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === `www.${cleanExpected}` &&
      parsed.pathname === CANONICAL_WEBHOOK_PATH
    );
  } catch {
    return false;
  }
}

/**
 * Strict check used on Meta Level 1 phone overrides and Level 2 WABA overrides.
 * Only an empty override (inherit App Default) or the exact canonical
 * `https://<expectedHost>/api/whatsapp/webhook` URL (no `www.`, no `http://`,
 * no trailing `/`) is considered clean.
 */
export function isCanonicalWebhookUri(
  uri: string | null | undefined,
  expectedHost: string = CANONICAL_PRODUCTION_HOST,
): boolean {
  if (!uri || !uri.trim()) return false;
  try {
    const parsed = new URL(uri.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === expectedHost.toLowerCase() &&
      parsed.pathname === CANONICAL_WEBHOOK_PATH
    );
  } catch {
    return false;
  }
}
