'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Check,
  CheckCheck,
  Megaphone,
  MousePointer2,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const INCOMING_AD_LEADS = [
  { text: 'Is this in stock?', time: 'Just now' },
  { text: 'Price please', time: '2s ago' },
  { text: 'I want to order', time: '4s ago' },
];

export function AiSuiteSection() {
  const [step, setStep] = useState(0);
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setStep((prev) => (prev + 1) % 6);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  // Derive smooth cycling phases (0..5)
  const campaignLaunched = step >= 1;
  const campaignReadCount = step >= 4 ? '38,940' : step >= 2 ? '38,865' : '38,817';
  const adLeadsVisible = Math.min(3, (step % 4) + 1);
  const adLeadCount = 126 + adLeadsVisible;

  // Sales Agent WhatsApp chat cycle (phases 0..5)
  const showSalesReply = step >= 1;
  const showSalesTyping = step === 0;
  const showOrderCursor = step === 2 || step === 3;
  const clickOrderButton = step === 3;
  const showOrderSuccess = step >= 4;

  // Assistant chat cycle
  const showAssistantPrompt = true;
  const showAssistantTyping = step === 0;
  const showAssistantReport = step >= 1;

  return (
    <section
      id="ai-suite"
      aria-labelledby="ai-suite-heading"
      className="bg-[#06130E] py-20 text-white sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Top Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <Sparkles className="size-3.5" /> AI Suite
          </span>
          <h2
            id="ai-suite-heading"
            className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl"
          >
            Meet Your AI Team for{' '}
            <span className="block text-emerald-400">WhatsApp Marketing</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
            Campaign Agent, Ads Agent, Sales Agent, and AI Assistant. Four AI agents that plan, write, design, and run your WhatsApp marketing, all inside B4U.chat.
          </p>
        </div>

        {/* 2x2 AI Agent Bento Grid */}
        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          {/* 1. AI Campaign Agent */}
          <article
            onMouseEnter={() => setHoveredCard('campaign')}
            onMouseLeave={() => setHoveredCard(null)}
            className="group flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/50 hover:shadow-[0_20px_48px_rgba(16,185,129,0.12)] sm:p-7"
          >
            {/* Interactive Preview Canvas */}
            <div className="relative flex flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 transition-transform duration-300 group-hover:scale-[1.015] sm:p-5 lg:h-[316px]">
              {/* Background Mini Workspace */}
              <div className="relative rounded-xl border border-slate-200/80 bg-white/95 p-3.5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-[10px] font-semibold text-slate-500">
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                    CAMPAIGN AGENT &middot; ONLINE
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">1 Goal</span>
                    <span>2 Audience</span>
                    <span>3 Journey</span>
                    <span>4 Review</span>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">What would you like to promote?</p>
                <div className="relative mt-1 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800">
                  <span className="truncate">Reorder reminder for Glow Serum, 15% off</span>
                  <span
                    className={cn(
                      'relative ml-2 shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold text-white transition-all duration-300',
                      step === 0 || hoveredCard === 'campaign'
                        ? 'scale-95 bg-[#4C39E6] ring-4 ring-[#5E4BF4]/25'
                        : 'bg-[#5E4BF4]',
                    )}
                  >
                    {campaignLaunched ? 'Live' : 'Launch'}
                  </span>
                  {/* Animated Cursor clicking Launch */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute -bottom-3 right-3 z-20 transition-all duration-500',
                      step === 0 || hoveredCard === 'campaign'
                        ? 'translate-x-0 translate-y-0 opacity-100 scale-95'
                        : 'translate-x-4 translate-y-2 opacity-60 scale-100',
                    )}
                  >
                    <MousePointer2 className="size-4 fill-slate-900 text-white drop-shadow-md" />
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    6 AI variations
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                    <Check className="size-3 text-emerald-600" /> Approved by Meta
                  </span>
                </div>
              </div>

              {/* Floating Live Metric Card */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-md">
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative -ml-3.5 size-2 rounded-full bg-emerald-500" />
                    {campaignLaunched ? 'Sending live broadcast…' : 'Preparing broadcast…'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                    <CheckCheck className="size-3 text-sky-500" /> Auto-sync
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-sm font-bold text-slate-900 sm:text-base">49,765</p>
                    <p className="text-[10px] text-slate-500">Sent</p>
                    <div className="mt-1 h-1 w-full rounded-full bg-emerald-500 transition-all duration-700" />
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-sm font-bold text-slate-900 sm:text-base">48,770</p>
                    <p className="text-[10px] text-slate-500">Delivered</p>
                    <div
                      className={cn(
                        'mt-1 h-1 rounded-full bg-emerald-500 transition-all duration-700',
                        campaignLaunched ? 'w-[95%]' : 'w-1/2',
                      )}
                    />
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-sm font-bold text-slate-900 sm:text-base tabular-nums">
                      {campaignReadCount}
                    </p>
                    <p className="text-[10px] text-slate-500">Read</p>
                    <div
                      className={cn(
                        'mt-1 h-1 rounded-full bg-[#5E4BF4] transition-all duration-700',
                        step >= 3 ? 'w-4/5' : 'w-3/5',
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Card Footer Copy */}
            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white transition-colors group-hover:text-emerald-300">
                  AI Campaign Agent
                </h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Broadcast
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Tell AI what you want to promote. Campaign Agent writes your messages, submits templates to Meta and sends broadcasts and follow-ups, while you track results and spend.
              </p>
              <Link
                href="/signup"
                className="mt-auto inline-flex w-fit items-center gap-1.5 pt-5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </article>

          {/* 2. AI Ads Agent */}
          <article
            onMouseEnter={() => setHoveredCard('ads')}
            onMouseLeave={() => setHoveredCard(null)}
            className="group flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/50 hover:shadow-[0_20px_48px_rgba(16,185,129,0.12)] sm:p-7"
          >
            <div className="relative flex flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 transition-transform duration-300 group-hover:scale-[1.015] sm:p-5 lg:h-[316px]">
              <div className="grid items-stretch gap-3 sm:grid-cols-12">
                <div className="relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:col-span-6">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1 text-slate-800">
                      <Megaphone className="size-3 text-[#5E4BF4]" /> Ads Agent
                    </span>
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[#5E4BF4]">
                      Ad Credit: ₹12,500
                    </span>
                  </div>
                  <div className="mt-2.5 rounded-lg border border-amber-200/70 bg-amber-50/70 p-2.5">
                    <p className="text-[10px] font-bold text-slate-800">Glow Botanics &middot; Sponsored</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-900">
                      Your daily glow, bottled
                    </p>
                    <div
                      className={cn(
                        'mt-2 inline-flex items-center rounded-md px-2 py-1 text-[10px] font-semibold text-white transition-all duration-300',
                        step % 2 === 1 || hoveredCard === 'ads'
                          ? 'scale-[0.97] bg-emerald-700 ring-4 ring-emerald-500/20'
                          : 'bg-emerald-600',
                      )}
                    >
                      Send WhatsApp message
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">
                    Women 22–40 &bull; Facebook &amp; Instagram
                  </p>
                  {/* Animated Pointer over Ad CTA */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute right-6 bottom-9 z-20 transition-all duration-500',
                      step % 2 === 1 || hoveredCard === 'ads'
                        ? 'translate-x-0 translate-y-0 opacity-100 scale-95'
                        : 'translate-x-3 translate-y-3 opacity-70 scale-100',
                    )}
                  >
                    <MousePointer2 className="size-4 fill-slate-900 text-white drop-shadow-md" />
                  </span>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-md sm:col-span-6">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                      <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                      Ad is live
                    </div>
                    <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
                      {adLeadCount}
                    </p>
                    <p className="text-[11px] text-slate-500">new WhatsApp chats</p>
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {INCOMING_AD_LEADS.map((lead, idx) => {
                      const active = idx < adLeadsVisible;
                      return (
                        <div
                          key={lead.text}
                          className={cn(
                            'flex items-center justify-between rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all duration-500',
                            active
                              ? 'translate-y-0 border-emerald-200 bg-emerald-50/90 text-emerald-950 opacity-100'
                              : 'translate-y-2 border-slate-100 bg-slate-50 text-slate-400 opacity-35',
                          )}
                        >
                          <span>{lead.text}</span>
                          <span className="text-[9px] text-emerald-700">
                            {active ? lead.time : '...'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white transition-colors group-hover:text-emerald-300">
                  AI Ads Agent
                </h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Ads
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Describe your offer and add your website or product images. Ads Agent creates ad copy and creatives, ready for your review in B4U Ads Manager.
              </p>
              <Link
                href="/signup"
                className="mt-auto inline-flex w-fit items-center gap-1.5 pt-5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </article>

          {/* 3. AI Sales Agent */}
          <article
            onMouseEnter={() => setHoveredCard('sales')}
            onMouseLeave={() => setHoveredCard(null)}
            className="group flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/50 hover:shadow-[0_20px_48px_rgba(16,185,129,0.12)] sm:p-7"
          >
            <div className="flex flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 transition-transform duration-300 group-hover:scale-[1.015] sm:p-5 lg:h-[316px]">
              <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl border-2 border-slate-800 bg-[#EFEAE2] shadow-md">
                <div className="flex items-center justify-between bg-[#075E54] px-3.5 py-2.5 text-white">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-full bg-emerald-400/20 text-[10px] font-bold text-emerald-200">
                      GB
                    </span>
                    <div>
                      <p className="text-xs font-bold leading-tight">Glow Botanics</p>
                      <p className="text-[9px] text-emerald-100">
                        {showSalesTyping ? 'typing…' : 'Business account · AI Agent live'}
                      </p>
                    </div>
                  </div>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold">4s reply</span>
                </div>

                <div className="space-y-2 p-3 text-[11px]">
                  {/* Customer sent message */}
                  <div className="ml-auto flex w-fit max-w-[85%] items-center gap-1.5 rounded-lg rounded-tr-none bg-[#D9FDD3] px-2.5 py-1.5 text-slate-800 shadow-2xs transition-all duration-300">
                    <span>Is this serum good for oily skin?</span>
                    <CheckCheck className="size-3 shrink-0 text-sky-500" />
                  </div>

                  {/* AI typing or full product reply */}
                  {showSalesTyping ? (
                    <div className="w-fit rounded-lg rounded-tl-none bg-white px-3 py-2 shadow-2xs">
                      <span className="mb-1 block text-[9px] font-bold text-[#5E4BF4]">AI Sales Agent</span>
                      <div className="flex items-center gap-1">
                        <span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
                        <span className="size-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
                        <span className="size-1.5 animate-bounce rounded-full bg-slate-400" />
                      </div>
                    </div>
                  ) : (
                    <div className="relative w-fit max-w-[92%] rounded-lg rounded-tl-none bg-white px-2.5 py-1.5 text-slate-800 shadow-2xs transition-all duration-300">
                      <span className="mb-0.5 block text-[9px] font-bold text-[#5E4BF4]">AI Sales Agent</span>
                      Yes! It is lightweight and made for oily skin.
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5">
                        <div>
                          <p className="font-semibold text-slate-900">Vitamin C Glow Serum</p>
                          <p className="text-[10px] text-slate-500">30 ml &middot; ₹749</p>
                        </div>
                        <span
                          className={cn(
                            'relative shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold text-white transition-all duration-200',
                            clickOrderButton || hoveredCard === 'sales'
                              ? 'scale-95 bg-emerald-700 ring-4 ring-emerald-500/25'
                              : 'bg-emerald-600',
                          )}
                        >
                          Order now
                        </span>
                      </div>
                      {/* Animated Cursor tapping Order now */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          'pointer-events-none absolute right-2 -bottom-2 z-20 transition-all duration-500',
                          showOrderCursor || hoveredCard === 'sales'
                            ? 'translate-x-0 translate-y-0 opacity-100'
                            : 'translate-x-4 translate-y-4 opacity-0',
                        )}
                      >
                        <MousePointer2 className="size-4 fill-slate-900 text-white drop-shadow-md" />
                      </span>
                    </div>
                  )}

                  {/* Order Confirmation Toast */}
                  <div
                    className={cn(
                      'flex items-center justify-between rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-all duration-500',
                      showOrderSuccess
                        ? 'translate-y-0 bg-emerald-600/15 text-emerald-950 opacity-100'
                        : 'translate-y-1 bg-slate-200/40 text-slate-500 opacity-50',
                    )}
                  >
                    <span>
                      {showOrderSuccess ? 'Done! Your order is placed' : 'Waiting for customer tap…'}
                    </span>
                    <span>1,283 chats &bull; {showOrderSuccess ? '86' : '85'} orders</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white transition-colors group-hover:text-emerald-300">
                  AI Sales Agent
                </h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Sell
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Put an AI agent on your WhatsApp number. It answers questions, recommends products, qualifies leads and takes orders 24/7, and hands over to your team when needed.
              </p>
              <Link
                href="/signup"
                className="mt-auto inline-flex w-fit items-center gap-1.5 pt-5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </article>

          {/* 4. AI Assistant */}
          <article
            onMouseEnter={() => setHoveredCard('assistant')}
            onMouseLeave={() => setHoveredCard(null)}
            className="group flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/50 hover:shadow-[0_20px_48px_rgba(16,185,129,0.12)] sm:p-7"
          >
            <div className="flex flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 transition-transform duration-300 group-hover:scale-[1.015] sm:p-5 lg:h-[316px]">
              <div className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-md">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                      <Bot className="size-3.5" />
                    </span>
                    <span className="text-xs font-bold text-slate-900">AI Assistant</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                    <TrendingUp className="size-3" /> Live workspace data
                  </span>
                </div>

                {showAssistantPrompt && (
                  <div className="mt-3 flex justify-end">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-700">
                      How did last week&apos;s broadcast do?
                      <CheckCheck className="size-3 text-emerald-600" />
                    </span>
                  </div>
                )}

                {showAssistantTyping ? (
                  <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-5 text-xs text-slate-500">
                    <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:-0.2s]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:-0.1s]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-emerald-500" />
                    <span className="ml-1 text-[11px]">Pulling campaign analytics…</span>
                  </div>
                ) : (
                  <div className="mt-3 rounded-xl border border-slate-200 p-3 transition-all duration-300">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-900">Reorder Reminder &middot; Broadcast</span>
                      <span className="text-slate-400">Last week</span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">2,400</p>
                        <p className="text-[10px] text-slate-500">Sent</p>
                      </div>
                      <div
                        className={cn(
                          'rounded-lg border px-2 py-0.5 transition-all duration-300',
                          showAssistantReport
                            ? 'border-emerald-300 bg-emerald-50/90'
                            : 'border-emerald-200 bg-emerald-50/50',
                        )}
                      >
                        <p className="text-sm font-bold text-emerald-700">78%</p>
                        <p className="text-[10px] text-emerald-700">Read</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{step >= 4 ? '316' : '312'}</p>
                        <p className="text-[10px] text-slate-500">Replied</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="relative mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    {step % 2 === 0 ? 'Add tag "VIP" to replied leads' : 'How can I help?'}
                    <span className="inline-block h-3.5 w-0.5 animate-pulse bg-[#5E4BF4]" />
                  </span>
                  <span
                    className={cn(
                      'grid size-6 place-items-center rounded-full bg-emerald-600 text-white transition-transform duration-200',
                      (step % 2 === 0 || hoveredCard === 'assistant') && 'scale-105 bg-emerald-700',
                    )}
                  >
                    <Send className="size-3" />
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute right-2 -bottom-2 z-20 transition-all duration-500',
                      step % 2 === 0 || hoveredCard === 'assistant'
                        ? 'translate-x-0 translate-y-0 opacity-100'
                        : 'translate-x-3 translate-y-2 opacity-60',
                    )}
                  >
                    <MousePointer2 className="size-4 fill-slate-900 text-white drop-shadow-md" />
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white transition-colors group-hover:text-emerald-300">
                  AI Assistant
                </h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Chat
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Get dashboard tasks done through chat. Find contacts, add tags, pick approved templates and check campaign results in plain words.
              </p>
              <Link
                href="/signup"
                className="mt-auto inline-flex w-fit items-center gap-1.5 pt-5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
