'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PhoneFrameProps {
  children: ReactNode;
  screenKey?: string;
  time?: string;
  darkStatusBar?: boolean;
  className?: string;
}

/**
 * Reusable realistic smartphone frame inspired by Habitline's device proportions:
 * dark titanium outer bezel, Dynamic Island notch, status bar, rounded inner
 * viewport, and bottom home indicator.
 */
export function PhoneFrame({
  children,
  screenKey,
  time = '19:02',
  darkStatusBar = true,
  className,
}: PhoneFrameProps) {
  return (
    <div
      className={cn(
        'relative mx-auto w-full max-w-[320px] rounded-[46px] bg-gradient-to-b from-[#2F2B28] via-[#171514] to-[#262220] p-[6px] shadow-[0_32px_90px_rgba(18,18,18,0.45),0_2px_0_rgba(255,255,255,0.12)_inset]',
        className,
      )}
    >
      {/* Inner Dark Screen Bezel */}
      <div className="relative overflow-hidden rounded-[40px] border border-white/10 bg-[#121212] p-[5px]">
        {/* Viewport */}
        <div className="relative flex min-h-[590px] flex-col overflow-hidden rounded-[35px] bg-[#F6F5F3]">
          {/* Status Bar + Dynamic Island */}
          <div
            className={cn(
              'relative z-20 flex items-center justify-between px-5 pt-3 pb-2 text-[11px] font-semibold tracking-tight',
              darkStatusBar ? 'bg-[#141414] text-white' : 'bg-[#F6F5F3] text-[#121212]',
            )}
          >
            <span className="tabular-nums">{time}</span>
            <span
              aria-hidden="true"
              className="h-[18px] w-[72px] rounded-full bg-black shadow-[inset_0_1px_2px_rgba(255,255,255,0.12)]"
            />
            <span className="flex items-center gap-1" aria-hidden="true">
              <svg width="13" height="10" viewBox="0 0 13 10" fill="currentColor">
                <rect x="0" y="6" width="2" height="4" rx="0.6" />
                <rect x="3.5" y="4" width="2" height="6" rx="0.6" />
                <rect x="7" y="2" width="2" height="8" rx="0.6" />
                <rect x="10.5" y="0" width="2" height="10" rx="0.6" />
              </svg>
              <svg width="16" height="10" viewBox="0 0 18 11" fill="none">
                <rect
                  x="0.75"
                  y="0.75"
                  width="14.5"
                  height="9.5"
                  rx="2.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeOpacity="0.6"
                />
                <rect x="2" y="2" width="11.5" height="7" rx="1.4" fill="currentColor" />
                <rect x="16" y="3.5" width="1.5" height="4" rx="0.7" fill="currentColor" fillOpacity="0.6" />
              </svg>
            </span>
          </div>

          {/* Animated Screen Switcher */}
          <div
            key={screenKey}
            className="flex flex-1 flex-col animate-in fade-in slide-in-from-bottom-2 duration-300"
          >
            {children}
          </div>

          {/* Bottom Home Indicator */}
          <div className="flex justify-center bg-[#F6F5F3] pb-2 pt-1.5">
            <span aria-hidden="true" className="h-1 w-24 rounded-full bg-[#121212]/25" />
          </div>
        </div>
      </div>
    </div>
  );
}
