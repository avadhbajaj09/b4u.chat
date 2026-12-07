'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ArrowUpRight, Filter, X } from 'lucide-react';
import {
  PRODUCT_FEATURES,
  PRODUCT_MODULES,
  INTEGRATIONS_REGISTRY,
  type FeatureStatus,
  type ModuleId,
} from '@/lib/registry';
import { StatusBadge } from './status-badge';
import { FeatureIllustration } from './feature-illustration';

const STATUS_OPTIONS: { value: FeatureStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'available', label: 'Available Now' },
  { value: 'beta', label: 'Beta' },
  { value: 'coming_soon', label: 'Coming Soon' },
  { value: 'planned', label: 'Planned' },
];

export function FeaturesDirectory() {
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<ModuleId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FeatureStatus | 'all'>('all');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [integrationFilter, setIntegrationFilter] = useState<string>('all');

  const allIndustries = useMemo(() => {
    const set = new Set<string>();
    PRODUCT_FEATURES.forEach((f) => f.industries.forEach((i) => set.add(i)));
    return Array.from(set).sort();
  }, []);

  const integrationNames = useMemo(() => {
    const map = new Map<string, string>();
    INTEGRATIONS_REGISTRY.forEach((i) => map.set(i.slug, i.name));
    return map;
  }, []);

  const usedIntegrations = useMemo(() => {
    const set = new Set<string>();
    PRODUCT_FEATURES.forEach((f) => f.integrations.forEach((i) => set.add(i)));
    return Array.from(set).sort();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRODUCT_FEATURES.filter((feat) => {
      if (moduleFilter !== 'all' && feat.moduleId !== moduleFilter) return false;
      if (statusFilter !== 'all' && feat.status !== statusFilter) return false;
      if (industryFilter !== 'all' && !feat.industries.includes(industryFilter)) return false;
      if (integrationFilter !== 'all' && !feat.integrations.includes(integrationFilter)) return false;
      if (q) {
        const hay = `${feat.name} ${feat.description} ${feat.useCase} ${feat.industries.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, moduleFilter, statusFilter, industryFilter, integrationFilter]);

  const hasFilters =
    query !== '' ||
    moduleFilter !== 'all' ||
    statusFilter !== 'all' ||
    industryFilter !== 'all' ||
    integrationFilter !== 'all';

  return (
    <div className="space-y-8">
      {/* Filter Bar */}
      <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search features, workflows, or use cases..."
              aria-label="Search features"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value as ModuleId | 'all')}
            aria-label="Filter by product module"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:outline-none"
          >
            <option value="all">All modules</option>
            {PRODUCT_MODULES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FeatureStatus | 'all')}
            aria-label="Filter by availability"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            aria-label="Filter by industry"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:outline-none"
          >
            <option value="all">All industries</option>
            {allIndustries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5" /> Integration:
            </span>
            <select
              value={integrationFilter}
              onChange={(e) => setIntegrationFilter(e.target.value)}
              aria-label="Filter by integration"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 focus:border-[#5E4BF4] focus:outline-none"
            >
              <option value="all">Any integration</option>
              {usedIntegrations.map((slug) => (
                <option key={slug} value={slug}>
                  {integrationNames.get(slug) ?? slug}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-900">{filtered.length}</strong> of{' '}
              {PRODUCT_FEATURES.length} capabilities
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setModuleFilter('all');
                  setStatusFilter('all');
                  setIndustryFilter('all');
                  setIntegrationFilter('all');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-900 hover:bg-slate-200"
              >
                <X className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-slate-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">No features match those filters</p>
          <p className="mt-1 text-sm text-slate-600">Try clearing one of your filters or search terms.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((feat) => {
            const mod = PRODUCT_MODULES.find((m) => m.id === feat.moduleId);
            return (
              <article
                key={feat.id}
                className="group flex flex-col rounded-[22px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5E4BF4]/40 hover:shadow-[0_14px_34px_rgba(15,23,42,0.06)]"
              >
                {feat.image && (
                  <FeatureIllustration
                    image={feat.image}
                    sizes="(min-width: 1260px) 336px, (min-width: 1024px) calc((100vw - 254px) / 3), (min-width: 768px) calc((100vw - 168px) / 2), calc(100vw - 82px)"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={mod?.publicHref ?? '/features'}
                    className="text-xs font-semibold uppercase tracking-wider text-[#5E4BF4] hover:underline"
                  >
                    {mod?.name}
                  </Link>
                  <StatusBadge status={feat.status} />
                </div>

                <h3 className="mt-2.5 font-display text-lg font-bold text-slate-900">{feat.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.description}</p>

                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">Use case: </span>
                  {feat.useCase}
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {feat.industries.slice(0, 3).map((ind) => (
                    <span
                      key={ind}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {ind}
                    </span>
                  ))}
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold">
                  <Link
                    href={feat.docsHref}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-[#5E4BF4]"
                  >
                    Documentation <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  {feat.dashboardHref && (
                    <Link
                      href={feat.dashboardHref}
                      className="inline-flex items-center gap-1 text-[#5E4BF4] hover:underline"
                    >
                      Open in app <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
