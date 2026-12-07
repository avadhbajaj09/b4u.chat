import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Code2,
  CreditCard,
  Globe,
  Layers,
  MessageSquare,
  Plus,
  ShoppingBag,
  Sparkles,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { IntegrationsMarketplace } from '@/components/public/integrations-marketplace';
import { PublicWhatsAppTools } from '@/components/public/public-whatsapp-tools';

export const metadata: Metadata = {
  title: 'B4U.chat Integrations — Automated Notifications on WhatsApp',
  description:
    'Explore 45+ native & webhook WhatsApp Business API integrations across E-commerce, Stripe, Razorpay, Shopify, WooCommerce, Google Sheets, Zapier, n8n, CRM & AI platforms.',
  alternates: { canonical: '/marketplace' },
};

const FEATURED_INTEGRATIONS = [
  {
    name: 'API Integration',
    badge: 'FREE',
    color: 'bg-slate-900 text-white',
    icon: Code2,
    desc: 'Connect your APIs and automate WhatsApp template & alert notifications from any CRM or backend.',
    cta: 'API Reference Docs',
    href: '/developers',
  },
  {
    name: 'Stripe × B4U.chat',
    badge: 'LIVE',
    color: 'bg-[#5E4BF4] text-white',
    icon: CreditCard,
    desc: 'Process global card & wallet payments with Stripe Checkout and send instant receipts on WhatsApp.',
    cta: 'Learn More',
    href: '/marketplace/stripe',
  },
  {
    name: 'Shopify WhatsApp Integration',
    badge: 'COMMERCE',
    color: 'bg-emerald-600 text-white',
    icon: ShoppingBag,
    desc: 'Automate abandoned checkout recovery, COD order confirmation & live shipping updates.',
    cta: 'Learn More',
    href: '/marketplace/shopify',
  },
  {
    name: 'WooCommerce',
    badge: 'COMMERCE',
    color: 'bg-violet-600 text-white',
    icon: ShoppingBag,
    desc: 'Drive higher store revenue with automated order status alerts and cart recovery workflows.',
    cta: 'Learn More',
    href: '/marketplace/woocommerce',
  },
  {
    name: 'Razorpay × B4U.chat',
    badge: 'PAYMENTS',
    color: 'bg-sky-600 text-white',
    icon: CreditCard,
    desc: 'Send payment links and GST invoices on WhatsApp instantly as they are generated.',
    cta: 'Learn More',
    href: '/marketplace/razorpay',
  },
  {
    name: 'Google Sheets × B4U.chat',
    badge: 'NATIVE OAUTH',
    color: 'bg-emerald-700 text-white',
    icon: Layers,
    desc: 'Connect spreadsheets in seconds via Google Picker and send automated WhatsApp updates on row changes.',
    cta: 'Learn More',
    href: '/marketplace/google-sheets',
  },
  {
    name: 'Zapier',
    badge: 'AUTOMATION',
    color: 'bg-orange-500 text-white',
    icon: Zap,
    desc: 'Connect HubSpot, Typeform, Shopify & 5,000+ cloud apps with B4U signed webhooks and REST APIs.',
    cta: 'Learn More',
    href: '/marketplace/zapier',
  },
  {
    name: 'Pabbly Connect × B4U.chat',
    badge: 'AUTOMATION',
    color: 'bg-teal-600 text-white',
    icon: Workflow,
    desc: 'Connect cross-app workflows via Pabbly webhooks and automate WhatsApp lead notifications.',
    cta: 'Learn More',
    href: '/developers#webhooks',
  },
  {
    name: 'n8n Workflow Engine',
    badge: 'AUTOMATION',
    color: 'bg-rose-600 text-white',
    icon: Webhook,
    desc: 'Build custom visual automations and AI pipelines connected directly to your B4U workspace.',
    cta: 'Learn More',
    href: '/marketplace/n8n',
  },
  {
    name: 'PayU × B4U.chat',
    badge: 'PAYMENTS',
    color: 'bg-lime-600 text-white',
    icon: CreditCard,
    desc: 'Send automated PayU payment links and confirmation messages inside WhatsApp chats.',
    cta: 'Learn More',
    href: '/marketplace/payu',
  },
  {
    name: 'Google Forms × B4U.chat',
    badge: 'LEAD CAPTURE',
    color: 'bg-purple-600 text-white',
    icon: MessageSquare,
    desc: 'Reply automatically on WhatsApp the instant a lead submits your Google Form.',
    cta: 'Learn More',
    href: '/marketplace/google-forms',
  },
  {
    name: 'OpenCart & Custom Stores',
    badge: 'WEBHOOK',
    color: 'bg-cyan-600 text-white',
    icon: Globe,
    desc: 'Automate order notifications, dispatch tracking & customer follow-ups from OpenCart via webhooks.',
    cta: 'Learn More',
    href: '/developers#webhooks',
  },
  {
    name: 'WebEngage & CleverTap',
    badge: 'MARKETING',
    color: 'bg-indigo-600 text-white',
    icon: Sparkles,
    desc: 'Trigger approved WhatsApp broadcasts from customer engagement campaigns via REST & webhook hooks.',
    cta: 'Learn More',
    href: '/developers',
  },
  {
    name: 'HubSpot CRM',
    badge: 'CRM',
    color: 'bg-orange-600 text-white',
    icon: Layers,
    desc: 'Sync contacts, deal stages, and two-way WhatsApp conversations with HubSpot CRM.',
    cta: 'Learn More',
    href: '/marketplace/hubspot',
  },
  {
    name: 'Make (Integromat)',
    badge: 'AUTOMATION',
    color: 'bg-fuchsia-600 text-white',
    icon: Workflow,
    desc: 'Design multi-step routing scenarios that push leads and template triggers into B4U.chat.',
    cta: 'Learn More',
    href: '/marketplace/make',
  },
  {
    name: 'Request an Integration',
    badge: 'CUSTOM',
    color: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    icon: Plus,
    desc: "Can't find the tool you need? Message our team and we'll help connect it via API, MCP, or webhook.",
    cta: 'Request an Integration',
    href: 'https://wa.me/918878933778?text=Hi%20B4U.chat%2C%20I%20would%20like%20to%20request%20an%20integration.',
    external: true,
  },
];

const HERO_TILES = [
  'Shopify',
  'Stripe',
  'Razorpay',
  'Zapier',
  'WooCommerce',
  'PayU',
  'Google Sheets',
  'n8n',
];

export default function MarketplacePage() {
  return (
    <PublicShell>
      {/* ── Hero Section ──────────────────────────────────────────────── */}
      <section className="border-b border-slate-200 bg-white py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center rounded-full border border-[#5E4BF4]/20 bg-[#EEF2FF] px-3.5 py-1 text-xs font-semibold text-[#5E4BF4]">
              B4U Ecosystem &bull; Webhooks, REST API &amp; MCP
            </span>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.08]">
              B4U Integrations:{' '}
              <span className="block text-[#5E4BF4]">Automated Notifications on WhatsApp</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Connect your e-commerce store, payment gateway, CRM, Google Sheets, Pabbly, Zapier, n8n, or custom backend to trigger automated WhatsApp messages in real time.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
              >
                Start for FREE <ArrowRight className="size-4" />
              </Link>
              <a
                href="https://wa.me/918878933778?text=Hi%20B4U.chat%2C%20I%20would%20like%20to%20request%20an%20integration."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
              >
                Request an Integration
              </a>
            </div>
          </div>

          {/* Tilted Ecosystem Hub Visual */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-[#F8FAFF] via-[#EEF2FF]/60 to-emerald-50/60 p-6 sm:p-8">
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {HERO_TILES.slice(0, 4).map((name) => (
                  <div
                    key={name}
                    className="flex h-16 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-3 text-xs font-bold text-slate-700 shadow-xs"
                  >
                    {name}
                  </div>
                ))}
                <div className="col-span-1 flex h-16 items-center justify-center rounded-2xl border-2 border-[#5E4BF4] bg-[#5E4BF4] px-3 text-sm font-extrabold text-white shadow-md">
                  b4u.chat
                </div>
                {HERO_TILES.slice(4, 8).map((name) => (
                  <div
                    key={name}
                    className="flex h-16 items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-3 text-xs font-bold text-slate-700 shadow-xs"
                  >
                    {name}
                  </div>
                ))}
              </div>
              <p className="mt-5 text-center text-xs font-medium text-slate-500">
                REST API &bull; HMAC-SHA256 Signed Webhooks &bull; Native OAuth &bull; MCP Server
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Featured 4-Column Integrations Grid ───────────────────────── */}
      <section className="bg-slate-50/70 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED_INTEGRATIONS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.name}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#5E4BF4]/50 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`grid size-10 place-items-center rounded-xl ${item.color}`}>
                        <Icon className="size-5" />
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        {item.badge}
                      </span>
                    </div>
                    <h2 className="mt-4 font-display text-base font-bold leading-snug text-slate-900">
                      {item.name}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                  </div>

                  <div className="mt-5 pt-2">
                    {item.external ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
                      >
                        {item.cta}
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
                      >
                        {item.cta}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Tools that Drive Users to WhatsApp ────────────────────────── */}
      <PublicWhatsAppTools />

      {/* ── Full Searchable Directory (48+ Ecosystem Entries) ─────────── */}
      <section className="border-t border-slate-200 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Browse the Complete B4U Integration Directory
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Filter by category, availability status, or keyword across all e-commerce, payment, Google Workspace, CRM, and AI connectors.
            </p>
          </div>
          <IntegrationsMarketplace />
        </div>
      </section>

      {/* ── Get Started CTA Strip ─────────────────────────────────────── */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900">
              Get Started with B4U.chat Platform
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Broadcast messages, automate alerts via webhooks &amp; APIs, and run AI chatbots on the official WhatsApp Business API.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Start for FREE <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:border-[#5E4BF4] hover:text-[#5E4BF4]"
            >
              Request a live demo
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
