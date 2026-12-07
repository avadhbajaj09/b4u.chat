import type { Metadata } from 'next';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Recent product releases, platform upgrades, and improvements across B4U.chat.',
  alternates: { canonical: '/changelog' },
};

const RELEASES = [
  {
    version: 'v0.9.6',
    date: 'December 2026',
    title: 'Clean White & Indigo Platform Refresh + Dynamic WhatsApp API Overview',
    items: [
      'Streamlined the B4U.chat homepage with the crisp #FFFFFF / #5E4BF4 aesthetic, live feature walkthrough videos, and a custom WhatsApp action bar.',
      'Added real-time WhatsApp API Account Overview in the client dashboard (messaging limit, quality rating, account status, payment & verification links).',
    ],
  },
  {
    version: 'v0.9.0',
    date: 'December 2026',
    title: 'B4U Ecosystem, Features Directory, Marketplace & 18 Industry Solutions',
    items: [
      'Centralized product feature, integration, and industry registry powering public & dashboard views.',
      'Interactive /features directory with module, industry, integration, and availability filters.',
      'Integrations Marketplace (/marketplace) and 18 Industry Solution pages (/solutions).',
      'Embedded Signup modal UX improvements and unconfigured-workspace fallback handling.',
    ],
  },
  {
    version: 'v0.8.0',
    date: 'Q4 2026',
    title: 'B4U.chat Launch, AI Agents, MCP Server & Wallet Billing',
    items: [
      'AI Agents with knowledge base, testing playground, handover, and token usage tracking.',
      'Official MCP server (mcp-server/) for Codex, Claude, Cursor, and Gemini agents.',
      'Stripe wallet top-ups, Google Sheets OAuth + Picker automation, and broadcast exclusions.',
    ],
  },
];

export default function ChangelogPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Changelog
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Track verified releases and platform improvements across B4U.chat.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[960px] space-y-6 px-4 sm:px-6 lg:px-8">
          {RELEASES.map((rel) => (
            <article key={rel.version} className="rounded-[24px] border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
                <span className="rounded-full bg-[#5E4BF4]/10 px-3 py-1 text-[#5E4BF4]">{rel.version}</span>
                <span>{rel.date}</span>
              </div>
              <h2 className="mt-3 font-display text-xl font-bold text-slate-900">{rel.title}</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
                {rel.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
