import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FeatureIllustration } from '@/components/public/feature-illustration';
import { StatusBadge } from '@/components/public/status-badge';
import { FadeUp, RolloverButton } from '@/components/motion/primitives';
import { PhoneFrame } from '@/components/phone/phone-frame';
import { B4uPhoneScreen, type PhoneScreenId } from '@/components/phone/phone-screens';
import { PRODUCT_FEATURES, PRODUCT_MODULES } from '@/lib/registry';

export function generateStaticParams() {
  return PRODUCT_MODULES.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mod = PRODUCT_MODULES.find((m) => m.slug === slug);
  if (!mod) return { title: 'Feature Not Found' };
  return {
    title: `${mod.name} — ${mod.shortName}`,
    description: mod.description,
    alternates: { canonical: `/features/${mod.slug}` },
  };
}

function resolvePhoneScreen(id: string): PhoneScreenId {
  if (id === 'growth-tools' || id === 'enterprise') return 'overview';
  return id as PhoneScreenId;
}

export default async function FeatureModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mod = PRODUCT_MODULES.find((m) => m.slug === slug);
  if (!mod) notFound();

  const moduleFeatures = PRODUCT_FEATURES.filter((f) => f.moduleId === mod.id);
  const phoneScreen = resolvePhoneScreen(mod.id);

  return (
    <PublicShell>
      <section className="border-b border-slate-800 bg-[#0F172A] py-16 text-white sm:py-20">
        <div className="mx-auto grid max-w-[1160px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <Link
              href="/features"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-[#A5B4FC]"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Features Directory
            </Link>

            <FadeUp className="mt-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#C4B5FD]">
                  {mod.category}
                </span>
                <StatusBadge status={mod.status} surface="dark" />
              </div>

              <h1
                className="mt-4 font-display font-bold tracking-[-0.03em] text-white"
                style={{ fontSize: 'clamp(2.4rem, 4.8vw, 4.25rem)', lineHeight: 1.05 }}
              >
                {mod.name}
              </h1>
              <p className="mt-3 text-xl font-medium text-[#A5B4FC]">{mod.tagline}</p>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75">{mod.description}</p>

              <div className="mt-8 flex flex-wrap gap-3">
                <RolloverButton href={mod.dashboardHref} variant="primary">
                  Open in Dashboard <ArrowRight className="h-4 w-4" />
                </RolloverButton>
                <RolloverButton href="/signup" variant="glass">
                  Start Free Trial
                </RolloverButton>
              </div>
            </FadeUp>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <PhoneFrame screenKey={phoneScreen} className="max-w-[290px]">
              <B4uPhoneScreen screen={phoneScreen} />
            </PhoneFrame>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-slate-900">Key Highlights</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {mod.highlights.map((item) => (
              <div
                key={item}
                className="flex items-start gap-3 rounded-[20px] border border-slate-200 bg-white p-5"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-sm font-medium text-slate-900">{item}</p>
              </div>
            ))}
          </div>

          {moduleFeatures.length > 0 && (
            <div className="mt-14">
              <h2 className="font-display text-2xl font-bold text-slate-900">Module Capabilities</h2>
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                {moduleFeatures.map((feat) => (
                  <article
                    key={feat.id}
                    className="group rounded-[22px] border border-slate-200 bg-white p-6"
                  >
                    {feat.image && (
                      <FeatureIllustration
                        image={feat.image}
                        sizes="(min-width: 1160px) 486px, (min-width: 768px) calc((100vw - 168px) / 2), calc(100vw - 82px)"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-slate-900">{feat.name}</h3>
                      <StatusBadge status={feat.status} />
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{feat.description}</p>
                    <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      <strong className="text-slate-900">Example use case:</strong> {feat.useCase}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
