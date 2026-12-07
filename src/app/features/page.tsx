import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public/public-shell';
import { FeaturesDirectory } from '@/components/public/features-directory';
import { StatusBadge } from '@/components/public/status-badge';
import { FadeUp, RolloverButton } from '@/components/motion/primitives';
import { PRODUCT_MODULES } from '@/lib/registry';
import { ArrowRight } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Features Directory',
  description:
    'Explore every B4U.chat capability across WhatsApp Cloud API, Team Inbox, AI Agents, Visual Workflows, CRM, Campaigns, Payments, and Developer APIs.',
  alternates: { canonical: '/features' },
};

export default function FeaturesPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
          <FadeUp className="max-w-3xl">
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-semibold text-[#5E4BF4]">
              B4U Product Ecosystem
            </span>
            <h1
              className="mt-4 font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Every capability, transparently statused
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Filter every B4U feature by product module, industry, integration, and live release status. Features marked{' '}
              <strong className="text-slate-900">Available Now</strong> are verified live in the platform today.
            </p>
          </FadeUp>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {PRODUCT_MODULES.map((mod) => (
              <Link
                key={mod.id}
                href={mod.publicHref}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 transition-colors hover:border-[#5E4BF4] hover:bg-white hover:text-[#5E4BF4]"
              >
                <span>{mod.name}</span>
                <StatusBadge status={mod.status} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
          <FeaturesDirectory />
        </div>
      </section>

      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Ready to connect your WhatsApp Business API?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Start with 0% Meta API markup and built-in AI &amp; CRM tools.
            </p>
          </div>
          <RolloverButton href="/signup" variant="primary">
            Start Free Trial <ArrowRight className="h-4 w-4" />
          </RolloverButton>
        </div>
      </section>
    </PublicShell>
  );
}
