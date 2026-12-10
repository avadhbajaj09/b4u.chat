import { SarvamAIClient, SarvamAIError } from 'sarvamai'
import { AiError, type ProviderResult } from '../types'
import { MAX_OUTPUT_TOKENS } from '../defaults'
import { mergeConsecutive, normalizeUsage, type ProviderArgs } from './shared'

/**
 * Call Sarvam AI Chat Completions (`sarvam-105b`, `sarvam-105b-conversations`, etc.)
 * using either an account's BYO key or the shared platform `SARVAM_API_KEY`.
 */
export async function generateSarvam(args: ProviderArgs): Promise<ProviderResult> {
  const apiKey = (
    args.apiKey === '__ENV__'
      ? process.env.SARVAM_API_KEY
      : args.apiKey || process.env.SARVAM_API_KEY
  )?.trim()

  if (!apiKey) {
    throw new AiError('Sarvam API key is missing.', {
      code: 'invalid_key',
      status: 401,
    })
  }

  const client = new SarvamAIClient({ apiSubscriptionKey: apiKey })
  const merged = mergeConsecutive(args.messages)

  try {
    const response = await client.chat.completions(
      {
        model: (args.model || 'sarvam-105b') as 'sarvam-105b',
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          { role: 'system', content: args.systemPrompt },
          ...merged.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        ],
      },
      {
        timeoutInSeconds: Math.max(5, Math.ceil(args.timeoutMs / 1000)),
      },
    )

    const text = response.choices?.[0]?.message?.content?.trim()
    if (!text) {
      throw new AiError('Sarvam returned an empty response.', { code: 'empty_response' })
    }

    const usage = normalizeUsage({
      prompt: response.usage?.prompt_tokens,
      completion: response.usage?.completion_tokens,
      total: response.usage?.total_tokens,
    })

    return { text, usage }
  } catch (err) {
    if (err instanceof AiError) throw err
    if (err instanceof SarvamAIError) {
      const code =
        err.statusCode === 401 || err.statusCode === 403
          ? 'invalid_key'
          : err.statusCode === 429
            ? 'rate_limited'
            : 'provider_error'
      throw new AiError(`Sarvam API error (${err.statusCode ?? 'unknown'}): ${err.message}`, {
        code,
        status: code === 'invalid_key' ? 401 : 502,
      })
    }
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new AiError('Sarvam AI timed out.', { code: 'timeout', status: 504 })
    }
    throw new AiError(
      err instanceof Error ? `Sarvam AI request failed: ${err.message}` : 'Sarvam AI request failed',
      { code: 'network_error', status: 502 },
    )
  }
}
