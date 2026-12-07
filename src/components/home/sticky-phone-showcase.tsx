'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { FadeUp } from '@/components/motion/primitives';
import { PhoneFrame } from '@/components/phone/phone-frame';
import {
  B4uPhoneScreen,
  TWELVE_PHONE_MODULES,
  type PhoneScreenId,
} from '@/components/phone/phone-screens';
import { StatusBadge } from '@/components/public/status-badge';
import { MODULE_MAP } from '@/lib/registry';
import { cn } from '@/lib/utils';

/**
 * Sticky 12-module product storytelling section:
 * - On desktop: the PhoneFrame stays sticky on the right while scrolling
 *   through the 12 B4U module steps on the left (or clicking any tab).
 * - On mobile: clean horizontal pill selector + single stacked PhoneFrame
 *   (no scroll trapping).
 */
export function StickyPhoneShowcase() {
  const [activeId, setActiveId] = useState<Exclude<PhoneScreenId, 'overview'>>('connect');
  const stepRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth < 1024) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('data-module-id') as Exclude<
              PhoneScreenId,
              'overview'
            > | null;
            if (id) setActiveId(id);
          }
        }
      },
      { rootMargin: '-38% 0px -48% 0px', threshold: 0.1 },
    );

    Object.values(stepRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const activeMod = MODULE_MAP[activeId];

  return (
    <section id="phone-showcase" className="bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <FadeUp className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-[#F6F5F3] px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
            One Platform &bull; 12 Interactive Screens
          </span>
          <h2
            className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
            style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.1rem)', lineHeight: 1.06 }}
          >
            Every B4U module,
            <span className="block text-[#5C554F]">in the palm of your team.</span>
          </h2>
        </FadeUp>

        {/* Mobile/Tablet Quick Switcher */}
        <div className="mt-8 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden">
          {TWELVE_PHONE_MODULES.map(({ id }) => {
            const mod = MODULE_MAP[id];
            const active = id === activeId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveId(id)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors',
                  active
                    ? 'border-[#121212] bg-[#121212] text-white'
                    : 'border-[#E6E0D9] bg-[#F6F5F3] text-[#5C554F]',
                )}
              >
                {mod.shortName}
              </button>
            );
          })}
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: 12 Scroll/Click Modules (hidden list on mobile, replaced by summary + pills) */}
          <div className="hidden space-y-3 lg:col-span-6 lg:block">
            {TWELVE_PHONE_MODULES.map(({ id, icon: Icon }, idx) => {
              const mod = MODULE_MAP[id];
              const active = id === activeId;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    stepRefs.current[id] = el;
                  }}
                  data-module-id={id}
                  type="button"
                  onClick={() => setActiveId(id)}
                  className={cn(
                    'flex w-full items-start justify-between gap-4 rounded-[22px] border p-5 text-left transition-all duration-300',
                    active
                      ? 'border-[#C34B0B] bg-[#FAF8F5] shadow-[0_14px_34px_rgba(195,75,11,0.08)]'
                      : 'border-[#E6E0D9] bg-white hover:border-[#C34B0B]/40',
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-xl transition-colors',
                        active ? 'bg-[#C34B0B] text-white' : 'bg-[#F6F5F3] text-[#5C554F]',
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-[#5C554F]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="font-display text-lg font-bold text-[#121212]">
                          {mod.name}
                        </h3>
                      </div>
                      <p className="mt-1 text-sm text-[#5C554F]">{mod.tagline}</p>
                    </div>
                  </div>
                  <StatusBadge status={mod.status} />
                </button>
              );
            })}
          </div>

          {/* Mobile Active Summary Card */}
          <div className="rounded-[22px] border border-[#E6E0D9] bg-[#F6F5F3] p-5 lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-[#121212]">{activeMod.name}</h3>
              <StatusBadge status={activeMod.status} />
            </div>
            <p className="mt-1.5 text-sm text-[#5C554F]">{activeMod.description}</p>
            <Link
              href={activeMod.publicHref}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#C34B0B]"
            >
              Explore {activeMod.shortName} <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {/* Right: Fixed Sticky Phone Frame */}
          <div className="flex flex-col items-center lg:sticky lg:top-24 lg:col-span-6">
            <PhoneFrame screenKey={activeId}>
              <B4uPhoneScreen screen={activeId} />
            </PhoneFrame>
            <div className="mt-4 flex items-center gap-4 text-xs text-[#5C554F]">
              <span>
                Active screen: <strong className="text-[#121212]">{activeMod.name}</strong>
              </span>
              <Link
                href={activeMod.publicHref}
                className="inline-flex items-center gap-1 font-semibold text-[#C34B0B] hover:underline"
              >
                Feature details <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
