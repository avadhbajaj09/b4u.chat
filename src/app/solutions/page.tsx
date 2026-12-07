import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp } from '@/components/motion/primitives';
import { INDUSTRY_SOLUTIONS } from '@/lib/registry';

export const metadata: Metadata = {
  title: 'Industry Solutions',
  description:
    'Explore tailored WhatsApp, AI, CRM, and automation workflows for 18 industries including E-commerce, Retail, Healthcare, Real Estate, Education, and SaaS.',
  alternates: { canonical: '/solutions' },
};

export default function SolutionsPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-semibold text-[#5E4BF4]">
              18 Industry Solutions
            </span>
            <h1
              className="mt-4 font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Built for how your industry sells and supports
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Select your industry to see common bottlenecks, recommended B4U modules, and ready-to-adapt automation workflows.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto grid max-w-[1260px] gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
          {INDUSTRY_SOLUTIONS.map((sol) => (
            <Link
              key={sol.slug}
              href={`/solutions/${sol.slug}`}
              className="group flex flex-col rounded-[22px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5E4BF4]/50 hover:shadow-[0_14px_34px_rgba(15,23,42,0.06)]"
            >
              <h2 className="font-display text-lg font-bold text-slate-900 group-hover:text-[#5E4BF4]">
                {sol.name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{sol.summary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {sol.features.slice(0, 3).map((f) => (
                  <span
                    key={f}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                  >
                    {f}
                  </span>
                ))}
              </div>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-[#5E4BF4]">
                View workflows <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
