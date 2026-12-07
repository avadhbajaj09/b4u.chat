'use client';

import Image from 'next/image';
import {
  Bot,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Megaphone,
  MessageSquare,
  ShoppingBag,
  UserPlus,
  Workflow,
} from 'lucide-react';
import { FadeUp, MarqueeTrack, WordReveal } from '@/components/motion/primitives';

const AUDIENCE_TAGS = [
  'E-commerce',
  'Small businesses',
  'Agencies',
  'Developers',
  'Service businesses',
  'Entrepreneurs',
];

const MARQUEE_ROW_1 = [
  { label: 'New customer', icon: UserPlus, accent: '#C34B0B' },
  { label: 'WhatsApp message', icon: MessageSquare, accent: '#237B4B' },
  { label: 'Order received', icon: ShoppingBag, accent: '#F66B21' },
  { label: 'Payment completed', icon: CreditCard, accent: '#237B4B' },
];

const MARQUEE_ROW_2 = [
  { label: 'Appointment booked', icon: CalendarCheck, accent: '#C34B0B' },
  { label: 'AI response', icon: Bot, accent: '#3D160B' },
  { label: 'Workflow completed', icon: Workflow, accent: '#237B4B' },
  { label: 'Campaign delivered', icon: Megaphone, accent: '#F4B942' },
];

function InlinePhotoPill({ src, alt }: { src: string; alt: string }) {
  return (
    <span className="relative inline-block h-9 w-16 overflow-hidden rounded-full border border-[#E6E0D9] align-middle shadow-xs sm:h-11 sm:w-20">
      <Image src={src} alt={alt} fill sizes="80px" className="object-cover" />
    </span>
  );
}

export function StatementSection() {
  return (
    <section className="relative overflow-hidden bg-[#F6F5F3] py-20 sm:py-28">
      <div className="mx-auto max-w-[1100px] px-4 text-center sm:px-6 lg:px-8">
        <WordReveal
          className="font-display font-bold tracking-[-0.03em] text-[#121212]"
          words={[
            { text: 'Your' },
            {
              text: 'conversations,',
              pill: (
                <InlinePhotoPill
                  src="/images/redesign/ecommerce-founder.webp"
                  alt="Business conversations"
                />
              ),
            },
            { text: 'customers,' },
            {
              text: 'payments',
              accent: true,
              pill: (
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#FCEEE6] text-[#C34B0B] sm:size-11">
                  <CreditCard className="size-4 sm:size-5" />
                </span>
              ),
            },
            { text: 'and' },
            {
              text: 'workflows',
              pill: (
                <InlinePhotoPill
                  src="/images/redesign/developer-workspace.webp"
                  alt="Business workflows"
                />
              ),
            },
            { text: '—' },
            { text: 'finally' },
            { text: 'working' },
            { text: 'together.', accent: true },
          ]}
        />
        <style jsx>{`
          p {
            font-size: clamp(2rem, 4.4vw, 3.85rem);
            line-height: 1.16;
          }
        `}</style>

        <FadeUp delay={140}>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {AUDIENCE_TAGS.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#E6E0D9] bg-white px-4 py-1.5 text-xs font-semibold text-[#5C554F] shadow-2xs sm:text-sm"
              >
                {tag}
              </span>
            ))}
          </div>
        </FadeUp>
      </div>

      {/* Central Device Mockup flanked by Two Opposing Infinite Marquees */}
      <div className="relative mt-16">
        <div className="space-y-4">
          <MarqueeTrack direction="left" duration={34}>
            {MARQUEE_ROW_1.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-2xl border border-[#E6E0D9] bg-white px-5 py-3.5 shadow-[0_6px_20px_rgba(18,18,18,0.04)]"
              >
                <span
                  className="grid size-9 place-items-center rounded-xl text-white"
                  style={{ backgroundColor: item.accent }}
                >
                  <item.icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#121212]">{item.label}</p>
                  <p className="text-[11px] text-[#5C554F]">Synced to workspace</p>
                </div>
              </div>
            ))}
          </MarqueeTrack>

          <MarqueeTrack direction="right" duration={38}>
            {MARQUEE_ROW_2.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-2xl border border-[#E6E0D9] bg-white px-5 py-3.5 shadow-[0_6px_20px_rgba(18,18,18,0.04)]"
              >
                <span
                  className="grid size-9 place-items-center rounded-xl text-white"
                  style={{ backgroundColor: item.accent }}
                >
                  <item.icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#121212]">{item.label}</p>
                  <p className="text-[11px] text-[#5C554F]">Event-driven trigger</p>
                </div>
              </div>
            ))}
          </MarqueeTrack>
        </div>

        {/* Central Elevated Workspace Frame */}
        <FadeUp delay={180} className="relative z-10 mx-auto -mt-12 max-w-[330px] px-4 sm:max-w-[380px]">
          <div className="rounded-[34px] border border-[#E6E0D9] bg-[#121212] p-3 text-white shadow-[0_28px_70px_rgba(18,18,18,0.22)]">
            <div className="rounded-[24px] bg-white p-5 text-[#121212]">
              <div className="flex items-center justify-between border-b border-[#E6E0D9] pb-3">
                <span className="font-display text-sm font-bold">Unified Activity</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#237B4B]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#237B4B]">
                  <CheckCircle2 className="size-3" /> Connected
                </span>
              </div>
              <div className="mt-4 space-y-2.5">
                {[
                  { title: 'WhatsApp Reply Sent', meta: 'Team Inbox • 2s ago', tag: 'Inbox' },
                  { title: 'AI Knowledge Match', meta: 'Guardrails verified', tag: 'B4U AI' },
                  { title: 'Contact Tagged VIP', meta: 'CRM Pipeline updated', tag: 'CRM' },
                ].map((row) => (
                  <div
                    key={row.title}
                    className="flex items-center justify-between rounded-xl bg-[#F6F5F3] px-3 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#121212]">{row.title}</p>
                      <p className="text-[11px] text-[#5C554F]">{row.meta}</p>
                    </div>
                    <span className="rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-[#C34B0B]">
                      {row.tag}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
