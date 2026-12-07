import type { Metadata } from 'next';
import { ArrowRight, Check } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp, RolloverButton } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Pricing — 0% Meta API Markup',
  description:
    'Transparent SaaS pricing for B4U.chat with 0% Meta WhatsApp API markup, multi-agent inbox, AI agents, CRM pipelines, and developer APIs.',
  alternates: { canonical: '/pricing' },
};

const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Does B4U.chat add any markup on Meta WhatsApp API fees?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. B4U.chat charges 0% markup on Meta WhatsApp Cloud API conversation rates.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a free trial?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes, you can start with a 7-day free trial and connect your official WhatsApp Business number via Facebook Embedded Signup or Direct API Credentials.',
      },
    },
  ],
};

export default function PricingPage() {
  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />
      <section className="border-b border-slate-200 bg-white py-16 text-center sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
              0% Meta WhatsApp API Markup
            </span>
            <h1
              className="mt-4 font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Simple plans built to scale with your business
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Stop paying 20%–50% BSP markups on every WhatsApp message. Pay Meta directly and get your entire business connected.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-16">
        <div className="mx-auto grid max-w-[1040px] gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="flex flex-col rounded-[28px] border-2 border-[#5E4BF4] bg-white p-8 shadow-[0_20px_50px_rgba(94,75,244,0.12)]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E4BF4]">
              All-in-One Growth Plan
            </span>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-5xl font-bold text-slate-900">₹999</span>
              <span className="text-sm text-slate-500">/ month</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Everything you need to run WhatsApp Cloud API, team inbox, AI agents, CRM pipelines, and campaigns.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-800">
              {[
                '0% Markup on Meta WhatsApp API rates',
                'Multi-agent shared Team Inbox & role permissions',
                'AI Agents, Knowledge Base & Testing Playground',
                'Visual Flow Builder & Scheduled Campaigns',
                'Contacts, Custom Fields & Kanban Pipelines',
                'REST API, Signed Webhooks & Official MCP Server',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <RolloverButton href="/signup" variant="primary" className="w-full">
                Start 7-day free trial <ArrowRight className="h-4 w-4" />
              </RolloverButton>
            </div>
          </div>

          <div className="flex flex-col rounded-[28px] border border-slate-200 bg-white p-8">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Agency &amp; Enterprise
            </span>
            <div className="mt-4 font-display text-4xl font-bold text-slate-900">Custom</div>
            <p className="mt-2 text-sm text-slate-600">
              For multi-client agencies, high-volume brands, and teams requiring dedicated onboarding or custom workspaces.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-800">
              {[
                'Multiple isolated client workspaces',
                'Granular RBAC (Owner, Admin, Agent, Viewer)',
                'Dedicated API & MCP integration support',
                'Self-hosting & Docker deployment guidance',
                'Priority onboarding & architecture review',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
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
      </section>
    </PublicShell>
  );
}
