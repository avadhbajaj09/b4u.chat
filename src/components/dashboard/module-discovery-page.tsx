import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { MODULE_MAP, PRODUCT_FEATURES, type ModuleId } from '@/lib/registry';
import { StatusBadge } from '@/components/public/status-badge';

interface ModuleDiscoveryPageProps {
  moduleId: ModuleId;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  children?: ReactNode;
}

export function ModuleDiscoveryPage({
  moduleId,
  primaryAction,
  secondaryAction,
  children,
}: ModuleDiscoveryPageProps) {
  const mod = MODULE_MAP[moduleId];
  const features = PRODUCT_FEATURES.filter((f) => f.moduleId === moduleId);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <header className="rounded-3xl border border-[#5E4BF4]/20 bg-[#5E4BF4]/[0.06] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {mod.category}
          </span>
          <StatusBadge status={mod.status} />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {mod.name}
        </h1>
        <p className="mt-1.5 text-base font-medium text-foreground/80">{mod.tagline}</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {mod.description}
        </p>

        {(primaryAction || secondaryAction) && (
          <div className="mt-6 flex flex-wrap gap-3">
            {primaryAction && (
              <Link
                href={primaryAction.href}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                {primaryAction.label} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {secondaryAction && (
              <Link
                href={secondaryAction.href}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
              >
                {secondaryAction.label}
              </Link>
            )}
          </div>
        )}
      </header>

      {children}

      <section aria-labelledby="module-highlights" className="space-y-4">
        <h2 id="module-highlights" className="text-lg font-semibold text-foreground">
          Module Capabilities &amp; Roadmap
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {mod.highlights.map((item) => (
            <div
              key={item}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm text-foreground">{item}</p>
            </div>
          ))}
        </div>
      </section>

      {features.length > 0 && (
        <section aria-labelledby="module-features" className="space-y-4">
          <h2 id="module-features" className="text-lg font-semibold text-foreground">
            Registered Features
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {features.map((feat) => (
              <article key={feat.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-foreground">{feat.name}</h3>
                  <StatusBadge status={feat.status} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{feat.description}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
