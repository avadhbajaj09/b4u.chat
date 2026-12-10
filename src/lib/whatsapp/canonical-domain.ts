export const CANONICAL_PRODUCTION_HOST = 'b4u.chat';
export const CANONICAL_WEBHOOK_PATH = '/api/whatsapp/webhook';
export const CANONICAL_WEBHOOK_URL = `https://${CANONICAL_PRODUCTION_HOST}${CANONICAL_WEBHOOK_PATH}`;

/**
 * Normalize an origin/URL string so `www.b4u.chat` collapses to the canonical
 * apex origin `https://b4u.chat` and any trailing slash is removed.
 */
export function getCanonicalProductionOrigin(envOrOrigin?: string | null): string {
  const raw = (
    envOrOrigin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    `https://${CANONICAL_PRODUCTION_HOST}`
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
    return `https://${CANONICAL_PRODUCTION_HOST}`;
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
