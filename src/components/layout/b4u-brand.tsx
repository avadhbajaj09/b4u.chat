import { Orbit } from 'lucide-react';
import { cn } from '@/lib/utils';

interface B4uBrandProps {
  variant?: 'violet' | 'burnt' | 'dark' | 'light';
  className?: string;
}

export function B4uBrand({ variant = 'violet', className }: B4uBrandProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-base font-semibold tracking-tight', className)}>
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-xl transition-colors',
          variant === 'violet' && 'bg-[#5E4BF4] text-white',
          variant === 'burnt' && 'bg-[#C34B0B] text-white',
          variant === 'dark' && 'bg-[#5E4BF4] text-white',
          variant === 'light' && 'bg-[#0F172A] text-white',
        )}
      >
        <Orbit aria-hidden="true" className="size-5" />
      </span>
      <span className="font-display font-bold tracking-tight">b4u.chat</span>
    </span>
  );
}
