'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { FadeUp, TabCrossfade } from '@/components/motion/primitives';
import { INDUSTRY_SOLUTIONS } from '@/lib/registry';
import { cn } from '@/lib/utils';

const TABS = [
  {
    id: 'ecommerce',
    label: 'E-commerce',
    solutionSlug: 'ecommerce',
    image: '/images/redesign/ecommerce-founder.webp',
    tagline: 'Recover carts, communicate with shoppers and automate orders.',
    cardTitle: 'Order & Cart Journey',
    cardMetric: 'WhatsApp + Store Sync',
    cardNote: 'COD verification & abandoned cart triggers (Coming Soon)',
  },
  {
    id: 'local',
    label: 'Local businesses',
    solutionSlug: 'local-services',
    image: '/images/redesign/local-business-owner.webp',
    tagline: 'Manage enquiries, customers and payments.',
    cardTitle: 'Walk-in & Local Leads',
    cardMetric: 'QR + Click-to-Chat',
    cardNote: 'Capture inquiries & send broadcast offers with opt-outs',
  },
  {
    id: 'agencies',
    label: 'Agencies',
    solutionSlug: 'marketing-agencies',
    image: '/images/redesign/agency-founder.webp',
    tagline: 'Manage multiple clients and automate communication.',
    cardTitle: 'Multi-Workspace RBAC',
    cardMetric: '0% Meta Markup',
    cardNote: 'Isolated client accounts with Owner, Admin & Agent roles',
  },
  {
    id: 'services',
    label: 'Service providers',
    solutionSlug: 'healthcare',
    image: '/images/redesign/service-professional.webp',
    tagline: 'Schedule appointments and send reminders.',
    cardTitle: 'Booking & Triage Flow',
    cardMetric: 'Shared Team Inbox',
    cardNote: 'AI FAQs live today; Google Calendar sync planned',
  },
  {
    id: 'developers',
    label: 'Developers',
    solutionSlug: 'saas',
    image: '/images/redesign/developer-workspace.webp',
    tagline: 'Connect applications through APIs, webhooks and MCP where available.',
    cardTitle: 'REST API + MCP Server',
    cardMetric: '/api/v1 & stdio MCP',
    cardNote: 'Scoped API keys, HMAC webhooks, Codex/Claude/Cursor ready',
  },
] as const;

export function UseCasesSection() {
  const [activeId, setActiveId] = useState<(typeof TABS)[number]['id']>('ecommerce');
  const activeTab = TABS.find((t) => t.id === activeId) ?? TABS[0];
  const solution = INDUSTRY_SOLUTIONS.find((s) => s.slug === activeTab.solutionSlug);

  return (
    <section id="use-case" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <FadeUp className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-[#F6F5F3] px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
            Use Cases
          </span>
          <h2
            className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
            style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.25rem)', lineHeight: 1.06 }}
          >
            Built for the way
            <span className="block text-[#5C554F]">your business works.</span>
          </h2>
        </FadeUp>

        {/* Interactive Rounded Tabs */}
        <div
          role="tablist"
          aria-label="Business use cases"
          className="mt-10 flex flex-wrap items-center justify-center gap-2.5"
        >
          {TABS.map((tab) => {
            const isSelected = tab.id === activeId;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isSelected}
                type="button"
                onClick={() => setActiveId(tab.id)}
                className={cn(
                  'rounded-full border px-5 py-2.5 text-sm font-semibold transition-all duration-200',
                  isSelected
                    ? 'border-[#121212] bg-[#121212] text-white shadow-sm'
                    : 'border-[#E6E0D9] bg-[#F6F5F3] text-[#5C554F] hover:border-[#C34B0B] hover:text-[#121212]',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Crossfading Cinematic Showcase Card */}
        <TabCrossfade tabKey={activeTab.id} className="mt-10">
          <div className="relative overflow-hidden rounded-[28px] border border-[#E6E0D9] bg-[#121212] text-white shadow-[0_24px_60px_rgba(18,18,18,0.14)]">
            <div className="grid min-h-[460px] lg:grid-cols-12">
              <div className="relative z-10 flex flex-col justify-between p-8 sm:p-12 lg:col-span-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-[#F66B21]">
                    {activeTab.label}
                  </span>
                  <h3 className="mt-3 font-display text-2xl font-bold sm:text-4xl">
                    {activeTab.tagline}
                  </h3>
                  {solution && (
                    <ul className="mt-6 space-y-2.5 text-sm text-white/80">
                      {solution.benefits.map((b) => (
                        <li key={b} className="flex items-center gap-2">
                          <CheckCircle2 className="size-4 shrink-0 text-[#F4B942]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href={`/solutions/${activeTab.solutionSlug}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#C34B0B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A63D06]"
                  >
                    Explore {activeTab.label} <ArrowRight className="size-4" />
                  </Link>
                  {solution && (
                    <span className="text-xs text-white/60">
                      Modules: {solution.features.slice(0, 3).join(' • ')}
                    </span>
                  )}
                </div>
              </div>

              <div className="relative min-h-[300px] lg:col-span-6">
                <Image
                  src={activeTab.image}
                  alt={activeTab.label}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#121212]/90 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#121212] lg:via-[#121212]/35 lg:to-transparent"
                />

                {/* Floating Glassmorphic Interface Card */}
                <div className="absolute right-5 bottom-5 left-5 sm:left-auto sm:w-72 rounded-2xl border border-white/20 bg-[#121212]/70 p-4 backdrop-blur-xl">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#F4B942]">
                    <span>{activeTab.cardTitle}</span>
                    <span>Preview</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-bold text-white">
                    {activeTab.cardMetric}
                  </p>
                  <p className="mt-1 text-xs text-white/75">{activeTab.cardNote}</p>
                </div>
              </div>
            </div>
          </div>
        </TabCrossfade>
      </div>
    </section>
  );
}
