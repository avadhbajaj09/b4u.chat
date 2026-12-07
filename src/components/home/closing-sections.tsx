'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, MessageSquare, Sparkles } from 'lucide-react';
import {
  AccordionItem,
  FadeUp,
  FloatingCard,
  RolloverButton,
} from '@/components/motion/primitives';
import { StatusBadge } from '@/components/public/status-badge';
import { PRODUCT_MODULES } from '@/lib/registry';
import { cn } from '@/lib/utils';

const FAQS = [
  {
    q: 'How does B4U connect to the WhatsApp Cloud API?',
    a: 'B4U connects directly to Meta’s official WhatsApp Business Cloud API via 1-click Facebook Embedded Signup or Direct API Credentials (Phone Number ID, WABA ID, and permanent token) with 0% Meta message markup.',
  },
  {
    q: 'Can I keep using my existing WhatsApp Business mobile app?',
    a: 'Yes, Meta’s Embedded Signup includes Coexistence Mode ("Use Existing WhatsApp Business Number") where eligible numbers work across both the WhatsApp Business app and B4U Cloud API.',
  },
  {
    q: 'How do B4U AI Agents prevent hallucinations?',
    a: 'B4U AI grounds responses in your workspace Knowledge Base, includes a built-in testing playground, tracks token usage, and pauses automatically when a human agent takes over.',
  },
  {
    q: 'Are Shopify, WooCommerce, and Razorpay live right now?',
    a: 'Shopify and WooCommerce store integrations are marked Coming Soon, while Razorpay, PayPal, PayU, Cashfree, and Eupago in-chat payment links are Planned. Stripe wallet billing and Google Sheets OAuth automations are Available Now.',
  },
  {
    q: 'How does B4U protect workspace data and credentials?',
    a: 'Each workspace is isolated using Supabase Row-Level Security (RLS), integration tokens are encrypted at rest on the server, webhooks verify HMAC signatures, and teams use role-based permissions (Owner, Admin, Agent, Viewer).',
  },
  {
    q: 'Does B4U provide REST APIs and an MCP server?',
    a: 'Yes. B4U includes a versioned REST API (/api/v1/*), scoped API keys, HMAC-SHA256 webhooks, and an official TypeScript MCP server (mcp-server/) compatible with Codex, Claude, Cursor, and Gemini.',
  },
];

export function ClosingSections() {
  const [expandedModule, setExpandedModule] = useState<string | null>('connect');
  const modules = PRODUCT_MODULES.slice(0, 12);

  return (
    <>
      {/* ── Section 11: Complete 12-Module Product Ecosystem ───────────── */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <FadeUp>
              <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-[#F6F5F3] px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
                12 Interconnected Modules
              </span>
              <h2
                className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
                style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', lineHeight: 1.08 }}
              >
                The complete B4U ecosystem
              </h2>
            </FadeUp>

            <Link
              href="/features"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C34B0B] hover:underline"
            >
              Open full Features Directory <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {modules.map((mod) => {
              const isOpen = expandedModule === mod.id;
              return (
                <div
                  key={mod.id}
                  className={cn(
                    'flex flex-col rounded-[22px] border p-6 transition-all duration-300',
                    isOpen
                      ? 'border-[#C34B0B] bg-[#FAF8F5] shadow-[0_14px_34px_rgba(195,75,11,0.08)]'
                      : 'border-[#E6E0D9] bg-white hover:border-[#C34B0B]/50',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5C554F]">
                      {mod.category}
                    </span>
                    <StatusBadge status={mod.status} />
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedModule(isOpen ? null : mod.id)}
                    aria-expanded={isOpen}
                    className="mt-3 flex w-full items-center justify-between text-left"
                  >
                    <h3 className="font-display text-xl font-bold text-[#121212]">{mod.name}</h3>
                    <ChevronDown
                      className={cn(
                        'size-4 shrink-0 text-[#5C554F] transition-transform duration-200',
                        isOpen && 'rotate-180 text-[#C34B0B]',
                      )}
                    />
                  </button>
                  <p className="mt-1.5 text-sm text-[#5C554F]">{mod.tagline}</p>

                  {isOpen && (
                    <ul className="mt-4 space-y-1.5 border-t border-[#E6E0D9] pt-4 text-xs text-[#121212]">
                      {mod.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-[#237B4B]" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <Link
                    href={mod.publicHref}
                    className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-[#C34B0B] hover:underline"
                  >
                    Explore {mod.shortName} <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Section 12: Pricing Preview ────────────────────────────────── */}
      <section id="pricing" className="bg-[#F6F5F3] py-20 sm:py-28">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8">
          <FadeUp className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-white px-3.5 py-1 text-xs font-semibold text-[#237B4B]">
              0% Meta WhatsApp API Markup
            </span>
            <h2
              className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
              style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)', lineHeight: 1.08 }}
            >
              Transparent pricing. Zero message markups.
            </h2>
            <p className="mt-3 text-base text-[#5C554F]">
              Start with a 7-day free trial and pay Meta conversation rates directly.
            </p>
          </FadeUp>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col rounded-[28px] border-2 border-[#C34B0B] bg-white p-8 shadow-[0_20px_50px_rgba(195,75,11,0.1)]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C34B0B]">
                All-in-One Growth Plan
              </span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="font-display text-5xl font-bold text-[#121212]">₹999</span>
                <span className="text-sm text-[#5C554F]">/ month</span>
              </div>
              <p className="mt-2 text-sm text-[#5C554F]">
                Complete workspace access for WhatsApp Cloud API, Inbox, AI Agents, Flows, CRM &amp; Campaigns.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#121212]">
                {[
                  '0% Markup on Meta WhatsApp Cloud API rates',
                  'Multi-agent Inbox & RBAC team permissions',
                  'AI Agents, Knowledge Base & Playground',
                  'Visual Flow Builder & Scheduled Broadcasts',
                  'REST API (/api/v1), Webhooks & Official MCP Server',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#237B4B]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <RolloverButton href="/signup" variant="primary" className="w-full">
                  Start 7-day free trial <ArrowRight className="size-4" />
                </RolloverButton>
              </div>
            </div>

            <div className="flex flex-col rounded-[28px] border border-[#E6E0D9] bg-white p-8">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5C554F]">
                Agency &amp; Enterprise
              </span>
              <div className="mt-4 font-display text-4xl font-bold text-[#121212]">Custom</div>
              <p className="mt-2 text-sm text-[#5C554F]">
                Tailored for multi-workspace agencies, high-volume brands, and dedicated onboarding.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#121212]">
                {[
                  'Isolated client workspaces with RBAC',
                  'Custom API & MCP workflow guidance',
                  'Self-hosted Docker / Hostinger deployment support',
                  'Dedicated technical onboarding',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#237B4B]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-8">
                <RolloverButton href="/contact" variant="dark" className="w-full">
                  Contact Sales
                </RolloverButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 13: FAQs ───────────────────────────────────────────── */}
      <section className="bg-[#F6F5F3] pb-24 pt-6 sm:pb-32">
        <div className="mx-auto grid max-w-[1260px] gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <FadeUp>
              <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-white px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
                Frequently Asked Questions
              </span>
              <h2
                className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
                style={{ fontSize: 'clamp(2rem, 3.8vw, 3.35rem)', lineHeight: 1.08 }}
              >
                Answers to common questions
              </h2>
              <div className="mt-8 rounded-[24px] border border-[#E6E0D9] bg-white p-6">
                <p className="font-display text-lg font-bold text-[#121212]">
                  Need help setting up?
                </p>
                <p className="mt-1.5 text-sm text-[#5C554F]">
                  Read our setup guides or reach out to our team directly.
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <RolloverButton href="/contact" variant="dark" className="h-10 px-5 text-xs">
                    Contact us
                  </RolloverButton>
                  <Link
                    href="/docs"
                    className="inline-flex h-10 items-center rounded-full border border-[#E6E0D9] px-5 text-xs font-semibold text-[#121212] hover:border-[#C34B0B]"
                  >
                    Read Docs
                  </Link>
                </div>
              </div>
            </FadeUp>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {FAQS.map((faq, idx) => (
              <AccordionItem
                key={faq.q}
                question={faq.q}
                answer={faq.a}
                defaultOpen={idx === 0}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ── Section 14: Final Cinematic CTA ────────────────────────────── */}
      <section className="relative overflow-hidden bg-[#121212] py-24 text-white sm:py-32">
        <div className="pointer-events-none absolute inset-0">
          <Image
            src="/images/redesign/final-cta.webp"
            alt="Warm cinematic backdrop for B4U workspace"
            fill
            sizes="100vw"
            className="object-cover opacity-80"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_70%_40%,rgba(246,107,33,0.34),rgba(18,18,18,0.88)_65%,#121212_100%)]"
          />
        </div>

        <div className="relative z-10 mx-auto grid max-w-[1260px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <FadeUp>
              <h2
                className="font-display font-bold tracking-[-0.035em] text-white"
                style={{ fontSize: 'clamp(2.5rem, 5vw, 4.5rem)', lineHeight: 1.04 }}
              >
                Everything your business needs.
                <span className="block text-[#F66B21]">Closer together.</span>
              </h2>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
                Communicate better, automate smarter and manage your business from one connected workspace.
              </p>
              <div className="mt-8 flex flex-wrap gap-3.5">
                <RolloverButton href="/signup" variant="primary" className="h-13 px-7 text-sm">
                  Get started with B4U <ArrowRight className="size-4" />
                </RolloverButton>
                <RolloverButton href="/features" variant="glass" className="h-13 px-6 text-sm">
                  Explore features
                </RolloverButton>
              </div>
            </FadeUp>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-5">
            <FloatingCard duration={6.5}>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-xl">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4B942]">
                  <MessageSquare className="size-4" /> Official WhatsApp Cloud API
                </div>
                <p className="mt-2 font-display text-lg font-bold">
                  0% Meta Markup &bull; Instant Setup
                </p>
              </div>
            </FloatingCard>
            <FloatingCard duration={7.6} delay={0.4}>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-xl">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F66B21]">
                  <Sparkles className="size-4" /> AI + Visual Flows + MCP
                </div>
                <p className="mt-2 font-display text-lg font-bold">
                  12 Modules in One Connected Core
                </p>
              </div>
            </FloatingCard>
          </div>
        </div>
      </section>
    </>
  );
}
