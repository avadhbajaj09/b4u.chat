import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Blog — WhatsApp Automation, AI & Commerce Guides',
  description:
    'Practical guides on WhatsApp Cloud API automation, 0% markup messaging, AI agents, WooCommerce & Shopify workflows, and MCP integrations.',
  alternates: { canonical: '/blog' },
};

const ARTICLES = [
  {
    category: 'WhatsApp Cloud API',
    title: 'How 0% Meta API Markup Saves Growing Businesses 20%–50% on Campaigns',
    summary: 'Understand Meta’s direct conversation pricing vs BSP markups and how direct Cloud API onboarding works.',
    href: '/pricing',
  },
  {
    category: 'AI & MCP',
    title: 'Connecting Codex, Claude, and Cursor to Your WhatsApp Workspace via MCP',
    summary: 'How B4U’s Model Context Protocol server lets AI assistants read threads, reply safely, and manage templates.',
    href: '/developers#mcp',
  },
  {
    category: 'Workflow Automation',
    title: 'Designing WhatsApp Customer Journeys with Visual Flows & Google Sheets',
    summary: 'Combine drag-and-drop flow nodes with Google Sheets triggers for zero-code lead follow-ups.',
    href: '/docs#flows',
  },
  {
    category: 'E-commerce Growth',
    title: 'Reducing COD RTO Losses and Recovering Abandoned Carts on WhatsApp',
    summary: 'Practical automation blueprints for Shopify and WooCommerce stores.',
    href: '/solutions/ecommerce',
  },
];

export default function BlogPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              B4U.chat Blog &amp; Guides
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
              Playbooks on WhatsApp automation, AI agents, workflow design, and developer integrations.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto grid max-w-[1140px] gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
          {ARTICLES.map((post) => (
            <Link
              key={post.title}
              href={post.href}
              className="group flex flex-col justify-between rounded-[24px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5E4BF4]"
            >
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5E4BF4]">
                  {post.category}
                </span>
                <h2 className="mt-2 font-display text-lg font-bold text-slate-900 group-hover:text-[#5E4BF4]">
                  {post.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600">{post.summary}</p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#5E4BF4]">
                Read guide <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
