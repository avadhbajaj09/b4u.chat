'use client';

import { useState } from 'react';
import { ArrowUp, Sparkles } from 'lucide-react';

const ADMIN_WHATSAPP_NUMBER = '918878933778';

export const PRESET_WHATSAPP_MESSAGES = [
  'Send bulk WhatsApp messages',
  'Get the WhatsApp API',
  'Reply to Facebook ad leads',
  'Build a WhatsApp chatbot',
  'Follow up automatically',
] as const;

export function buildAdminWhatsAppUrl(message: string): string {
  const clean = message.trim() || 'Hi, I would like to learn more about B4U.chat';
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(clean)}`;
}

export function WhatsAppSearchWidget() {
  const [message, setMessage] = useState('');

  const openWhatsApp = (text: string) => {
    const url = buildAdminWhatsAppUrl(text);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    openWhatsApp(message);
  };

  return (
    <div className="mx-auto max-w-3xl text-center">
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
        What do you want to do on{' '}
        <span className="text-[#5E4BF4]">WhatsApp?</span>
      </h2>

      <form onSubmit={handleSubmit} className="mt-7">
        <div className="flex items-center gap-3 rounded-full border border-[#5E4BF4]/20 bg-white py-2.5 pr-2.5 pl-5 shadow-[0_14px_45px_rgba(94,75,244,0.16)] transition-shadow focus-within:border-[#5E4BF4] focus-within:shadow-[0_16px_50px_rgba(94,75,244,0.24)]">
          <Sparkles aria-hidden="true" className="size-5 shrink-0 text-[#5E4BF4]" />
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe what you want to do..."
            aria-label="Write a custom WhatsApp message"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
          />
          <button
            type="submit"
            aria-label="Send message on WhatsApp"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#5E4BF4] text-white shadow-sm transition-transform duration-150 hover:scale-105 hover:bg-[#4E3CE0]"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
      </form>

      {/* 5 Pre-built Quick Message Pills */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {PRESET_WHATSAPP_MESSAGES.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setMessage(preset);
              openWhatsApp(preset);
            }}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:border-[#5E4BF4] hover:bg-[#F5F3FF] hover:text-[#5E4BF4]"
          >
            {preset}
          </button>
        ))}
      </div>
    </div>
  );
}
