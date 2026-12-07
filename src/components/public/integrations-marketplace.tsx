'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import {
  INTEGRATIONS_REGISTRY,
  type FeatureStatus,
  type IntegrationCategory,
} from '@/lib/registry';
import { StatusBadge } from './status-badge';

const CATEGORIES: (IntegrationCategory | 'All')[] = [
  'All',
  'Website & E-commerce',
  'Payments',
  'Google Ecosystem',
  'AI & Dev Tools',
  'Developer Platforms',
  'Automation & CRM',
  'Marketing & Messaging',
];

export function IntegrationsMarketplace() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IntegrationCategory | 'All'>('All');
  const [status, setStatus] = useState<FeatureStatus | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INTEGRATIONS_REGISTRY.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (status !== 'all' && item.status !== status) return false;
      if (q) {
        const hay = `${item.name} ${item.summary} ${item.category} ${item.authMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, category, status]);

  return (
    <div className="space-y-8">
      <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Shopify, Stripe, Google Sheets, Codex, n8n..."
              aria-label="Search integrations"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5E4BF4] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as FeatureStatus | 'all')}
            aria-label="Filter integrations by status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-[#5E4BF4] focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="available">Available Now</option>
            <option value="beta">Beta</option>
            <option value="coming_soon">Coming Soon</option>
            <option value="planned">Planned</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-[#5E4BF4] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#5E4BF4] hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <Link
            key={item.slug}
            href={`/marketplace/${item.slug}`}
            className="group flex flex-col rounded-[22px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5E4BF4]/50 hover:shadow-[0_14px_34px_rgba(15,23,42,0.06)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">{item.category}</span>
              <StatusBadge status={item.status} />
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-slate-900 group-hover:text-[#5E4BF4]">
              {item.name}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.summary}</p>
            <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                {item.authMethod}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#5E4BF4]">
                Details <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
