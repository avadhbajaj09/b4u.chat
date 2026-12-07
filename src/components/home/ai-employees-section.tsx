'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Bot, CheckCircle2, Sparkles, UserCheck } from 'lucide-react';
import { FadeUp } from '@/components/motion/primitives';
import { StatusBadge } from '@/components/public/status-badge';
import type { FeatureStatus } from '@/lib/registry';
import { cn } from '@/lib/utils';

interface AgentStep {
  id: string;
  role: string;
  status: FeatureStatus;
  summary: string;
  customerMsg: string;
  agentMsg: string;
  toolCall: string;
  workflowAction: string;
}

const AI_AGENTS: AgentStep[] = [
  {
    id: 'support',
    role: 'AI Customer Support Agent',
    status: 'available',
    summary: 'Answers policy, shipping, and FAQ questions from your verified workspace knowledge base.',
    customerMsg: 'Hi, what are your support hours and return policy?',
    agentMsg: 'Support is open Mon–Sat 9 AM–7 PM IST. Unopened items can be returned within 14 days.',
    toolCall: 'knowledge.search("return_policy") → 2 matches',
    workflowAction: 'Handover rule ready if customer requests agent',
  },
  {
    id: 'sales',
    role: 'AI Sales Assistant',
    status: 'available',
    summary: 'Qualifies inbound leads, captures requirements, and routes warm prospects into B4U CRM.',
    customerMsg: 'We need WhatsApp API for 40,000 monthly messages.',
    agentMsg: 'Great fit — B4U charges 0% Meta API markup. Want me to connect you with onboarding?',
    toolCall: 'crm.tagContact("High Volume")',
    workflowAction: 'Assigned to Sales Pipeline → Qualified',
  },
  {
    id: 'marketing',
    role: 'AI Marketing Assistant',
    status: 'available',
    summary: 'Drafts compliant Meta WhatsApp templates with clean variable placeholders.',
    customerMsg: 'Draft a back-in-stock campaign template for VIP shoppers.',
    agentMsg: 'Generated utility/marketing draft with {{1}} name & {{2}} item variables ready for Meta review.',
    toolCall: 'templates.draft("back_in_stock")',
    workflowAction: 'Ready to submit in Templates Manager',
  },
  {
    id: 'shopping',
    role: 'AI Shopping Assistant',
    status: 'coming_soon',
    summary: 'Recommends products from synced Shopify or WooCommerce catalogs directly in chat.',
    customerMsg: 'Looking for a gift bundle under ₹2,000.',
    agentMsg: 'Here are 2 top-rated bundles in stock — tap to view details or checkout.',
    toolCall: 'commerce.catalogLookup(maxPrice: 2000)',
    workflowAction: 'Catalog sync preview (Coming Soon)',
  },
  {
    id: 'booking',
    role: 'AI Booking Assistant',
    status: 'planned',
    summary: 'Shares open calendar slots, books appointments, and schedules automated reminders.',
    customerMsg: 'Can I book a consultation tomorrow at 4 PM?',
    agentMsg: '4:00 PM IST is available. Confirm below to lock your Google Calendar invite.',
    toolCall: 'calendar.checkAvailability("tomorrow")',
    workflowAction: 'Google Calendar integration (Planned)',
  },
];

export function AiEmployeesSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = AI_AGENTS[activeIdx];

  return (
    <section className="relative overflow-hidden bg-[#121212] py-20 text-white sm:py-28">
      <div className="pointer-events-none absolute inset-0 opacity-35">
        <Image
          src="/images/redesign/ai-assistant-background.webp"
          alt="Warm studio backdrop for AI team"
          fill
          sizes="100vw"
          className="object-cover"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <FadeUp className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#F4B942]">
            <Sparkles className="size-3.5" /> Intelligent business automation
          </span>
          <h2
            className="mt-4 font-display font-bold tracking-[-0.03em]"
            style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.25rem)', lineHeight: 1.06 }}
          >
            Meet the AI team
            <span className="block text-[#F66B21]">that works with you.</span>
          </h2>
        </FadeUp>

        <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Agent Selector Steps (stacked on mobile, scroll/click interactive on desktop) */}
          <div className="space-y-3 lg:col-span-6">
            {AI_AGENTS.map((agent, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={cn(
                    'w-full rounded-[20px] border p-5 text-left transition-all duration-300',
                    active
                      ? 'border-[#F66B21] bg-white/10 shadow-[0_12px_32px_rgba(195,75,11,0.22)]'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display text-lg font-bold text-white">
                      {agent.role}
                    </span>
                    <StatusBadge status={agent.status} surface="dark" />
                  </div>
                  <p className="mt-2 text-sm text-white/75">{agent.summary}</p>
                </button>
              );
            })}
          </div>

          {/* Right: Sticky Animated Device Interface */}
          <div className="lg:sticky lg:top-28 lg:col-span-6">
            <div className="rounded-[28px] border border-white/15 bg-[#1B1715]/95 p-6 shadow-[0_24px_70px_rgba(0,0,0,0.5)] backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-[#C34B0B] text-white">
                    <Bot className="size-5" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-white">{current.role}</p>
                    <p className="text-xs text-emerald-400">Guardrails Active • Human Handover Ready</p>
                  </div>
                </div>
                <StatusBadge status={current.status} surface="dark" />
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white/10 p-3.5 text-white/90">
                  {current.customerMsg}
                </div>

                <div className="rounded-xl border border-[#F4B942]/30 bg-[#3D160B]/60 px-3.5 py-2 font-mono text-xs text-[#F4B942]">
                  {current.toolCall}
                </div>

                <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-[#C34B0B] p-3.5 text-white">
                  {current.agentMsg}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 text-white/85">
                  <CheckCircle2 className="size-4 text-[#237B4B]" />
                  {current.workflowAction}
                </span>
                <span className="inline-flex items-center gap-1 text-white/60">
                  <UserCheck className="size-3.5" /> Handover safe
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
