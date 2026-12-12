import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SarvamAIClient } from 'sarvamai';
import { detectTravelLanguage } from './i18n';
import type { TravelLanguage } from './types';

const execFileAsync = promisify(execFile);

export type SttProviderName = 'sarvam' | 'deepgram' | 'meta_muse' | 'openai' | 'whisper_local' | 'mock_fallback';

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
  const sarvamModel =
    args.model && (args.model.startsWith('saaras:') || args.model.startsWith('saarika:'))
      ? args.model
      : 'saaras:v4';
  const client = new SarvamAIClient({ apiSubscriptionKey: args.apiKey });

  const response = await client.speechToText.transcribe(
    {
      file: {
        data: args.audioBuffer,
        filename: args.filename,
        contentType: args.mimeType,
      },
      model: sarvamModel as 'saaras:v4',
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
    model: sarvamModel,
    latencyMs: Date.now() - startedAt,
    attempts: 1,
    ...(transcript.length === 0 ? { error: 'Sarvam returned an empty transcript' } : {}),
  };
}

async function convertAudioToMonoWav24k(audioBuffer: Buffer, mimeType: string): Promise<Buffer | null> {
  // If already RIFF/WAVE, pass through directly
  if (
    mimeType.includes('wav') &&
    audioBuffer.length >= 12 &&
    audioBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    audioBuffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return audioBuffer;
  }
  try {
    const child = execFileAsync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', '-map_metadata', '-1', '-f', 'wav', 'pipe:1'],
      { encoding: 'buffer', maxBuffer: 24 * 1024 * 1024, timeout: 10_000 },
    );
    child.child.stdin?.end(audioBuffer);
    const { stdout } = await child;
    return Buffer.isBuffer(stdout) && stdout.length > 44 ? stdout : null;
  } catch {
    return null;
  }
}

/**
 * Meta Muse Voice Transcribe (`POST https://api.meta.ai/v1/asr/transcribe`, model `muse-voice-transcribe-1.0`).
 * Converts WhatsApp OGG/Opus audio to 24 kHz mono 16-bit PCM WAV when ffmpeg is available.
 */
async function transcribeWithMetaMuse(args: {
  audioBuffer: Buffer;
  mimeType: string;
  apiKey: string;
  model: string;
  languageHint: TravelLanguage;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();
  const museModel = args.model && args.model.startsWith('muse-') ? args.model : 'muse-voice-transcribe-1.0';

  const wavBuffer = await convertAudioToMonoWav24k(args.audioBuffer, args.mimeType);
  if (!wavBuffer) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint,
      provider: 'meta_muse',
      model: museModel,
      latencyMs: Date.now() - startedAt,
      attempts: 1,
      requiresManualReview: true,
      error: 'Meta Muse requires mono 16-bit PCM WAV (ffmpeg unavailable to convert WhatsApp OGG audio).',
    };
  }

  const requestPayload = {
    mode: 'PUSH_TO_TALK',
    model: museModel,
    audioEncoding: 'WAV',
    languageBias: ['English', 'Hindi'],
    keywords: [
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
  };

  const form = new FormData();
  form.append('request', new Blob([JSON.stringify(requestPayload)], { type: 'application/json' }));
  form.append('audio', new Blob([Uint8Array.from(wavBuffer)], { type: 'audio/wav' }), 'voice-note.wav');

  const res = await fetch('https://api.meta.ai/v1/asr/transcribe', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${args.apiKey}`,
      Accept: 'application/json',
    },
    body: form,
    signal: AbortSignal.timeout(18_000),
  });

  if (!res.ok) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint,
      provider: 'meta_muse',
      model: museModel,
      latencyMs: Date.now() - startedAt,
      attempts: 1,
      requiresManualReview: true,
      error: `Meta Muse HTTP ${res.status}`,
    };
  }

  const data = (await res.json()) as { transcript?: string };
  const transcript = data.transcript?.trim() ?? '';
  const detectedLang = mapSarvamLanguageToTravel(null, transcript, args.languageHint);

  return {
    success: transcript.length > 0,
    transcript,
    language: detectedLang,
    provider: 'meta_muse',
    model: museModel,
    latencyMs: Date.now() - startedAt,
    attempts: 1,
    ...(transcript.length === 0 ? { error: 'Meta Muse returned an empty transcript' } : {}),
  };
}

async function transcribeWithDeepgram(args: {
  audioBuffer: Buffer;
  mimeType: string;
  apiKey: string;
  model: string;
  languageHint: TravelLanguage;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();
  const dgModel = args.model && args.model.startsWith('nova') ? args.model : 'nova-2';
  const url = `https://api.deepgram.com/v1/listen?model=${encodeURIComponent(dgModel)}&detect_language=true&smart_format=true`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Token ${args.apiKey}`,
      'Content-Type': args.mimeType || 'audio/ogg',
    },
    body: new Uint8Array(args.audioBuffer),
    signal: AbortSignal.timeout(18_000),
  });

  if (!res.ok) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint,
      provider: 'deepgram',
      model: dgModel,
      latencyMs: Date.now() - startedAt,
      attempts: 1,
      requiresManualReview: true,
      error: `Deepgram HTTP ${res.status}`,
    };
  }

  const data = (await res.json()) as {
    results?: {
      channels?: Array<{
        detected_language?: string;
        alternatives?: Array<{ transcript?: string }>;
      }>;
    };
  };

  const channel = data.results?.channels?.[0];
  const transcript = channel?.alternatives?.[0]?.transcript?.trim() ?? '';
  const detectedCode = channel?.detected_language ?? null;
  const detectedLang = mapSarvamLanguageToTravel(detectedCode, transcript, args.languageHint);

  return {
    success: transcript.length > 0,
    transcript,
    language: detectedLang,
    detectedLanguageCode: detectedCode,
    provider: 'deepgram',
    model: dgModel,
    latencyMs: Date.now() - startedAt,
    attempts: 1,
    ...(transcript.length === 0 ? { error: 'Deepgram returned an empty transcript' } : {}),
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
    // Do NOT force `language=en` on a fresh session — let Whisper auto-detect EN/HI/PA/Hinglish.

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
  deepgramApiKey?: string | null;
  metaModelApiKey?: string | null;
  openAiApiKey?: string | null;
  preferredProvider?: SttProviderName;
  fallbackProvider?: 'deepgram' | 'meta_muse' | 'openai' | 'sarvam' | 'none';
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
  const deepgramKey = args.deepgramApiKey?.trim() || process.env.DEEPGRAM_API_KEY?.trim() || '';
  const metaModelKey = args.metaModelApiKey?.trim() || process.env.MODEL_API_KEY?.trim() || '';
  const openAiKey = args.openAiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim() || '';
  const envPreferred = process.env.TRAVEL_STT_PROVIDER?.trim() as SttProviderName | undefined;
  const preferred: SttProviderName =
    envPreferred ||
    args.preferredProvider ||
    (deepgramKey && !sarvamKey ? 'deepgram' : metaModelKey && !sarvamKey ? 'meta_muse' : 'sarvam');
  const fallback =
    (process.env.TRAVEL_STT_FALLBACK_PROVIDER?.trim() as 'deepgram' | 'meta_muse' | 'openai' | 'sarvam' | 'none' | undefined) ||
    args.fallbackProvider ||
    (deepgramKey && preferred !== 'deepgram' ? 'deepgram' : metaModelKey && preferred !== 'meta_muse' ? 'meta_muse' : 'openai');
  const sttModel =
    args.sttModel ||
    process.env.TRAVEL_STT_MODEL?.trim() ||
    process.env.ASR_MODEL?.trim() ||
    (preferred === 'deepgram' ? 'nova-2' : preferred === 'meta_muse' ? 'muse-voice-transcribe-1.0' : 'saaras:v4');
  const maxRetries = Math.max(1, Math.min(3, args.maxRetries ?? 2));
  const filename = `voice-note.${assetCheck.extension}`;

  const tryProvider = async (provider: SttProviderName): Promise<VoiceTranscriptionResult> => {
    if (provider === 'meta_muse') {
      if (!metaModelKey) {
        return {
          success: false,
          transcript: '',
          language: languageHint,
          provider: 'meta_muse',
          model: 'muse-voice-transcribe-1.0',
          latencyMs: Date.now() - startedAt,
          attempts: 0,
          requiresManualReview: true,
          error: 'MODEL_API_KEY is not configured',
        };
      }
      return transcribeWithMetaMuse({
        audioBuffer: args.audioBuffer,
        mimeType: assetCheck.normalizedMime,
        apiKey: metaModelKey,
        model: sttModel,
        languageHint,
      });
    }
    if (provider === 'deepgram') {
      if (!deepgramKey) {
        return {
          success: false,
          transcript: '',
          language: languageHint,
          provider: 'deepgram',
          model: 'nova-2',
          latencyMs: Date.now() - startedAt,
          attempts: 0,
          requiresManualReview: true,
          error: 'DEEPGRAM_API_KEY is not configured',
        };
      }
      return transcribeWithDeepgram({
        audioBuffer: args.audioBuffer,
        mimeType: assetCheck.normalizedMime,
        apiKey: deepgramKey,
        model: sttModel,
        languageHint,
      });
    }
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

  // Build full automatic fallback chain across all configured providers so voice notes
  // succeed whenever ANY configured STT key (Sarvam, Deepgram, OpenAI, Meta Muse) works.
  const providerChain: SttProviderName[] = [];
  const pushUnique = (p: SttProviderName) => {
    if (!providerChain.includes(p)) providerChain.push(p);
  };
  pushUnique(preferred);
  if (fallback !== 'none') pushUnique(fallback);
  if (deepgramKey) pushUnique('deepgram');
  if (sarvamKey) pushUnique('sarvam');
  if (openAiKey) pushUnique('openai');
  if (metaModelKey) pushUnique('meta_muse');

  let totalAttempts = 0;
  const errors: string[] = [];

  for (let i = 0; i < providerChain.length; i++) {
    const provider = providerChain[i];
    const attemptsForProvider = i === 0 ? maxRetries : 1;
    for (let attempt = 1; attempt <= attemptsForProvider; attempt++) {
      totalAttempts += 1;
      try {
        const res = await tryProvider(provider);
        if (res.success && res.transcript) {
          return { ...res, attempts: totalAttempts };
        }
        const errText = res.error || 'Empty transcript';
        errors.push(`${provider}: ${errText}`);
        console.warn(`[guruji-travel] STT ${provider} attempt ${attempt} failed:`, errText);
        // Do not retry non-transient errors (missing key / missing ffmpeg)
        if (errText.includes('not configured') || errText.includes('ffmpeg unavailable')) {
          break;
        }
      } catch (err) {
        const errText = err instanceof Error ? err.message : String(err);
        errors.push(`${provider}: ${errText}`);
        console.warn(`[guruji-travel] STT ${provider} attempt ${attempt} threw:`, errText);
      }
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
    error: errors.join(' | ') || 'Voice transcription failed',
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
