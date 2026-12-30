'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Phone,
  ShieldCheck,
  X,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  KeyRound,
  Hash,
  Sparkles,
  Smartphone,
  History,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { getCanonicalOAuthCallbackUrl } from '@/lib/whatsapp/canonical-domain';
import {
  buildEmbeddedSignupExtras,
  explainCoexistenceError,
  parseEmbeddedSignupMessage,
  resolveEmbeddedSignupVersion,
  type CoexistenceErrorGuide,
  type WhatsAppOnboardingMode,
} from '@/lib/whatsapp/coexistence';

declare global {
  interface Window {
    FB?: {
      init: (config: Record<string, unknown>) => void;
      login: (
        callback: (response: { authResponse?: { code?: string } }) => void,
        options: Record<string, unknown>,
      ) => void;
    };
    fbAsyncInit?: () => void;
  }
}

interface ConnectWhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const FB_GRAPH_VERSION = 'v21.0';
const OAUTH_STATE_COOKIE = 'b4u_wa_oauth_state';

export function ConnectWhatsAppModal({ open, onClose, onSuccess }: ConnectWhatsAppModalProps) {
  const [mode, setMode] = useState<'facebook' | 'manual'>('facebook');
  const [manualPhoneId, setManualPhoneId] = useState('');
  const [manualWabaId, setManualWabaId] = useState('');
  const [manualAccessToken, setManualAccessToken] = useState('');
  const [isManualSaving, setIsManualSaving] = useState(false);

  const [onboardingMode, setOnboardingMode] =
    useState<WhatsAppOnboardingMode>('coexistence');
  const [syncHistory, setSyncHistory] = useState(true);
  const [confirmedRequirement, setConfirmedRequirement] = useState(true);
  const [isLaunching, setIsLaunching] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [serverSecretConfigured, setServerSecretConfigured] = useState<boolean | null>(null);
  const [errorGuide, setErrorGuide] = useState<CoexistenceErrorGuide | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  // Embedded Signup Meta Config (strictly from env — never hardcoded)
  const appId = process.env.NEXT_PUBLIC_META_APP_ID?.trim() || '';
  const configId = process.env.NEXT_PUBLIC_META_CONFIGURATION_ID?.trim() || '';
  const esVersion = resolveEmbeddedSignupVersion(
    process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_VERSION,
  );
  const redirectUri = getCanonicalOAuthCallbackUrl();

  // Captured state shared between FB.login callback and WA_EMBEDDED_SIGNUP postMessage
  const sessionDataRef = useRef<{
    waba_id?: string;
    phone_number_id?: string;
    business_portfolio_id?: string;
    is_on_biz_app?: boolean;
    code?: string;
  }>({});
  const exchangeStartedRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFallbackTimer = () => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  const completeBackendExchange = useCallback(async () => {
    if (exchangeStartedRef.current) return;
    const snap = sessionDataRef.current;
    if (!snap.code && !snap.waba_id) return;

    exchangeStartedRef.current = true;
    clearFallbackTimer();
    setIsSyncing(true);
    setErrorGuide(null);
    setErrorDetail(null);

    try {
      toast.loading('Linking your WhatsApp Business Account...', { id: 'wa-onboarding' });

      const payload: Record<string, unknown> = {
        onboarding_mode: snap.is_on_biz_app ? 'coexistence' : onboardingMode,
        sync_history: syncHistory,
      };
      if (snap.code) payload.code = snap.code;
      if (snap.waba_id) payload.waba_id = snap.waba_id;
      if (snap.phone_number_id) payload.phone_number_id = snap.phone_number_id;
      if (snap.business_portfolio_id) {
        payload.business_portfolio_id = snap.business_portfolio_id;
      }
      if (typeof snap.is_on_biz_app === 'boolean') {
        payload.is_on_biz_app = snap.is_on_biz_app;
      }

      const res = await fetch('/api/whatsapp/oauth/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.error || 'Failed to complete WhatsApp connection';
        const guide =
          (data.troubleshooting as CoexistenceErrorGuide | null) ||
          explainCoexistenceError(null, msg);
        setErrorDetail(msg);
        setErrorGuide(guide);
        throw new Error(msg);
      }

      toast.success(
        data.connection_mode === 'coexistence'
          ? 'WhatsApp Business app connected via Coexistence!'
          : 'WhatsApp Business Account connected successfully!',
        { id: 'wa-onboarding' },
      );
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'WhatsApp connection failed';
      toast.error(msg, { id: 'wa-onboarding' });
    } finally {
      setIsLaunching(false);
      setIsSyncing(false);
      exchangeStartedRef.current = false;
    }
  }, [onboardingMode, onClose, onSuccess, syncHistory]);

  // Schedule exchange once we have at least one piece of data, waiting briefly
  // for both `code` (from FB.login) and `waba_id` (from WA_EMBEDDED_SIGNUP).
  const scheduleExchange = useCallback(() => {
    const snap = sessionDataRef.current;
    if (snap.code && snap.waba_id) {
      void completeBackendExchange();
      return;
    }
    if (!fallbackTimerRef.current && (snap.code || snap.waba_id)) {
      fallbackTimerRef.current = setTimeout(() => {
        void completeBackendExchange();
      }, 1500);
    }
  }, [completeBackendExchange]);

  // Check server configuration status on modal open
  useEffect(() => {
    if (!open) return;
    setErrorGuide(null);
    setErrorDetail(null);
    fetch('/api/whatsapp/config')
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.meta_app_secret_configured === 'boolean') {
          setServerSecretConfigured(data.meta_app_secret_configured);
        }
      })
      .catch(() => {});
  }, [open]);

  // Load and initialize Facebook JavaScript SDK
  useEffect(() => {
    if (!appId || typeof window === 'undefined') return;

    window.fbAsyncInit = function () {
      window.FB?.init({
        appId,
        cookie: true,
        xfbml: false,
        version: FB_GRAPH_VERSION,
      });
    };

    if (!document.getElementById('facebook-jssdk')) {
      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      script.crossOrigin = 'anonymous';
      document.body.appendChild(script);
    } else if (window.FB) {
      try {
        window.FB.init({
          appId,
          cookie: true,
          xfbml: false,
          version: FB_GRAPH_VERSION,
        });
      } catch {
        // Non-fatal re-init notice
      }
    }
  }, [appId]);

  // Listen for Embedded Signup completion messages (ES v4 & v5)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const isFacebook =
        typeof event.origin === 'string' && event.origin.endsWith('facebook.com');
      const isSelf =
        typeof window !== 'undefined' && event.origin === window.location.origin;
      if (!isFacebook && !isSelf) return;

      const parsed = parseEmbeddedSignupMessage(event.data);
      if (parsed.kind === 'finish') {
        sessionDataRef.current = {
          ...sessionDataRef.current,
          phone_number_id:
            parsed.phoneNumberId || sessionDataRef.current.phone_number_id,
          waba_id: parsed.wabaId || sessionDataRef.current.waba_id,
          business_portfolio_id:
            parsed.businessPortfolioId ||
            sessionDataRef.current.business_portfolio_id,
          is_on_biz_app:
            parsed.isOnBizApp || sessionDataRef.current.is_on_biz_app,
        };
        toast.info('WhatsApp authorized! Finalizing connection...', {
          id: 'wa-shared-toast',
          duration: 5000,
        });
        scheduleExchange();
        return;
      }

      if (parsed.kind === 'cancel') {
        clearFallbackTimer();
        setIsLaunching(false);
        return;
      }

      if (parsed.kind === 'error') {
        clearFallbackTimer();
        const guide = explainCoexistenceError(parsed.errorCode, parsed.errorMessage);
        setErrorGuide(guide);
        setErrorDetail(
          parsed.errorCode
            ? `Meta Error #${String(parsed.errorCode).replace('#', '')}: ${parsed.errorMessage}`
            : parsed.errorMessage || 'WhatsApp onboarding error.',
        );
        toast.error(guide?.title || parsed.errorMessage || 'WhatsApp Onboarding Error');
        setIsLaunching(false);
        return;
      }

      // Popup redirect fallback messages from our own origin
      if (isSelf && event.data && typeof event.data === 'object') {
        const payload = event.data as { type?: string; error?: string };
        if (payload.type === 'WA_EMBEDDED_SIGNUP_SUCCESS') {
          toast.success('WhatsApp Business Account connected successfully!');
          onSuccess?.();
          onClose();
        } else if (payload.type === 'WA_EMBEDDED_SIGNUP_ERROR') {
          const guide = explainCoexistenceError(null, payload.error);
          setErrorGuide(guide);
          setErrorDetail(payload.error || 'WhatsApp connection failed.');
          toast.error(payload.error || 'WhatsApp connection failed.');
          setIsLaunching(false);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearFallbackTimer();
    };
  }, [onClose, onSuccess, scheduleExchange]);

  if (!open) return null;

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = manualPhoneId.replace(/\D/g, '');
    const cleanWaba = manualWabaId.replace(/\D/g, '');

    if (!cleanPhone) {
      toast.error('Please enter a valid numeric Phone Number ID.');
      return;
    }

    setIsManualSaving(true);
    setErrorGuide(null);
    setErrorDetail(null);
    try {
      const payload: Record<string, string> = {
        phone_number_id: cleanPhone,
      };
      if (cleanWaba) payload.waba_id = cleanWaba;
      if (manualAccessToken.trim()) payload.access_token = manualAccessToken.trim();

      const res = await fetch('/api/whatsapp/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        const msg = data.error || 'Failed to save configuration';
        setErrorDetail(
          data.meta?.code
            ? `Meta Error (#${data.meta.code}): ${msg}`
            : msg,
        );
        setErrorGuide(explainCoexistenceError(data.meta?.code, msg));
        throw new Error(msg);
      }

      toast.success(
        data.phone_info?.verified_name
          ? `WhatsApp Connected (${data.phone_info.verified_name})!`
          : 'WhatsApp Connected Successfully!',
      );
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect WhatsApp';
      toast.error(msg);
    } finally {
      setIsManualSaving(false);
    }
  };

  const handleContinueWithFacebook = () => {
    if (!appId || !configId) {
      toast.error(
        'Meta Embedded Signup is not configured. Add NEXT_PUBLIC_META_APP_ID and NEXT_PUBLIC_META_CONFIGURATION_ID, or use Direct API Credentials.',
      );
      return;
    }
    if (!confirmedRequirement) {
      toast.error('Please confirm the verification requirement before proceeding.');
      return;
    }

    setErrorGuide(null);
    setErrorDetail(null);
    setIsLaunching(true);
    exchangeStartedRef.current = false;
    clearFallbackTimer();
    sessionDataRef.current = {
      is_on_biz_app: onboardingMode === 'coexistence',
    };

    const extrasPayload = buildEmbeddedSignupExtras({
      mode: onboardingMode,
      version: esVersion,
    });

    const fb = typeof window !== 'undefined' ? window.FB : null;

    if (fb) {
      fb.login(
        (response) => {
          if (response.authResponse?.code) {
            sessionDataRef.current.code = response.authResponse.code;
            scheduleExchange();
          } else {
            clearFallbackTimer();
            setIsLaunching(false);
          }
        },
        {
          config_id: configId,
          response_type: 'code',
          override_default_response_type: true,
          extras: extrasPayload,
        },
      );
      return;
    }

    // Fallback dialog with CSRF state cookie when FB JS SDK is blocked
    const stateBytes = new Uint8Array(16);
    window.crypto.getRandomValues(stateBytes);
    const state = Array.from(stateBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    document.cookie = `${OAUTH_STATE_COOKIE}=${state}; Path=/; Max-Age=600; SameSite=Lax; Secure`;

    const targetUrl =
      `https://www.facebook.com/${FB_GRAPH_VERSION}/dialog/oauth` +
      `?client_id=${encodeURIComponent(appId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&config_id=${encodeURIComponent(configId)}` +
      `&response_type=code` +
      `&state=${encodeURIComponent(state)}` +
      `&extras=${encodeURIComponent(JSON.stringify(extrasPayload))}`;

    const width = 600;
    const height = 750;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const popup = window.open(
      targetUrl,
      'MetaEmbeddedSignup',
      `width=${width},height=${height},top=${top},left=${left},scrollbars=yes,status=no,toolbar=no`,
    );

    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.location.href = targetUrl;
    } else {
      popup.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full p-6 sm:p-8 relative my-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Connect WhatsApp Cloud API
              </h2>
              <p className="text-xs text-slate-500">
                Embedded Signup {esVersion.toUpperCase()} · Official Meta Integration
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex border-b border-slate-100 my-4 gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setMode('facebook')}
            className={`pb-3 text-sm font-semibold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              mode === 'facebook'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            Facebook Embedded Signup
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`pb-3 text-sm font-semibold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              mode === 'manual'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            Direct API Credentials
            <span className="ml-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
              Bypasses Popup
            </span>
          </button>
        </div>

        {/* Actionable Troubleshooting Card (e.g. #3441107 / #3441003) */}
        {(errorGuide || errorDetail) && (
          <div className="my-4 p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-950 space-y-2">
            <div className="flex items-start gap-2 font-bold text-red-800">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                {errorGuide
                  ? `${errorGuide.title} (Code #${errorGuide.code})`
                  : 'Connection Error'}
              </span>
            </div>
            {errorDetail && (
              <p className="text-red-700 font-mono text-[11px] break-words">{errorDetail}</p>
            )}
            {errorGuide && (
              <>
                <p className="text-red-800 leading-relaxed">{errorGuide.summary}</p>
                <ul className="list-disc pl-5 space-y-1 text-red-800">
                  {errorGuide.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {mode === 'manual' ? (
          /* ── MANUAL SETUP FORM ──────────────────────────────── */
          <form onSubmit={handleManualSubmit} className="space-y-4 my-4">
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-xs text-indigo-950 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <strong>Direct API Credentials:</strong> Connect an existing Cloud API number directly using Phone Number ID, WABA ID, and a System User token with <code>whatsapp_business_management</code> and <code>whatsapp_business_messaging</code>. Coexistence numbers automatically skip <code>/register</code>.
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Phone Number ID <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Numeric Phone Number ID (digits only)"
                  value={manualPhoneId}
                  onChange={(e) => setManualPhoneId(e.target.value.replace(/\D/g, ''))}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-slate-900 text-sm outline-hidden transition-all"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Found in Meta Business Suite / Developer Portal &gt; WhatsApp &gt; API Setup.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                WhatsApp Business Account ID (WABA ID)
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Numeric WABA ID (optional)"
                  value={manualWabaId}
                  onChange={(e) => setManualWabaId(e.target.value.replace(/\D/g, ''))}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-slate-900 text-sm outline-hidden transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Meta Access Token (Optional)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  placeholder="Leave blank to use Server System User Token"
                  value={manualAccessToken}
                  onChange={(e) => setManualAccessToken(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-slate-900 outline-hidden transition-all font-mono text-xs"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Token is encrypted at rest and never exposed to browsers. Leave blank only if the server System User Token has access to this WABA asset.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                disabled={isManualSaving}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isManualSaving || !manualPhoneId.trim()}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-semibold shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-2"
              >
                {isManualSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    Connecting...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Verify &amp; Link Number
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* ── FACEBOOK EMBEDDED SIGNUP: 2 DEDICATED CARDS ───── */
          <>
            {serverSecretConfigured === false && (
              <div className="my-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <div className="flex items-center gap-2 font-bold mb-1 text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Server Configuration Missing: META_APP_SECRET</span>
                </div>
                <p className="text-amber-800 leading-relaxed">
                  Add <code>META_APP_SECRET</code>, <code>META_APP_ID</code>, and <code>WHATSAPP_VERIFY_TOKEN</code> in your deployment environment variables before launching Embedded Signup.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
              {/* Card 1: Connect a new WhatsApp number (Standard Cloud API) */}
              <button
                type="button"
                onClick={() => setOnboardingMode('standard')}
                className={`text-left p-5 rounded-2xl border-2 transition-all flex flex-col justify-between ${
                  onboardingMode === 'standard'
                    ? 'border-indigo-600 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-600/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        onboardingMode === 'standard'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {onboardingMode === 'standard' && (
                        <CheckCircle2 className="w-3.5 h-3.5 fill-white text-indigo-600" />
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    Connect a new WhatsApp number
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    For businesses that want to register a new SIM or dedicated number directly with WhatsApp Cloud API.
                  </p>
                </div>
                <span className="inline-block mt-4 text-[11px] font-semibold text-indigo-700">
                  Standard Cloud API • SMS / Call OTP
                </span>
              </button>

              {/* Card 2: Connect existing WhatsApp Business app (Coexistence) */}
              <button
                type="button"
                onClick={() => setOnboardingMode('coexistence')}
                className={`text-left p-5 rounded-2xl border-2 transition-all flex flex-col justify-between ${
                  onboardingMode === 'coexistence'
                    ? 'border-emerald-600 bg-emerald-50/40 shadow-xs ring-1 ring-emerald-600/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        onboardingMode === 'coexistence'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {onboardingMode === 'coexistence' && (
                        <CheckCircle2 className="w-3.5 h-3.5 fill-white text-emerald-600" />
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    Connect your existing WhatsApp Business app
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Keep your existing number, continue using WhatsApp on your phone, and unlock Cloud API automation with Coexistence.
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[10px] font-bold text-emerald-700">
                    Coexistence Mode
                  </span>
                  <span className="text-[10px] font-medium text-emerald-700">
                    No deletion • QR / App confirmation
                  </span>
                </div>
              </button>
            </div>

            {/* Optional Chat History Sync Toggle (Coexistence only) */}
            {onboardingMode === 'coexistence' && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 mb-4 space-y-2">
                <label className="flex items-start gap-2.5 text-xs text-emerald-950 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncHistory}
                    onChange={(e) => setSyncHistory(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded-sm text-emerald-600 border-emerald-300 focus:ring-emerald-500"
                  />
                  <span>
                    <strong className="inline-flex items-center gap-1">
                      <History className="w-3.5 h-3.5" />
                      Sync recent chat history (optional)
                    </strong>{' '}
                    — Requests up to 180 days of 1:1 chat history within Meta&apos;s 24-hour onboarding window. You can decline this on your phone without affecting live messaging.
                  </span>
                </label>
                <p className="text-[11px] text-emerald-800 flex items-start gap-1.5 pl-6">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  Eligibility requires a Meta-verified Tech Provider app with Advanced Access for <code>whatsapp_business_management</code> and <code>whatsapp_business_messaging</code>.
                </p>
              </div>
            )}

            {/* Verification Confirmation */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 mb-5">
              <div className="flex items-center gap-2 mb-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-bold text-slate-800">Verification Requirements</span>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmedRequirement}
                  onChange={(e) => setConfirmedRequirement(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded-sm text-indigo-600 border-slate-300 focus:ring-indigo-500"
                />
                {onboardingMode === 'coexistence' ? (
                  <span>
                    I have access to this active <strong>WhatsApp Business app</strong> on my phone to scan the QR code or approve Meta&apos;s in-app confirmation prompt.
                  </span>
                ) : (
                  <span>
                    I confirm I can receive an <strong>OTP (SMS or Phone Call)</strong> on this number and it is not currently registered on WhatsApp.
                  </span>
                )}
              </label>
            </div>

            {isLaunching && (
              <div className="p-3 mb-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-start gap-2">
                <Loader2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 animate-spin" />
                <div>
                  <strong>Meta Onboarding In Progress:</strong>{' '}
                  {onboardingMode === 'coexistence'
                    ? 'Complete the QR scan or mobile app confirmation inside Meta’s popup. Your existing mobile chats remain active.'
                    : 'Complete the steps in Meta’s popup window to verify and link your new Cloud API number.'}
                </div>
              </div>
            )}

            {/* Action Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <p className="text-[11px] text-slate-400 text-center sm:text-left">
                By continuing, you agree to our{' '}
                <a href="/terms" target="_blank" className="underline hover:text-slate-600">
                  Terms
                </a>{' '}
                and{' '}
                <a href="/privacy" target="_blank" className="underline hover:text-slate-600">
                  Privacy Policy
                </a>
                .
              </p>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLaunching || isSyncing}
                  className="w-1/2 sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleContinueWithFacebook}
                  disabled={isLaunching || isSyncing}
                  className="w-1/2 sm:w-auto px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold shadow-md shadow-blue-200 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {isSyncing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      Linking...
                    </>
                  ) : isLaunching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      Waiting for Meta...
                    </>
                  ) : onboardingMode === 'coexistence' ? (
                    <>
                      <Smartphone className="w-4 h-4" />
                      Connect Business App
                    </>
                  ) : (
                    <>
                      <Phone className="w-4 h-4" />
                      Connect New Number
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
