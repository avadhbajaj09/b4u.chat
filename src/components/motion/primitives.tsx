'use client';

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_SMOOTH = 'cubic-bezier(0.44, 0, 0.56, 1)';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return reduced;
}

export function useInViewOnce(
  ref: RefObject<HTMLElement | null>,
  rootMargin = '0px 0px -8% 0px',
): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return visible;
}

export function useInViewport(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return inView;
}

export function useScrollProgress(ref: RefObject<HTMLElement | null>): number {
  const [progress, setProgress] = useState(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) {
      setProgress(1);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const total = vh + rect.height * 0.45;
      const current = vh - rect.top;
      const raw = total > 0 ? current / total : 0;
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ref, reduced]);

  return progress;
}

export function FadeUp({
  children,
  delay = 0,
  duration = 700,
  distance = 24,
  className,
}: {
  children: ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInViewOnce(ref);
  const reduced = usePrefersReducedMotion();

  return (
    <div
      ref={ref}
      className={className}
      style={
        reduced
          ? undefined
          : {
              opacity: visible ? 1 : 0,
              transform: visible ? 'translate3d(0,0,0)' : `translate3d(0,${distance}px,0)`,
              transition: `opacity ${duration}ms ${EASE_OUT} ${delay}ms, transform ${duration}ms ${EASE_OUT} ${delay}ms`,
              willChange: 'opacity, transform',
            }
      }
    >
      {children}
    </div>
  );
}

export function StaggerGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({
  children,
  index = 0,
  step = 75,
  className,
}: {
  children: ReactNode;
  index?: number;
  step?: number;
  className?: string;
}) {
  return (
    <FadeUp delay={Math.min(index * step, 480)} duration={680} distance={20} className={className}>
      {children}
    </FadeUp>
  );
}

export function MaskedHeading({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInViewOnce(ref);
  const reduced = usePrefersReducedMotion();

  return (
    <div ref={ref} className={cn('overflow-hidden', className)}>
      <div
        style={
          reduced
            ? undefined
            : {
                opacity: visible ? 1 : 0,
                transform: visible ? 'translate3d(0,0,0)' : 'translate3d(0,28px,0)',
                transition: `opacity 750ms ${EASE_OUT} ${delay}ms, transform 750ms ${EASE_OUT} ${delay}ms`,
              }
        }
      >
        {children}
      </div>
    </div>
  );
}

export function WordReveal({
  words,
  className,
}: {
  words: Array<{ text: string; accent?: boolean; pill?: ReactNode }>;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const progress = useScrollProgress(ref);
  const reduced = usePrefersReducedMotion();

  return (
    <p ref={ref} className={className}>
      {words.map((item, idx) => {
        const threshold = (idx / Math.max(1, words.length)) * 0.85;
        const active = reduced || progress >= threshold;
        return (
          <span
            key={`${item.text}-${idx}`}
            className="inline-flex flex-wrap items-center gap-x-2 align-middle"
            style={
              reduced
                ? undefined
                : {
                    opacity: active ? 1 : 0.2,
                    transform: active ? 'translate3d(0,0,0)' : 'translate3d(0,6px,0)',
                    transition: `opacity 420ms ${EASE_OUT}, transform 420ms ${EASE_OUT}`,
                  }
            }
          >
            <span className={item.accent ? 'text-[#5E4BF4]' : undefined}>{item.text}</span>
            {item.pill}
            <span>&nbsp;</span>
          </span>
        );
      })}
    </p>
  );
}

export function FloatingCard({
  children,
  duration = 6,
  delay = 0,
  className,
}: {
  children: ReactNode;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInViewport(ref);
  return (
    <div
      ref={ref}
      className={cn('b4u-float transition-transform duration-300 hover:-translate-y-1', className)}
      style={{
        ['--float-duration' as string]: `${duration}s`,
        animationDelay: `${delay}s`,
        animationPlayState: inView ? 'running' : 'paused',
      }}
    >
      {children}
    </div>
  );
}

export function ParallaxLayer({
  children,
  offset = 32,
  className,
}: {
  children: ReactNode;
  offset?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useScrollProgress(ref);
  const reduced = usePrefersReducedMotion();
  const y = reduced ? 0 : (0.5 - progress) * offset;

  return (
    <div
      ref={ref}
      className={className}
      style={
        reduced
          ? undefined
          : {
              transform: `translate3d(0, ${y.toFixed(1)}px, 0)`,
              willChange: 'transform',
            }
      }
    >
      {children}
    </div>
  );
}

export function ImageScaleReveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInViewOnce(ref);
  const reduced = usePrefersReducedMotion();

  return (
    <div ref={ref} className={cn('overflow-hidden', className)}>
      <div
        className="h-full w-full"
        style={
          reduced
            ? undefined
            : {
                opacity: visible ? 1 : 0.65,
                transform: visible ? 'scale(1)' : 'scale(1.07)',
                transition: `opacity 850ms ${EASE_OUT}, transform 900ms ${EASE_OUT}`,
              }
        }
      >
        {children}
      </div>
    </div>
  );
}

export function AnimatedCounter({
  value,
  suffix = '',
  prefix = '',
  duration = 1100,
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInViewOnce(ref);
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!visible || reduced) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    setDisplay(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, reduced, value, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {display.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

export function DigitReel({
  digits,
  className,
}: {
  digits: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInViewOnce(ref);
  const reduced = usePrefersReducedMotion();

  return (
    <span ref={ref} className={cn('inline-flex items-baseline overflow-hidden', className)}>
      {digits.split('').map((ch, idx) => {
        const num = Number(ch);
        if (Number.isNaN(num)) {
          return <span key={`${ch}-${idx}`}>{ch}</span>;
        }
        return (
          <span
            key={`${ch}-${idx}`}
            className="relative inline-block h-[1.08em] w-[0.64em] overflow-hidden align-top"
          >
            <span
              className="flex flex-col leading-[1.08em]"
              style={
                reduced
                  ? { transform: `translate3d(0, -${num * 10}%, 0)` }
                  : {
                      transform: visible
                        ? `translate3d(0, -${num * 10}%, 0)`
                        : 'translate3d(0, 0%, 0)',
                      transition: `transform ${750 + idx * 90}ms ${EASE_OUT}`,
                    }
              }
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} className="block h-[1.08em] text-center">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function MarqueeTrack({
  children,
  direction = 'left',
  duration = 34,
  className,
}: {
  children: ReactNode;
  direction?: 'left' | 'right';
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInViewport(ref);

  return (
    <div ref={ref} className={cn('b4u-marquee-group overflow-hidden', className)}>
      <div
        className="b4u-marquee-track"
        data-direction={direction}
        data-paused={!inView ? 'true' : 'false'}
        style={{ ['--marquee-duration' as string]: `${duration}s` }}
      >
        <div className="flex shrink-0 items-center gap-4 pr-4">{children}</div>
        <div className="flex shrink-0 items-center gap-4 pr-4" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}

export function RolloverButton({
  href,
  children,
  variant = 'primary',
  className,
  onClick,
}: {
  href?: string;
  children: ReactNode;
  variant?: 'primary' | 'dark' | 'light' | 'glass';
  className?: string;
  onClick?: () => void;
}) {
  const baseClass = cn(
    'group relative inline-flex h-12 items-center justify-center overflow-hidden rounded-full px-6 text-sm font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E4BF4]',
    variant === 'primary' &&
      'bg-[#5E4BF4] text-white shadow-[0_8px_24px_rgba(94,75,244,0.28)] hover:bg-[#4c39e6]',
    variant === 'dark' &&
      'bg-slate-900 text-white shadow-[0_8px_24px_rgba(15,23,42,0.18)] hover:bg-slate-800',
    variant === 'light' &&
      'bg-white text-slate-900 shadow-[0_6px_20px_rgba(15,23,42,0.1)] hover:bg-slate-50',
    variant === 'glass' &&
      'border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20',
    className,
  );

  const inner = (
    <span className="relative flex h-5 items-center overflow-hidden">
      <span
        className="flex items-center gap-2 transition-transform duration-300 group-hover:-translate-y-full"
        style={{ transitionTimingFunction: EASE_SMOOTH }}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className="absolute inset-0 flex translate-y-full items-center gap-2 transition-transform duration-300 group-hover:translate-y-0"
        style={{ transitionTimingFunction: EASE_SMOOTH }}
      >
        {children}
      </span>
    </span>
  );

  if (href) {
    return (
      <Link href={href} className={baseClass}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={baseClass}>
      {inner}
    </button>
  );
}

export function TabCrossfade({
  tabKey,
  children,
  className,
}: {
  tabKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      key={tabKey}
      className={cn('animate-in fade-in duration-300', className)}
    >
      {children}
    </div>
  );
}

export function AccordionItem({
  question,
  answer,
  defaultOpen = false,
}: {
  question: string;
  answer: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white transition-shadow duration-200 hover:shadow-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
      >
        <span className="font-display text-base font-semibold text-slate-900 sm:text-lg">
          {question}
        </span>
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition-transform duration-300',
            open && 'rotate-[135deg] bg-[#5E4BF4] text-white',
          )}
          style={{ transitionTimingFunction: EASE_SMOOTH }}
        >
          <Plus className="size-4" />
        </span>
      </button>
      <div
        className="grid transition-[grid-template-rows] duration-300"
        style={{
          gridTemplateRows: open ? '1fr' : '0fr',
          transitionTimingFunction: EASE_SMOOTH,
        }}
      >
        <div className="overflow-hidden">
          <p className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
            {answer}
          </p>
        </div>
      </div>
    </div>
  );
}
