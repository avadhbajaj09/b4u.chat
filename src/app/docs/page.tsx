import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Documentation',
  description:
    'Setup guides for WhatsApp Business Cloud API, Team Inbox, AI Agents, Visual Flows, Campaigns, Google Sheets, Stripe Wallet, and REST/MCP APIs.',
  alternates: { canonical: '/docs' },
};

const DOC_SECTIONS = [
  {
    id: 'whatsapp-setup',
    title: '1. WhatsApp Cloud API Setup',
    body: 'Connect via 1-click Facebook Embedded Signup or Direct API Credentials in Settings → WhatsApp. Set your Webhook Callback URL to https://b4u.chat/api/whatsapp/webhook and match WHATSAPP_VERIFY_TOKEN.',
  },
  {
    id: 'inbox',
    title: '2. Team Inbox & 24h Service Window',
    body: 'Manage real-time customer chats with assignment, internal notes, labels, quick replies, and AI reply drafts. Outside the 24-hour customer service window, B4U enforces approved Meta template messages.',
  },
  {
    id: 'ai-agents',
    title: '3. AI Agents, Knowledge Base & Handover',
    body: 'Add structured knowledge entries in AI Agents, test replies in the Playground, monitor token usage, and rely on automatic handover triggers when a human agent takes over.',
  },
  {
    id: 'flows',
    title: '4. Visual Flows & Automations',
    body: 'Build node-based conversational flows in Flows and rule/schedule-based automations in Automations, with execution logs for every run.',
  },
  {
    id: 'campaigns',
    title: '5. Templates & Campaigns',
    body: 'Draft and submit templates to Meta in Templates, sync approval status automatically, and launch CSV or segment broadcasts with exclusion list protection.',
  },
  {
    id: 'google-sheets',
    title: '6. Google Sheets & Integrations',
    body: 'Connect your Google account via OAuth in Settings → Google Sheets, pick a spreadsheet via Google Picker, and trigger automated WhatsApp messages.',
  },
];

export default function DocsPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              B4U.chat Documentation
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Practical setup guides for connecting WhatsApp Cloud API, configuring AI agents, and integrating your stack.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[1040px] space-y-5 px-4 sm:px-6 lg:px-8">
          {DOC_SECTIONS.map((sec) => (
            <article key={sec.id} id={sec.id} className="rounded-[24px] border border-slate-200 bg-white p-6">
              <h2 className="font-display text-xl font-bold text-slate-900">{sec.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{sec.body}</p>
            </article>
          ))}

          <div className="rounded-[24px] border border-[#5E4BF4]/20 bg-[#5E4BF4]/[0.06] p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Need API or MCP references?</h2>
            <p className="mt-1 text-sm text-slate-600">
              See the <Link href="/developers" className="font-semibold text-[#5E4BF4] underline">Developers hub</Link> or browse the{' '}
              <Link href="/marketplace" className="font-semibold text-[#5E4BF4] underline">Integrations Marketplace</Link>.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
