import { STATUS_META, type FeatureStatus } from '@/lib/registry';
import { cn } from '@/lib/utils';

const LIGHT_STATUS_CLASSES: Record<FeatureStatus, string> = {
  available: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  beta: 'border-[#5E4BF4]/25 bg-[#5E4BF4]/10 text-[#5E4BF4]',
  coming_soon: 'border-amber-200 bg-amber-50 text-amber-800',
  planned: 'border-slate-200 bg-slate-50 text-slate-600',
};

const DARK_STATUS_CLASSES: Record<FeatureStatus, string> = {
  available: 'border-emerald-400/35 bg-emerald-400/15 text-emerald-300',
  beta: 'border-[#8B7CFF]/45 bg-[#5E4BF4]/20 text-[#C4B5FD]',
  coming_soon: 'border-amber-400/45 bg-amber-400/15 text-amber-300',
  planned: 'border-white/20 bg-white/10 text-white/80',
};

export function StatusBadge({
  status,
  surface = 'light',
  className,
}: {
  status: FeatureStatus;
  surface?: 'light' | 'dark';
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        surface === 'dark' ? DARK_STATUS_CLASSES[status] : LIGHT_STATUS_CLASSES[status],
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
