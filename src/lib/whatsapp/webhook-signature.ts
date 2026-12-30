import crypto from 'node:crypto'

/**
 * Verify the HMAC-SHA256 signature Meta attaches to webhook POSTs.
 *
 * Meta signs the raw request body with your App Secret and sends the
 * result in the `x-hub-signature-256: sha256=<hex>` header. Without
 * verification, anyone who knows our webhook URL can POST fabricated
 * status updates and drift broadcast counts arbitrarily.
 *
 * Reference:
 *   https://developers.facebook.com/docs/graph-api/webhooks/getting-started#verify-payloads
 *
 * Contract:
 *   `META_APP_SECRET` is **required**. If it's missing we fail closed —
 *   every request is rejected until the operator configures the
 *   secret. A previous version fell open with a warning log, which is
 *   unsafe for a public template: anyone who forgets the env var would
 *   be running a fully spoofable webhook.
 *
 *   It may hold **several** secrets separated by commas (issue #500).
 *   Each Meta App signs with its own secret, so one deployment that
 *   receives webhooks from WABAs living under different Meta Apps needs
 *   to accept any of them. A request is valid when its signature
 *   matches ANY configured secret; each candidate is compared in
 *   constant time. See docs/multi-waba.md.
 */

/**
 * Split `META_APP_SECRET` into its candidate secrets: comma-separated,
 * whitespace trimmed, empties dropped. Exported for tests and for
 * anything else that wants to know how many apps are configured.
 */
export function parseAppSecrets(raw: string | undefined): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

function signatureMatches(
  rawBody: string | Buffer,
  signatureHeader: string,
  secret: string,
): boolean {
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', secret).update(rawBody).digest('hex')

  const a = Buffer.from(signatureHeader)
  const b = Buffer.from(expected)
  // Bail if lengths differ — timingSafeEqual throws otherwise.
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export type SignatureFailureReason =
  | 'no_app_secret_configured'
  | 'missing_header'
  | 'invalid_header_format'
  | 'hmac_mismatch'

export type SignatureCheckResult =
  | { valid: true; matchedSecretIndex: number; secretCount: number }
  | { valid: false; reason: SignatureFailureReason; secretCount: number }

export function verifyMetaWebhookSignatureDetailed(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  configuredSecrets = process.env.META_APP_SECRET,
): SignatureCheckResult {
  const secrets = parseAppSecrets(configuredSecrets)
  if (secrets.length === 0) {
    console.error(
      '[webhook] META_APP_SECRET is not set — rejecting request. ' +
        'Configure the env var (Meta → App Settings → Basic → App Secret) ' +
        'to enable signature verification.',
    )
    return { valid: false, reason: 'no_app_secret_configured', secretCount: 0 }
  }

  if (!signatureHeader) {
    return { valid: false, reason: 'missing_header', secretCount: secrets.length }
  }
  if (!signatureHeader.startsWith('sha256=')) {
    return {
      valid: false,
      reason: 'invalid_header_format',
      secretCount: secrets.length,
    }
  }

  // Deliberately no early return inside the loop's compare: every
  // candidate is checked with timingSafeEqual, and the loop cost is
  // proportional to the number of configured apps (public knowledge
  // from the operator's point of view), not to the secret contents.
  let matchedIndex = -1
  for (let i = 0; i < secrets.length; i++) {
    if (signatureMatches(rawBody, signatureHeader, secrets[i])) {
      matchedIndex = i
    }
  }
  if (matchedIndex >= 0) {
    return {
      valid: true,
      matchedSecretIndex: matchedIndex,
      secretCount: secrets.length,
    }
  }
  return { valid: false, reason: 'hmac_mismatch', secretCount: secrets.length }
}

export function verifyMetaWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  configuredSecrets?: string,
): boolean {
  return verifyMetaWebhookSignatureDetailed(rawBody, signatureHeader, configuredSecrets).valid
}

/**
 * Extract ONLY non-PII Meta topology identifiers (WABA ID, phone_number_id,
 * webhook field) from a rejected JSON payload for forensic logging. Never logs
 * signatures, secrets, customer phones, or message contents.
 */
export function summarizeRejectedWebhookMetadata(rawBody: string): string {
  if (!rawBody) return 'empty'
  try {
    const parsed = JSON.parse(rawBody) as {
      entry?: Array<{
        id?: string
        changes?: Array<{
          field?: string
          value?: { metadata?: { phone_number_id?: string } }
        }>
      }>
    }
    const entries = Array.isArray(parsed.entry) ? parsed.entry : []
    if (entries.length === 0) return 'non_meta_json'
    const parts = entries.flatMap((e) => {
      const waba = typeof e.id === 'string' ? e.id : '?'
      const changes = Array.isArray(e.changes) ? e.changes : []
      if (changes.length === 0) return [`waba=${waba}`]
      return changes.map((c) => {
        const field = typeof c.field === 'string' ? c.field : '?'
        const pn = c.value?.metadata?.phone_number_id ?? 'none'
        return `waba=${waba},pn=${pn},field=${field}`
      })
    })
    return parts.join('; ') || 'non_meta_json'
  } catch {
    return 'non_json'
  }
}
