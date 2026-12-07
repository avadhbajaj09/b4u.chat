'use client';

import { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  CreditCard,
  MessageSquare,
  RotateCcw,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { FadeUp, usePrefersReducedMotion } from '@/components/motion/primitives';
import { cn } from '@/lib/utils';

const NODES = [
  { id: 'msg', title: 'WhatsApp message received', sub: 'Inbound Cloud API webhook', icon: MessageSquare },
  { id: 'ai', title: 'AI understands request', sub: 'Intent + knowledge lookup', icon: Bot },
  { id: 'crm', title: 'CRM updated', sub: 'Contact tagged & stage set', icon: UserCheck },
  { id: 'product', title: 'Product selected', sub: 'SKU matched from catalog', icon: ShoppingBag },
  { id: 'paylink', title: 'Payment link sent', sub: 'Gateway checkout link', icon: CreditCard },
  { id: 'verified', title: 'Payment verified', sub: 'Signed webhook received', icon: CheckCircle2 },
  { id: 'confirm', title: 'Order confirmation sent', sub: 'Template receipt delivered', icon: CheckCircle2 },
];

export function AutomationStorySection() {
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState(NODES.length - 1);
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    if (reduced && runId === 0) {
      setStep(NODES.length - 1);
      return;
    }
    setStep(0);
    const id = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= NODES.length - 1) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, 550);
    return () => window.clearInterval(id);
  }, [runId, reduced]);

  return (
    <section id="workflow-story" className="bg-[#F6F5F3] py-20 sm:py-28">
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <FadeUp>
            <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-white px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
              Workflow Choreography (Illustrative Flow)
            </span>
            <h2
              className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
              style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.1rem)', lineHeight: 1.06 }}
            >
              From one message
              <span className="block text-[#5C554F]">to an entire workflow.</span>
            </h2>
          </FadeUp>

          <button
            type="button"
            onClick={() => {
              setStep(0);
              setRunId((n) => n + 1);
            }}
            className="inline-flex h-11 items-center gap-2 self-start rounded-full border border-[#E6E0D9] bg-white px-5 text-sm font-semibold text-[#121212] transition-colors hover:border-[#C34B0B] hover:text-[#C34B0B]"
          >
            <RotateCcw className="size-4" /> Replay workflow
          </button>
        </div>

        {/* Real React + SVG Node Visualization */}
        <div className="relative mt-12 rounded-[28px] border border-[#E6E0D9] bg-white p-6 shadow-[0_20px_60px_rgba(18,18,18,0.06)] sm:p-10">
          <svg
            aria-hidden="true"
            className="pointer-events-none hidden h-8 w-full lg:block"
            viewBox="0 0 1000 32"
            preserveAspectRatio="none"
          >
            <line x1="40" y1="16" x2="960" y2="16" stroke="#E6E0D9" strokeWidth="3" />
            <line
              x1="40"
              y1="16"
              x2={40 + (920 * step) / (NODES.length - 1)}
              y2="16"
              stroke="#C34B0B"
              strokeWidth="3"
              className="b4u-flow-line"
            />
          </svg>

          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {NODES.map((node, idx) => {
              const reached = idx <= step;
              const active = idx === step;
              return (
                <div
                  key={node.id}
                  className={cn(
                    'flex flex-col justify-between rounded-2xl border p-4 transition-all duration-400',
                    reached
                      ? 'border-[#C34B0B]/40 bg-[#F6F5F3]'
                      : 'border-[#E6E0D9] bg-white opacity-60',
                    active && 'ring-2 ring-[#C34B0B] shadow-md',
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'grid size-8 place-items-center rounded-xl transition-colors',
                          reached ? 'bg-[#C34B0B] text-white' : 'bg-[#EFECE6] text-[#5C554F]',
                        )}
                      >
                        <node.icon className="size-4" />
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-bold uppercase',
                          reached ? 'text-[#237B4B]' : 'text-[#5C554F]',
                        )}
                      >
                        {reached ? 'Done' : 'Queued'}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-sm font-bold text-[#121212]">
                      {node.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#5C554F]">{node.sub}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
