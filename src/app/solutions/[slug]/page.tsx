import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { RolloverButton } from '@/components/motion/primitives';
import { INDUSTRY_SOLUTIONS } from '@/lib/registry';

export function generateStaticParams() {
  return INDUSTRY_SOLUTIONS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const sol = INDUSTRY_SOLUTIONS.find((s) => s.slug === slug);
  if (!sol) return { title: 'Solution Not Found' };
  return {
    title: `${sol.name} — WhatsApp & AI Automation`,
    description: sol.summary,
    alternates: { canonical: `/solutions/${sol.slug}` },
  };
}

export default async function IndustrySolutionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sol = INDUSTRY_SOLUTIONS.find((s) => s.slug === slug);
  if (!sol) notFound();

  return (
    <PublicShell>
      <section className="border-b border-slate-800 bg-[#0F172A] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
          <Link
            href="/solutions"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-[#A5B4FC]"
          >
            <ArrowLeft className="h-4 w-4" /> All Industry Solutions
          </Link>
          <span className="mt-6 block text-xs font-bold uppercase tracking-widest text-[#A5B4FC]">
            {sol.name}
          </span>
          <h1
            className="mt-2 font-display font-bold tracking-[-0.03em] text-white"
            style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)', lineHeight: 1.08 }}
          >
            {sol.headline}
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-white/75">{sol.summary}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <RolloverButton href="/signup" variant="primary">
              Start 7-day free trial <ArrowRight className="h-4 w-4" />
            </RolloverButton>
            <RolloverButton href="/features" variant="glass">
              Explore Features
            </RolloverButton>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[1040px] space-y-12 px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[24px] border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Industry Challenges</h2>
              <ul className="mt-4 space-y-3">
                {sol.problems.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-sm text-slate-600">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#5E4BF4]" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Business Benefits</h2>
              <ul className="mt-4 space-y-3">
                {sol.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-slate-600">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Example Workflows</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {sol.workflows.map((wf) => (
                <div key={wf.title} className="rounded-[22px] border border-slate-200 bg-white p-6">
                  <h3 className="font-display font-bold text-slate-900">{wf.title}</h3>
                  <p className="mt-2 text-xs text-slate-600">
                    <strong className="text-slate-900">Trigger:</strong> {wf.trigger}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    <strong className="text-slate-900">Outcome:</strong> {wf.outcome}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[24px] border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">Recommended B4U Modules</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {sol.features.map((f) => (
                  <span key={f} className="rounded-full bg-[#5E4BF4]/10 px-3 py-1 text-xs font-semibold text-[#5E4BF4]">
                    {f}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-[24px] border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">Key Integrations</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {sol.integrations.map((int) => (
                  <span key={int} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-900">
                    {int}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
