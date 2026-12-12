import { SarvamAIClient } from 'sarvamai';
import { detectTravelLanguage } from './i18n';
import type { TravelLanguage } from './types';

export type SttProviderName = 'sarvam' | 'openai' | 'whisper_local' | 'mock_fallback';

export interface VoiceTranscriptionResult {
  success: boolean;
  transcript: string;
  language: TravelLanguage;
  detectedLanguageCode?: string | null;
  provider: SttProviderName | 'openai_whisper';
  model: string;
  latencyMs: number;
  attempts: number;
  requiresManualReview?: boolean;
  error?: string;
}

export interface VoiceSynthesisResult {
  success: boolean;
  audioBase64?: string;
  mimeType?: 'audio/mpeg';
  provider: 'openai_tts' | 'sarvam_tts' | 'disabled';
  error?: string;
}

const MAX_AUDIO_BYTES = 16 * 1024 * 1024; // 16 MB WhatsApp Cloud API ceiling
const ALLOWED_AUDIO_MIME_PREFIXES = [
  'audio/ogg',
  'audio/opus',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
  'audio/amr',
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
];

export function validateWhatsAppAudioAsset(args: {
  buffer: Buffer;
  mimeType?: string | null;
}): { valid: boolean; normalizedMime: string; extension: string; error?: string } {
  if (!args.buffer || args.buffer.length === 0) {
    return { valid: false, normalizedMime: 'audio/ogg', extension: 'ogg', error: 'Empty audio buffer' };
  }
  if (args.buffer.length > MAX_AUDIO_BYTES) {
    return {
      valid: false,
      normalizedMime: 'audio/ogg',
      extension: 'ogg',
      error: `Audio exceeds 16 MB limit (${args.buffer.length} bytes)`,
    };
  }
  const cleanMime = (args.mimeType || 'audio/ogg').split(';')[0].trim().toLowerCase();
  const allowed = ALLOWED_AUDIO_MIME_PREFIXES.some((prefix) => cleanMime.startsWith(prefix));
  if (!allowed) {
    return {
      valid: false,
      normalizedMime: cleanMime,
      extension: 'ogg',
      error: `Unsupported audio MIME type: ${cleanMime}`,
    };
  }
  const ext = cleanMime.includes('mp3') || cleanMime.includes('mpeg')
    ? 'mp3'
    : cleanMime.includes('mp4') || cleanMime.includes('m4a')
      ? 'm4a'
      : cleanMime.includes('wav')
        ? 'wav'
        : cleanMime.includes('webm')
          ? 'webm'
          : cleanMime.includes('amr')
            ? 'amr'
            : cleanMime.includes('aac')
              ? 'aac'
              : 'ogg';

  return { valid: true, normalizedMime: cleanMime, extension: ext };
}

function mapSarvamLanguageToTravel(
  code: string | null | undefined,
  transcript: string,
  fallback: TravelLanguage,
): TravelLanguage {
  const normalized = (code || '').toLowerCase();
  // Prefer Romanized Punjabi / Hinglish text replies for voice notes so customers
  // receive easy-to-read English-script responses ("Tusi kiven ho...").
  if (normalized.startsWith('pa')) {
    return 'roman_pa';
  }
  if (normalized.startsWith('hi')) {
    return 'hinglish';
  }
  if (normalized.startsWith('en')) {
    return detectTravelLanguage(transcript, 'en');
  }
  const detected = detectTravelLanguage(transcript, fallback);
  if (detected === 'pa') return 'roman_pa';
  if (detected === 'hi') return 'hinglish';
  return detected;
}

async function transcribeWithSarvam(args: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  apiKey: string;
  model: string;
  languageHint: TravelLanguage;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();
  const client = new SarvamAIClient({ apiSubscriptionKey: args.apiKey });

  const response = await client.speechToText.transcribe(
    {
      file: {
        data: args.audioBuffer,
        filename: args.filename,
        contentType: args.mimeType,
      },
      model: (args.model || 'saaras:v4') as 'saaras:v4',
      mode: 'codemix',
      language_code: 'unknown',
      keyterms: [
        'Guruji Travel',
        'Toronto',
        'Vancouver',
        'Amritsar',
        'New Delhi',
        'Super Visa',
        'visitor visa',
        'e-Visa',
        'OCI',
      ],
    },
    { timeoutInSeconds: 18 },
  );

  const transcript = response.transcript?.trim() ?? '';
  const detectedLang = mapSarvamLanguageToTravel(
    response.language_code,
    transcript,
    args.languageHint,
  );

  return {
    success: transcript.length > 0,
    transcript,
    language: detectedLang,
    detectedLanguageCode: response.language_code ?? null,
    provider: 'sarvam',
    model: args.model || 'saaras:v4',
    latencyMs: Date.now() - startedAt,
    attempts: 1,
    ...(transcript.length === 0 ? { error: 'Sarvam returned an empty transcript' } : {}),
  };
}

async function transcribeWithOpenAi(args: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  apiKey: string;
  languageHint: TravelLanguage;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();
  const models = ['gpt-4o-mini-transcribe', 'whisper-1'];
  let lastError = 'OpenAI transcription failed';

  for (const model of models) {
    const form = new FormData();
    const bytes = Uint8Array.from(args.audioBuffer);
    const blob = new Blob([bytes], { type: args.mimeType });
    form.append('file', blob, args.filename);
    form.append('model', model);
    if (args.languageHint === 'hi' || args.languageHint === 'pa' || args.languageHint === 'en') {
      form.append('language', args.languageHint);
    }

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${args.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      lastError = `OpenAI ${model} HTTP ${res.status}`;
      continue;
    }

    const data = (await res.json()) as { text?: string };
    const transcript = data.text?.trim() ?? '';
    if (transcript.length > 0) {
      return {
        success: true,
        transcript,
        language: detectTravelLanguage(transcript, args.languageHint),
        provider: 'openai',
        model,
        latencyMs: Date.now() - startedAt,
        attempts: 1,
      };
    }
    lastError = `OpenAI ${model} returned an empty transcript`;
  }

  return {
    success: false,
    transcript: '',
    language: args.languageHint,
    provider: 'openai',
    model: 'gpt-4o-mini-transcribe',
    latencyMs: Date.now() - startedAt,
    attempts: 1,
    requiresManualReview: true,
    error: lastError,
  };
}

/**
 * Local Whisper adapter placeholder for future self-hosted deployment.
 * Returns a typed unconfigured failure unless `LOCAL_WHISPER_URL` is provided.
 */
async function transcribeWithLocalWhisper(args: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  languageHint: TravelLanguage;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();
  const endpoint = process.env.LOCAL_WHISPER_URL?.trim();
  if (!endpoint) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint,
      provider: 'whisper_local',
      model: 'whisper-local',
      latencyMs: Date.now() - startedAt,
      attempts: 1,
      requiresManualReview: true,
      error: 'LOCAL_WHISPER_URL is not configured.',
    };
  }

  const form = new FormData();
  form.append('file', new Blob([Uint8Array.from(args.audioBuffer)], { type: args.mimeType }), args.filename);
  const res = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint,
      provider: 'whisper_local',
      model: 'whisper-local',
      latencyMs: Date.now() - startedAt,
      attempts: 1,
      requiresManualReview: true,
      error: `Local Whisper HTTP ${res.status}`,
    };
  }
  const data = (await res.json()) as { text?: string };
  const transcript = data.text?.trim() ?? '';
  return {
    success: transcript.length > 0,
    transcript,
    language: detectTravelLanguage(transcript, args.languageHint),
    provider: 'whisper_local',
    model: 'whisper-local',
    latencyMs: Date.now() - startedAt,
    attempts: 1,
  };
}

/**
 * Transcribe a completed WhatsApp voice note using Sarvam AI (`saaras:v4`) first,
 * with safe retries and OpenAI (`gpt-4o-mini-transcribe` / `whisper-1`) fallback.
 */
export async function transcribeWhatsAppVoiceNote(args: {
  audioBuffer: Buffer;
  mimeType?: string;
  sarvamApiKey?: string | null;
  openAiApiKey?: string | null;
  preferredProvider?: SttProviderName;
  fallbackProvider?: 'openai' | 'sarvam' | 'none';
  sttModel?: string;
  languageHint?: TravelLanguage;
  maxRetries?: number;
  simulatedTranscript?: string;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();
  const languageHint = args.languageHint ?? 'en';

  if (args.simulatedTranscript) {
    const clean = args.simulatedTranscript.trim();
    return {
      success: true,
      transcript: clean,
      language: detectTravelLanguage(clean, languageHint),
      provider: 'mock_fallback',
      model: 'simulated',
      latencyMs: Date.now() - startedAt,
      attempts: 1,
    };
  }

  const assetCheck = validateWhatsAppAudioAsset({
    buffer: args.audioBuffer,
    mimeType: args.mimeType,
  });
  if (!assetCheck.valid) {
    return {
      success: false,
      transcript: '',
      language: languageHint,
      provider: 'sarvam',
      model: args.sttModel || 'saaras:v4',
      latencyMs: Date.now() - startedAt,
      attempts: 0,
      requiresManualReview: true,
      error: assetCheck.error,
    };
  }

  const sarvamKey = args.sarvamApiKey?.trim() || process.env.SARVAM_API_KEY?.trim() || '';
  const openAiKey = args.openAiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim() || '';
  const preferred =
    args.preferredProvider ||
    ((process.env.TRAVEL_STT_PROVIDER?.trim() as SttProviderName | undefined) ?? 'sarvam');
  const fallback =
    args.fallbackProvider ||
    ((process.env.TRAVEL_STT_FALLBACK_PROVIDER?.trim() as 'openai' | 'sarvam' | 'none' | undefined) ?? 'openai');
  const sttModel = args.sttModel || process.env.TRAVEL_STT_MODEL?.trim() || 'saaras:v4';
  const maxRetries = Math.max(1, Math.min(3, args.maxRetries ?? 2));
  const filename = `voice-note.${assetCheck.extension}`;

  const tryProvider = async (provider: SttProviderName): Promise<VoiceTranscriptionResult> => {
    if (provider === 'sarvam') {
      if (!sarvamKey) {
        return {
          success: false,
          transcript: '',
          language: languageHint,
          provider: 'sarvam',
          model: sttModel,
          latencyMs: Date.now() - startedAt,
          attempts: 0,
          requiresManualReview: true,
          error: 'SARVAM_API_KEY is not configured',
        };
      }
      return transcribeWithSarvam({
        audioBuffer: args.audioBuffer,
        filename,
        mimeType: assetCheck.normalizedMime,
        apiKey: sarvamKey,
        model: sttModel,
        languageHint,
      });
    }
    if (provider === 'openai') {
      if (!openAiKey) {
        return {
          success: false,
          transcript: '',
          language: languageHint,
          provider: 'openai',
          model: 'gpt-4o-mini-transcribe',
          latencyMs: Date.now() - startedAt,
          attempts: 0,
          requiresManualReview: true,
          error: 'OPENAI_API_KEY is not configured',
        };
      }
      return transcribeWithOpenAi({
        audioBuffer: args.audioBuffer,
        filename,
        mimeType: assetCheck.normalizedMime,
        apiKey: openAiKey,
        languageHint,
      });
    }
    return transcribeWithLocalWhisper({
      audioBuffer: args.audioBuffer,
      filename,
      mimeType: assetCheck.normalizedMime,
      languageHint,
    });
  };

  let totalAttempts = 0;
  let lastError = 'Voice transcription failed';

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    totalAttempts += 1;
    try {
      const res = await tryProvider(preferred);
      if (res.success && res.transcript) {
        return { ...res, attempts: totalAttempts };
      }
      lastError = res.error || 'Empty transcript';
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'STT provider error';
    }
  }

  if (fallback !== 'none' && fallback !== preferred) {
    totalAttempts += 1;
    try {
      const fbRes = await tryProvider(fallback);
      if (fbRes.success && fbRes.transcript) {
        return { ...fbRes, attempts: totalAttempts };
      }
      lastError = `${lastError}; fallback(${fallback}): ${fbRes.error || 'empty'}`;
    } catch (err) {
      lastError = `${lastError}; fallback(${fallback}): ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  return {
    success: false,
    transcript: '',
    language: languageHint,
    provider: preferred,
    model: sttModel,
    latencyMs: Date.now() - startedAt,
    attempts: totalAttempts,
    requiresManualReview: true,
    error: lastError,
  };
}

/**
 * Optional voice synthesis (disabled by default per Master Spec Section 11).
 */
export async function synthesizeSpokenReply(args: {
  text: string;
  openAiApiKey?: string | null;
  enabled?: boolean;
}): Promise<VoiceSynthesisResult> {
  if (!args.enabled) {
    return { success: false, provider: 'disabled' };
  }
  const key = args.openAiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (!key || !args.text.trim()) {
    return { success: false, provider: 'disabled' };
  }

  try {
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        voice: 'alloy',
        input: args.text.slice(0, 1500),
        response_format: 'mp3',
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      return { success: false, provider: 'openai_tts', error: `TTS HTTP ${res.status}` };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return {
      success: true,
      audioBase64: buf.toString('base64'),
      mimeType: 'audio/mpeg',
      provider: 'openai_tts',
    };
  } catch (err) {
    return {
      success: false,
      provider: 'openai_tts',
      error: err instanceof Error ? err.message : 'Speech synthesis failed',
    };
  }
}
