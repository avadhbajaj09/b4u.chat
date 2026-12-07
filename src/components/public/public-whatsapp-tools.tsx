'use client';

import { useState, type FormEvent } from 'react';
import { Check, Copy, Link2, MessageSquarePlus, QrCode } from 'lucide-react';

export function PublicWhatsAppTools() {
  const [activeTool, setActiveTool] = useState<'link' | 'button' | null>(null);
  const [phone, setPhone] = useState('918878933778');
  const [message, setMessage] = useState('Hi! I would like to know more about your products.');
  const [buttonLabel, setButtonLabel] = useState('Chat on WhatsApp');
  const [generatedUrl, setGeneratedUrl] = useState<string>('');
  const [generatedQr, setGeneratedQr] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phone.trim().replace(/[\s()+-]/g, '');
    if (!/^[1-9][0-9]{6,14}$/.test(digits)) {
      setError('Enter a valid phone number with country code (e.g. +91 98765 43210).');
      return;
    }
    setError('');
    const url = new URL(`https://wa.me/${digits}`);
    if (message.trim()) {
      url.searchParams.set('text', message.trim());
    }
    setGeneratedUrl(url.href);
    try {
      const { toDataURL } = await import('qrcode');
      const qr = await toDataURL(url.href, { width: 220, margin: 2 });
      setGeneratedQr(qr);
    } catch {
      setGeneratedQr('');
    }
  };

  const widgetHtml = generatedUrl
    ? `<a href="${generatedUrl}" target="_blank" rel="noopener noreferrer" style="position:fixed;right:20px;bottom:20px;z-index:9999;background:#25D366;color:#fff;padding:12px 20px;border-radius:999px;font:600 14px system-ui,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,0.18)">${buttonLabel.replace(/[<>&"]/g, '') || 'Chat on WhatsApp'}</a>`
    : '';

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <section id="whatsapp-tools" className="border-t border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Tools that Drive Users to WhatsApp
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
            Create unlimited FREE WhatsApp links, QR codes, and personalized chat buttons for your website.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="flex flex-col items-center rounded-3xl border border-slate-200 bg-slate-50/70 p-8 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-[#EEF2FF] text-[#5E4BF4]">
              <Link2 className="size-7" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-slate-900">WhatsApp Links</h3>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              Create unlimited WhatsApp links &amp; scannable QR codes you can share via social media, ads, offline flyers &amp; bio links.
            </p>
            <button
              type="button"
              onClick={() => setActiveTool('link')}
              className="mt-6 inline-flex items-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Create Now
            </button>
          </div>

          <div className="flex flex-col items-center rounded-3xl border border-slate-200 bg-slate-50/70 p-8 text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <MessageSquarePlus className="size-7" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
              WhatsApp Personalised Button
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              Create URL &amp; prefilled personalised WhatsApp chat widget HTML for your website in under 2 minutes.
            </p>
            <button
              type="button"
              onClick={() => setActiveTool('button')}
              className="mt-6 inline-flex items-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Create Now
            </button>
          </div>
        </div>

        {activeTool && (
          <div className="mt-8 rounded-3xl border border-[#5E4BF4]/25 bg-white p-6 shadow-md sm:p-8">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="font-display text-lg font-bold text-slate-900">
                  {activeTool === 'link'
                    ? 'Free WhatsApp Link & QR Generator'
                    : 'Free Personalized Website WhatsApp Button'}
                </h4>
                <p className="text-xs text-slate-500">
                  Instant client-side generator — no signup required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTool(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleGenerate} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="tool-phone" className="block text-xs font-semibold text-slate-700">
                  WhatsApp Number (with country code)
                </label>
                <input
                  id="tool-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                />
              </div>

              {activeTool === 'button' && (
                <div>
                  <label htmlFor="tool-label" className="block text-xs font-semibold text-slate-700">
                    Website Button Label
                  </label>
                  <input
                    id="tool-label"
                    type="text"
                    value={buttonLabel}
                    onChange={(e) => setButtonLabel(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label htmlFor="tool-msg" className="block text-xs font-semibold text-slate-700">
                  Prefilled Welcome Message
                </label>
                <input
                  id="tool-msg"
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
                />
              </div>

              {error && <p className="text-xs font-medium text-red-600 sm:col-span-2">{error}</p>}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5E4BF4] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4E3CE0]"
                >
                  <QrCode className="size-4" />
                  Generate {activeTool === 'link' ? 'WhatsApp Link & QR' : 'Button Code'}
                </button>
              </div>
            </form>

            {generatedUrl && (
              <div className="mt-6 grid gap-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-[1fr_auto]">
                <div className="min-w-0 space-y-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-700">Generated WhatsApp Link</span>
                    <div className="mt-1 flex gap-2">
                      <input
                        readOnly
                        value={generatedUrl}
                        aria-label="Generated WhatsApp Link"
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => copyText('link', generatedUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#5E4BF4]"
                      >
                        {copiedKey === 'link' ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                        {copiedKey === 'link' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  {activeTool === 'button' && (
                    <div>
                      <span className="text-xs font-semibold text-slate-700">Embed HTML Snippet</span>
                      <div className="mt-1 flex gap-2">
                        <textarea
                          readOnly
                          rows={2}
                          value={widgetHtml}
                          aria-label="Embed HTML Snippet"
                          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => copyText('html', widgetHtml)}
                          className="inline-flex h-fit items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#5E4BF4]"
                        >
                          {copiedKey === 'html' ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                          {copiedKey === 'html' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {generatedQr && (
                  <div className="flex flex-col items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={generatedQr}
                      alt="WhatsApp Link QR Code"
                      width={120}
                      height={120}
                      className="rounded-xl border border-slate-200 bg-white p-1"
                    />
                    <a
                      href={generatedQr}
                      download="b4u-whatsapp-qr.png"
                      className="text-xs font-semibold text-[#5E4BF4] hover:underline"
                    >
                      Download QR
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
