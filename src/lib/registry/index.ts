export * from './types';
export * from './modules';
export * from './features';
export * from './integrations';
export * from './solutions';

import type { FeatureStatus } from './types';

export const STATUS_META: Record<
  FeatureStatus,
  { label: string; badgeClass: string; description: string }
> = {
  available: {
    label: 'Available Now',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    description: 'Verified working in the current B4U platform.',
  },
  beta: {
    label: 'Beta',
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    description: 'Live in preview; actively expanding capabilities.',
  },
  coming_soon: {
    label: 'Coming Soon',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    description: 'In active development for upcoming release.',
  },
  planned: {
    label: 'Planned',
    badgeClass: 'border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-300',
    description: 'On the B4U product roadmap.',
  },
};
