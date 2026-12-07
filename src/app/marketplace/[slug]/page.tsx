import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { StatusBadge } from '@/components/public/status-badge';
import { RolloverButton } from '@/components/motion/primitives';
import { INTEGRATIONS_REGISTRY } from '@/lib/registry';

export function generateStaticParams() {
  return INTEGRATIONS_REGISTRY.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = INTEGRATIONS_REGISTRY.find((i) => i.slug === slug);
  if (!item) return { title: 'Integration Not Found' };
  return {
    title: `${item.name} Integration`,
    description: item.summary,
    alternates: { canonical: `/marketplace/${item.slug}` },
  };
}

export default async function IntegrationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = INTEGRATIONS_REGISTRY.find((i) => i.slug === slug);
  if (!item) notFound();

  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-[#5E4BF4]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Integrations Marketplace
          </Link>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#5E4BF4]/10 px-3 py-1 text-xs font-semibold text-[#5E4BF4]">
              {item.category}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {item.authMethod}
            </span>
            <StatusBadge status={item.status} />
          </div>

          <h1
            className="mt-4 font-display font-bold tracking-[-0.03em] text-slate-900"
            style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)', lineHeight: 1.08 }}
          >
            {item.name} + B4U.chat
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-slate-600">{item.description}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            <RolloverButton href={item.dashboardHref ?? '/signup'} variant="primary">
              {item.dashboardHref ? 'Configure in Dashboard' : 'Get Started'}{' '}
              <ArrowRight className="h-4 w-4" />
            </RolloverButton>
            <Link
              href={item.docsHref}
              className="inline-flex h-12 items-center rounded-full border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-900 hover:border-[#5E4BF4]"
            >
              Read Documentation
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto grid max-w-[1040px] gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-[24px] border border-slate-200 bg-white p-6">
            <h2 className="font-display text-xl font-bold text-slate-900">Capabilities</h2>
            <ul className="mt-4 space-y-3">
              {item.capabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-2.5 text-sm text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-white p-6">
            <h2 className="font-display text-xl font-bold text-slate-900">Setup Overview</h2>
            <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm text-slate-600">
              {item.setupSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
