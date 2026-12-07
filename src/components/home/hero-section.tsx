'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  CreditCard,
  Play,
  ShoppingBag,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { FadeUp, FloatingCard, RolloverButton } from '@/components/motion/primitives';
import { PhoneFrame } from '@/components/phone/phone-frame';
import { B4uPhoneScreen } from '@/components/phone/phone-screens';
import { CloudCurveTransition } from './cloud-curve-transition';

export function HeroSection() {
  const [demoOpen, setDemoOpen] = useState(false);

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-[#121212] pt-28 pb-32 text-white sm:pt-36 sm:pb-44"
    >
      {/* Background cinematic studio photo + burnt orange & deep shadow lighting */}
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="/images/redesign/hero-entrepreneur.webp"
          alt="Warm studio lighting backdrop"
          fill
          priority
          sizes="100vw"
          className="object-cover object-right opacity-90"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_68%_65%_at_72%_36%,rgba(244,81,10,0.42),rgba(61,22,11,0.68)_48%,rgba(18,18,18,0.96)_84%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#121212] via-[#121212]/72 to-transparent"
        />
      </div>

      <div className="relative z-10 mx-auto grid max-w-[1260px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
        {/* Left Copy Column */}
        <div className="lg:col-span-6">
          <FadeUp delay={40}>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-md">
              <span className="rounded-full bg-[#F4510A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                B4U
              </span>
              <span className="text-xs font-medium text-white/90">
                A smarter way to run your business
              </span>
            </div>
          </FadeUp>

          <FadeUp delay={120}>
            <h1
              className="mt-6 font-display font-bold tracking-[-0.035em] text-white"
              style={{ fontSize: 'clamp(2.75rem, 6vw, 5.5rem)', lineHeight: 1.01 }}
            >
              Your entire business.
              <span className="block text-[#F66B21]">Connected.</span>
            </h1>
          </FadeUp>

          <FadeUp delay={200}>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/80 sm:text-xl">
              Connect conversations, customers, payments, AI agents and business workflows in one intelligent platform.
            </p>
          </FadeUp>

          <FadeUp delay={280}>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <RolloverButton href="/signup" variant="primary" className="h-13 px-7 text-sm">
                Get started for free <ArrowRight className="h-4 w-4" />
              </RolloverButton>
              <RolloverButton
                variant="glass"
                className="h-13 px-6 text-sm"
                onClick={() => setDemoOpen(true)}
              >
                <Play className="h-3.5 w-3.5 fill-white" /> Watch demo
              </RolloverButton>
            </div>
          </FadeUp>

          <FadeUp delay={350}>
            <div className="mt-8 flex flex-wrap items-center gap-5 text-xs font-medium text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#237B4B]" /> 0% Meta API Markup
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#237B4B]" /> 7-day free trial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#237B4B]" /> Official WhatsApp Cloud API
              </span>
            </div>
          </FadeUp>
        </div>

        {/* Right Product Visualization: Reusable PhoneFrame + Flanking Activity Cards */}
        <div className="relative flex justify-center lg:col-span-6 lg:justify-end">
          <div className="relative w-full max-w-[640px] py-4 sm:px-24">
            <FadeUp delay={180} distance={36}>
              <PhoneFrame screenKey="overview" className="max-w-[290px]">
                <B4uPhoneScreen screen="overview" />
              </PhoneFrame>
            </FadeUp>

            {/* Floating Card 1: Order + Payment (Illustrative Preview) */}
            <FloatingCard
              duration={6.2}
              className="mt-4 w-full sm:mt-0 sm:absolute sm:left-0 sm:bottom-12 sm:w-44"
            >
              <div className="rounded-2xl border border-white/20 bg-[#1B1715]/90 p-3.5 text-white shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F4B942]">
                    <ShoppingBag className="size-3.5" /> Order Sync
                  </span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/70">
                    Preview
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-semibold">Order #4821 Confirmed</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-400">
                  <CreditCard className="size-3" /> Payment verified
                </p>
              </div>
            </FloatingCard>

            {/* Floating Card 2: AI + CRM */}
            <FloatingCard
              duration={7.4}
              delay={0.6}
              className="mt-3 w-full sm:mt-0 sm:absolute sm:right-0 sm:top-10 sm:w-44"
            >
              <div className="rounded-2xl border border-white/20 bg-[#1B1715]/90 p-3.5 text-white shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F66B21]">
                    <UserCheck className="size-3.5" /> CRM Updated
                  </span>
                  <Sparkles className="size-3.5 text-[#F4B942]" />
                </div>
                <p className="mt-1.5 text-xs font-semibold">Stage: Qualified Lead</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/75">
                  <Bot className="size-3 text-[#F66B21]" /> AI reply dispatched
                </p>
              </div>
            </FloatingCard>
          </div>
        </div>
      </div>

      {/* Layered animated clouds + curved warm-white transition */}
      <CloudCurveTransition />

      {/* Interactive Product Walkthrough Modal */}
      {demoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setDemoOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-[28px] border border-[#E6E0D9] bg-[#F6F5F3] p-6 text-[#121212] shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#C34B0B]">
                  Interactive Platform Tour
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold">
                  See how B4U connects your stack
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDemoOpen(false)}
                aria-label="Close demo"
                className="flex size-10 items-center justify-center rounded-full bg-white text-[#121212] shadow-xs hover:bg-[#E6E0D9]"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { title: '1. Connect WhatsApp Cloud API', desc: 'Link via 1-click Facebook Embedded Signup or direct token with 0% markup.', href: '/features/connect' },
                { title: '2. Ground AI on Your Knowledge', desc: 'Test replies in the AI Playground with human handover guardrails.', href: '/features/ai' },
                { title: '3. Build Visual Workflows', desc: 'Automate follow-ups, Google Sheets triggers, and CRM updates.', href: '/features/automation' },
                { title: '4. Launch Campaigns & APIs', desc: 'Sync Meta templates, schedule broadcasts, and connect MCP agents.', href: '/developers' },
              ].map((step) => (
                <Link
                  key={step.href}
                  href={step.href}
                  onClick={() => setDemoOpen(false)}
                  className="rounded-2xl border border-[#E6E0D9] bg-white p-4 transition-colors hover:border-[#C34B0B]"
                >
                  <p className="font-display text-sm font-bold text-[#121212]">{step.title}</p>
                  <p className="mt-1 text-xs text-[#5C554F]">{step.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
