import type { Metadata } from 'next';
import { PublicShell } from '@/components/public/public-shell';
import { StatusBadge } from '@/components/public/status-badge';
import { FadeUp } from '@/components/motion/primitives';
import { PRODUCT_FEATURES, STATUS_META, type FeatureStatus } from '@/lib/registry';

export const metadata: Metadata = {
  title: 'Product Roadmap',
  description:
    'Transparent B4U.chat product roadmap showing features Available Now, in Beta, Coming Soon, and Planned.',
  alternates: { canonical: '/roadmap' },
};

const ORDER: FeatureStatus[] = ['available', 'beta', 'coming_soon', 'planned'];

export default function RoadmapPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              B4U.chat Product Roadmap
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
              Every feature status below reflects our actual codebase state—no inflated claims.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[1140px] space-y-12 px-4 sm:px-6 lg:px-8">
          {ORDER.map((status) => {
            const items = PRODUCT_FEATURES.filter((f) => f.status === status);
            if (items.length === 0) return null;
            return (
              <div key={status}>
                <div className="flex items-center gap-3">
                  <StatusBadge status={status} />
                  <span className="text-sm text-slate-600">{STATUS_META[status].description}</span>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <div key={item.id} className="rounded-[22px] border border-slate-200 bg-white p-5">
                      <h2 className="font-display font-bold text-slate-900">{item.name}</h2>
                      <p className="mt-1.5 text-sm text-slate-600">{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </PublicShell>
  );
}
