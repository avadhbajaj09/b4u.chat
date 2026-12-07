'use client';

import Link from 'next/link';
import { ArrowRight, Bot, Check, Megaphone, Send, Sparkles, TrendingUp } from 'lucide-react';

export function AiSuiteSection() {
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
          <article className="flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 sm:p-7">
            {/* Interactive Preview Canvas */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 sm:p-5">
              {/* Background Mini Workspace */}
              <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3.5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-[10px] font-semibold text-slate-500">
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="size-2 rounded-full bg-emerald-500" />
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
                <div className="mt-1 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800">
                  <span className="truncate">Reorder reminder for Glow Serum, 15% off</span>
                  <span className="ml-2 shrink-0 rounded bg-[#5E4BF4] px-2 py-0.5 text-[10px] font-semibold text-white">
                    Launch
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
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Campaign is live
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-sm font-bold text-slate-900 sm:text-base">49,765</p>
                    <p className="text-[10px] text-slate-500">Sent</p>
                    <div className="mt-1 h-1 w-full rounded-full bg-emerald-500" />
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-sm font-bold text-slate-900 sm:text-base">48,770</p>
                    <p className="text-[10px] text-slate-500">Delivered</p>
                    <div className="mt-1 h-1 w-[95%] rounded-full bg-emerald-500" />
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="text-sm font-bold text-slate-900 sm:text-base">38,817</p>
                    <p className="text-[10px] text-slate-500">Read</p>
                    <div className="mt-1 h-1 w-4/5 rounded-full bg-[#5E4BF4]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Card Footer Copy */}
            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white">AI Campaign Agent</h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Broadcast
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Tell AI what you want to promote. Campaign Agent writes your messages, submits templates to Meta and sends broadcasts and follow-ups, while you track results and spend.
              </p>
              <Link
                href="/signup"
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4" />
              </Link>
            </div>
          </article>

          {/* 2. AI Ads Agent */}
          <article className="flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 sm:p-7">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:col-span-6">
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
                    <div className="mt-2 inline-flex items-center rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white">
                      Send WhatsApp message
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">
                    Women 22–40 &bull; Facebook &amp; Instagram
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-md sm:col-span-6">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <span className="size-2 rounded-full bg-emerald-500" />
                    Ad is live
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">128</p>
                  <p className="text-[11px] text-slate-500">new WhatsApp chats</p>
                  <div className="mt-2.5 space-y-1.5">
                    {['Is this in stock?', 'Price please', 'I want to order'].map((q) => (
                      <div
                        key={q}
                        className="rounded-lg border border-emerald-100 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-900"
                      >
                        {q}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white">AI Ads Agent</h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Ads
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Describe your offer and add your website or product images. Ads Agent creates ad copy and creatives, ready for your review in B4U Ads Manager.
              </p>
              <Link
                href="/signup"
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4" />
              </Link>
            </div>
          </article>

          {/* 3. AI Sales Agent */}
          <article className="flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 sm:p-7">
            <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 sm:p-5">
              <div className="mx-auto max-w-sm overflow-hidden rounded-2xl border-2 border-slate-800 bg-[#EFEAE2] shadow-md">
                <div className="flex items-center justify-between bg-[#075E54] px-3.5 py-2.5 text-white">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-full bg-emerald-400/20 text-[10px] font-bold text-emerald-200">
                      GB
                    </span>
                    <div>
                      <p className="text-xs font-bold leading-tight">Glow Botanics</p>
                      <p className="text-[9px] text-emerald-100">Business account &middot; AI Agent live</p>
                    </div>
                  </div>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold">4s reply</span>
                </div>

                <div className="space-y-2 p-3 text-[11px]">
                  <div className="ml-auto w-fit max-w-[85%] rounded-lg rounded-tr-none bg-[#D9FDD3] px-2.5 py-1.5 text-slate-800 shadow-2xs">
                    Is this serum good for oily skin?
                  </div>
                  <div className="w-fit max-w-[90%] rounded-lg rounded-tl-none bg-white px-2.5 py-1.5 text-slate-800 shadow-2xs">
                    <span className="mb-0.5 block text-[9px] font-bold text-[#5E4BF4]">AI Sales Agent</span>
                    Yes! It is lightweight and made for oily skin.
                    <div className="mt-1.5 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5">
                      <div>
                        <p className="font-semibold text-slate-900">Vitamin C Glow Serum</p>
                        <p className="text-[10px] text-slate-500">30 ml &middot; ₹749</p>
                      </div>
                      <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Order now
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-emerald-600/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-900">
                    <span>Done! Your order is placed</span>
                    <span>1,283 chats &bull; 85 orders</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white">AI Sales Agent</h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Sell
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Put an AI agent on your WhatsApp number. It answers questions, recommends products, qualifies leads and takes orders 24/7, and hands over to your team when needed.
              </p>
              <Link
                href="/signup"
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4" />
              </Link>
            </div>
          </article>

          {/* 4. AI Assistant */}
          <article className="flex flex-col overflow-hidden rounded-3xl border border-emerald-500/20 bg-[#0A1D16] p-6 sm:p-7">
            <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAFBF1] to-[#F3F1FF] p-4 text-slate-900 sm:p-5">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-md">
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

                <div className="mt-3 flex justify-end">
                  <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-700">
                    How did last week&apos;s broadcast do?
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-900">Reorder Reminder &middot; Broadcast</span>
                    <span className="text-slate-400">Last week</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">2,400</p>
                      <p className="text-[10px] text-slate-500">Sent</p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2 py-0.5">
                      <p className="text-sm font-bold text-emerald-700">78%</p>
                      <p className="text-[10px] text-emerald-700">Read</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">312</p>
                      <p className="text-[10px] text-slate-500">Replied</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-400">
                  <span>How can I help?</span>
                  <span className="grid size-6 place-items-center rounded-full bg-emerald-600 text-white">
                    <Send className="size-3" />
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-1 flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-white">AI Assistant</h3>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Chat
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Get dashboard tasks done through chat. Find contacts, add tags, pick approved templates and check campaign results in plain words.
              </p>
              <Link
                href="/signup"
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                Start for FREE <ArrowRight className="size-4" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
