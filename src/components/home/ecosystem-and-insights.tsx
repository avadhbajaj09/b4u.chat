'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Globe2, Orbit } from 'lucide-react';
import {
  AnimatedCounter,
  DigitReel,
  FadeUp,
  RolloverButton,
} from '@/components/motion/primitives';
import { StatusBadge } from '@/components/public/status-badge';
import { INTEGRATIONS_REGISTRY } from '@/lib/registry';

const FEATURED_SLUGS = [
  'meta-whatsapp',
  'instagram',
  'wordpress',
  'woocommerce',
  'shopify',
  'wix',
  'stripe',
  'razorpay',
  'google-sheets',
  'gmail',
  'google-calendar',
  'openai',
  'claude',
  'gemini',
  'github',
  'supabase',
  'vercel',
  'n8n',
  'codex',
  'lovable',
  'cursor',
];

const DEMO_METRICS = [
  { label: 'Campaign delivery (demo)', value: 98, suffix: '%', bar: 98 },
  { label: 'Customer conversations (demo)', value: 1420, suffix: '', bar: 84 },
  { label: 'Conversion tracking (demo)', value: 18, suffix: '%', bar: 68 },
  { label: 'Workflow executions (demo)', value: 4860, suffix: '', bar: 91 },
];

export function EcosystemAndInsights() {
  const integrations = FEATURED_SLUGS.map((slug) =>
    INTEGRATIONS_REGISTRY.find((i) => i.slug === slug),
  ).filter((i): i is NonNullable<typeof i> => Boolean(i));

  return (
    <>
      {/* ── Section 8: Integrations Ecosystem ──────────────────────────── */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
          <FadeUp className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-[#F6F5F3] px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
              Connected Ecosystem
            </span>
            <h2
              className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
              style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.25rem)', lineHeight: 1.06 }}
            >
              Everything you use.
              <span className="block text-[#5C554F]">Now connected.</span>
            </h2>
          </FadeUp>

          {/* Center Hub + Curved SVG Backdrop + Registry Grid */}
          <div className="relative mt-14 rounded-[28px] border border-[#E6E0D9] bg-[#F6F5F3] p-6 sm:p-10">
            <div className="mx-auto mb-8 flex max-w-xs flex-col items-center text-center">
              <div className="grid size-16 place-items-center rounded-2xl bg-[#C34B0B] text-white shadow-[0_14px_34px_rgba(195,75,11,0.35)]">
                <Orbit className="size-8" />
              </div>
              <p className="mt-3 font-display text-lg font-bold text-[#121212]">B4U Core Hub</p>
              <p className="text-xs text-[#5C554F]">
                OAuth, encrypted keys, signed webhooks &amp; MCP
              </p>
            </div>

            <svg
              aria-hidden="true"
              className="pointer-events-none mx-auto mb-4 hidden h-8 w-full max-w-4xl lg:block"
              viewBox="0 0 800 32"
              preserveAspectRatio="none"
            >
              <path
                d="M 400 0 C 400 18, 120 12, 60 32"
                fill="none"
                stroke="#C34B0B"
                strokeOpacity="0.4"
                strokeWidth="2"
                className="b4u-flow-line"
              />
              <path
                d="M 400 0 C 400 18, 680 12, 740 32"
                fill="none"
                stroke="#237B4B"
                strokeOpacity="0.4"
                strokeWidth="2"
                className="b4u-flow-line"
              />
              <line
                x1="400"
                y1="0"
                x2="400"
                y2="32"
                stroke="#C34B0B"
                strokeOpacity="0.45"
                strokeWidth="2"
                className="b4u-flow-line"
              />
            </svg>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {integrations.map((item) => (
                <Link
                  key={item.slug}
                  href={`/marketplace/${item.slug}`}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#E6E0D9] bg-white px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C34B0B]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#121212] group-hover:text-[#C34B0B]">
                      {item.name}
                    </p>
                    <p className="truncate text-[11px] text-[#5C554F]">{item.authMethod}</p>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              ))}
            </div>

            <div className="mt-8 flex justify-center">
              <RolloverButton href="/marketplace" variant="dark">
                Explore all integrations <ArrowRight className="size-4" />
              </RolloverButton>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 9: Business Intelligence ───────────────────────────── */}
      <section className="bg-[#121212] py-20 text-white sm:py-28">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <FadeUp>
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#F4B942]">
                Business Intelligence &bull; Illustrative Demo Data
              </span>
              <h2
                className="mt-4 font-display font-bold tracking-[-0.03em]"
                style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.25rem)', lineHeight: 1.06 }}
              >
                Know what is working.
                <span className="block text-[#F66B21]">Grow with clarity.</span>
              </h2>
            </FadeUp>
            <p className="max-w-md text-sm leading-relaxed text-white/70">
              Monitor campaign delivery, conversation activity, AI token spend, and messaging costs inside your live workspace dashboard. Values below illustrate layout behavior.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_METRICS.map((m) => (
              <div
                key={m.label}
                className="rounded-[24px] border border-white/15 bg-white/[0.04] p-6"
              >
                <p className="text-xs font-medium text-white/65">{m.label}</p>
                <div className="mt-3 font-display text-4xl font-bold text-[#F66B21]">
                  <AnimatedCounter value={m.value} suffix={m.suffix} />
                </div>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C34B0B] to-[#F4B942]"
                    style={{ width: `${m.bar}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Lower Odometer Reels */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              { title: 'AI Token & Cost Tracking', digits: '100', unit: '%', note: 'Live in /agents' },
              { title: 'Meta Markup Charged', digits: '00', unit: '%', note: 'Direct Cloud API rates' },
              { title: 'Payment & Revenue Events', digits: '24', unit: '/7', note: 'Verified webhook layer' },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between rounded-[20px] border border-white/10 bg-white/[0.03] px-6 py-5"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-white/55">{item.note}</p>
                </div>
                <div className="font-display text-3xl font-bold text-[#F4B942]">
                  <DigitReel digits={item.digits} />
                  <span>{item.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Section 10: Global Business Ecosystem ──────────────────────── */}
      <section className="relative overflow-hidden bg-[#F6F5F3] py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1260px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <FadeUp>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E0D9] bg-white px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
                <Globe2 className="size-3.5" /> Multi-Language &amp; Multi-Currency
              </span>
              <h2
                className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
                style={{ fontSize: 'clamp(2.25rem, 4.4vw, 4rem)', lineHeight: 1.06 }}
              >
                Built for businesses
                <span className="block text-[#C34B0B]">everywhere.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#5C554F]">
                Connect your customers, tools and operations across markets, languages and platforms.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E6E0D9] bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5C554F]">
                    Verified App Locales
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#121212]">
                    English &bull; Español &bull; Português &bull; 한국어
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E6E0D9] bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5C554F]">
                    Live Infrastructure
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#121212]">
                    WhatsApp Cloud API &bull; Stripe &bull; Google Sheets
                  </p>
                </div>
              </div>
            </FadeUp>
          </div>

          {/* Illustrative 3D-feel Globe Visual */}
          <div className="relative flex justify-center lg:col-span-6">
            <div className="relative flex size-[320px] items-center justify-center overflow-hidden rounded-full border border-[#E6E0D9] bg-white shadow-[0_30px_90px_rgba(61,22,11,0.14)] sm:size-[420px]">
              <Image
                src="/images/redesign/global-connectivity.webp"
                alt="Illustrative global connectivity backdrop"
                fill
                sizes="420px"
                className="object-cover opacity-85"
              />
              {/* Dotted globe meridians & glowing connectivity nodes */}
              <svg
                aria-hidden="true"
                viewBox="0 0 320 320"
                className="relative z-10 size-full p-6"
              >
                <circle cx="160" cy="160" r="132" fill="none" stroke="#C34B0B" strokeOpacity="0.25" strokeWidth="1.5" />
                <ellipse cx="160" cy="160" rx="70" ry="132" fill="none" stroke="#C34B0B" strokeOpacity="0.22" strokeWidth="1.2" />
                <ellipse cx="160" cy="160" rx="132" ry="52" fill="none" stroke="#C34B0B" strokeOpacity="0.22" strokeWidth="1.2" />
                <path d="M 85 110 Q 160 65 245 125" fill="none" stroke="#C34B0B" strokeWidth="2" className="b4u-flow-line" />
                <path d="M 70 190 Q 165 245 250 175" fill="none" stroke="#237B4B" strokeWidth="2" className="b4u-flow-line" />
                <circle cx="85" cy="110" r="6" fill="#F66B21" />
                <circle cx="245" cy="125" r="6" fill="#C34B0B" />
                <circle cx="70" cy="190" r="5" fill="#237B4B" />
                <circle cx="250" cy="175" r="6" fill="#F4B942" />
              </svg>
              <span className="absolute bottom-5 z-10 rounded-full border border-[#E6E0D9] bg-white/90 px-3 py-1 text-[10px] font-semibold text-[#5C554F] backdrop-blur-xs">
                Illustrative Connectivity Visual
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
