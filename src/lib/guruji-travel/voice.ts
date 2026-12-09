import type { TravelLanguage } from './types';

export interface VoiceTranscriptionResult {
  success: boolean;
  transcript: string;
  language: TravelLanguage;
  provider: 'openai_whisper' | 'mock_fallback';
  latencyMs: number;
  error?: string;
}

export interface VoiceSynthesisResult {
  success: boolean;
  audioBase64?: string;
  mimeType?: 'audio/mpeg';
  provider: 'openai_tts' | 'disabled';
  error?: string;
}

/**
 * Transcribe an inbound WhatsApp voice note (OGG/OPUS/MP3) using OpenAI Whisper
 * when configured, or cleanly accept test transcript overrides in sandbox/tests.
 */
export async function transcribeWhatsAppVoiceNote(args: {
  audioBuffer: Buffer;
  mimeType?: string;
  openAiApiKey?: string | null;
  languageHint?: TravelLanguage;
  simulatedTranscript?: string;
}): Promise<VoiceTranscriptionResult> {
  const startedAt = Date.now();

  if (args.simulatedTranscript) {
    return {
      success: true,
      transcript: args.simulatedTranscript.trim(),
      language: args.languageHint ?? 'en',
      provider: 'mock_fallback',
      latencyMs: Date.now() - startedAt,
    };
  }

  const key = args.openAiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint ?? 'en',
      provider: 'mock_fallback',
      latencyMs: Date.now() - startedAt,
      error: 'Voice transcription requires an OpenAI API key configured on the Guruji Travel workspace.',
    };
  }

  try {
    const form = new FormData();
    const ext = args.mimeType?.includes('mp3') ? 'mp3' : 'ogg';
    const bytes = Uint8Array.from(args.audioBuffer);
    const blob = new Blob([bytes], { type: args.mimeType ?? 'audio/ogg' });
    form.append('file', blob, `voice-note.${ext}`);
    form.append('model', 'whisper-1');
    if (args.languageHint === 'hi' || args.languageHint === 'pa' || args.languageHint === 'en') {
      form.append('language', args.languageHint);
    }

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      return {
        success: false,
        transcript: '',
        language: args.languageHint ?? 'en',
        provider: 'openai_whisper',
        latencyMs: Date.now() - startedAt,
        error: `Whisper HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { text?: string };
    const transcript = data.text?.trim() ?? '';
    return {
      success: transcript.length > 0,
      transcript,
      language: args.languageHint ?? 'en',
      provider: 'openai_whisper',
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return {
      success: false,
      transcript: '',
      language: args.languageHint ?? 'en',
      provider: 'openai_whisper',
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : 'Voice transcription failed',
    };
  }
}

/**
 * Generate an optional spoken audio reply (for elderly / voice-first customers).
 */
export async function synthesizeSpokenReply(args: {
  text: string;
  openAiApiKey?: string | null;
}): Promise<VoiceSynthesisResult> {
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
