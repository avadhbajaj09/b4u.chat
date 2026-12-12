import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  buildDefaultServiceModuleFlags,
  GURUJI_TRAVEL_ACCOUNT_TARGET,
} from '@/lib/guruji-travel/catalog';
import {
  createInitialTravelSession,
  processGurujiTravelTurn,
} from '@/lib/guruji-travel/ai-engine';
import { processGurujiSalesLeadTurn } from '@/lib/guruji-travel/lead-engine';
import { transcribeWhatsAppVoiceNote } from '@/lib/guruji-travel/voice';
import type {
  MetaReferralContext,
  TravelSessionState,
  TravelWorkspaceConfig,
} from '@/lib/guruji-travel/types';

/**
 * POST /api/guruji-travel/demo
 * Interactive demo WhatsApp sandbox simulator (zero money charged, demo inventory only).
 */
export async function POST(request: Request) {
  let ctx: Awaited<ReturnType<typeof requireRole>>;
  try {
    ctx = await requireRole('viewer');
  } catch (err) {
    return toErrorResponse(err);
  }

  const body = (await request.json().catch(() => null)) as
    | {
        message?: string;
        simulatedVoiceTranscript?: string;
        referral?: MetaReferralContext;
        phase2?: boolean;
        session?: TravelSessionState;
      }
    | null;

  if (!body || (!body.message && !body.simulatedVoiceTranscript)) {
    return NextResponse.json(
      { error: 'message or simulatedVoiceTranscript is required' },
      { status: 400 },
    );
  }

  const workspace: TravelWorkspaceConfig = {
    accountId: ctx.accountId,
    brandName: GURUJI_TRAVEL_ACCOUNT_TARGET.brandName,
    websiteUrl: GURUJI_TRAVEL_ACCOUNT_TARGET.websiteUrl,
    ownerEmail: GURUJI_TRAVEL_ACCOUNT_TARGET.ownerEmail,
    whatsappNumber: GURUJI_TRAVEL_ACCOUNT_TARGET.whatsappNumber,
    defaultCurrency: 'CAD',
    defaultTimezone: GURUJI_TRAVEL_ACCOUNT_TARGET.defaultTimezone,
    enabled: true,
    demoMode: true,
    leadCaptureOnly: !body.phase2,
    phase2QuotingEnabled: Boolean(body.phase2),
    voiceRepliesEnabled: false,
    supportedLanguages: ['en', 'hi', 'pa', 'hinglish', 'roman_pa'],
    serviceModules: buildDefaultServiceModuleFlags(),
    retentionDays: 365,
    caslConsentRequired: true,
  };

  let text = body.message ?? '';
  let receivedVia: 'text' | 'voice' = 'text';
  if (body.simulatedVoiceTranscript) {
    receivedVia = 'voice';
    const stt = await transcribeWhatsAppVoiceNote({
      audioBuffer: Buffer.from('demo-voice'),
      simulatedTranscript: body.simulatedVoiceTranscript,
    });
    text = stt.transcript;
  }

  const session =
    body.session ??
    createInitialTravelSession({
      accountId: ctx.accountId,
      contactId: 'demo-contact',
      conversationId: 'demo-conv',
    });

  if (body.phase2) {
    const outcome = await processGurujiTravelTurn({
      workspace,
      session,
      inboundText: text,
    });
    return NextResponse.json(outcome);
  }

  const outcome = await processGurujiSalesLeadTurn({
    workspace,
    session,
    inboundText: text,
    receivedVia,
    referral: body.referral ?? null,
    geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || null,
    sarvamApiKey: process.env.SARVAM_API_KEY,
    openAiApiKey: process.env.OPENAI_API_KEY,
  });

  return NextResponse.json(outcome);
}
