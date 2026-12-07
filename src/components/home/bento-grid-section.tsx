'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  Calendar,
  CreditCard,
  Megaphone,
  MessageSquare,
  Plug,
  ShoppingBag,
  Users,
  Workflow,
} from 'lucide-react';
import { FadeUp, StaggerItem } from '@/components/motion/primitives';
import { StatusBadge } from '@/components/public/status-badge';

export function BentoGridSection() {
  return (
    <section id="features" className="bg-[#F6F5F3] py-20 sm:py-28">
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <FadeUp className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-[#E6E0D9] bg-white px-3.5 py-1 text-xs font-semibold text-[#C34B0B]">
            Everything works together
          </span>
          <h2
            className="mt-4 font-display font-bold tracking-[-0.03em] text-[#121212]"
            style={{ fontSize: 'clamp(2.25rem, 4.5vw, 4.25rem)', lineHeight: 1.06 }}
          >
            Powerful tools.
            <span className="block text-[#5C554F]">One simple workspace.</span>
          </h2>
        </FadeUp>

        {/* Editorial Bento Grid (10 distinct interactive capability cards) */}
        <div className="mt-14 grid gap-5 md:grid-cols-6 lg:grid-cols-12">
          {/* Card 1 — Unified Inbox (span 7) */}
          <StaggerItem index={0} className="md:col-span-6 lg:col-span-7">
            <Link
              href="/features/inbox"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(18,18,18,0.08)] sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">
                    <MessageSquare className="size-4" /> Unified Inbox
                  </span>
                  <StatusBadge status="available" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold text-[#121212] group-hover:text-[#C34B0B]">
                  Multi-agent WhatsApp inbox built for speed
                </h3>
                <p className="mt-1.5 text-sm text-[#5C554F]">
                  Real-time chats, teammate assignment, internal notes, quick replies, and AI reply drafts.
                </p>
              </div>

              <div className="mt-6 rounded-2xl border border-[#E6E0D9] bg-[#F6F5F3] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#121212]">#1042 • Priya Sharma</span>
                  <span className="rounded-full bg-[#237B4B]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#237B4B]">
                    Assigned: Riya
                  </span>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="max-w-[80%] rounded-xl bg-white px-3 py-2 text-[#121212] shadow-2xs">
                    Can you share GST invoice for last week’s order?
                  </div>
                  <div className="ml-auto max-w-[80%] rounded-xl bg-[#C34B0B] px-3 py-2 text-white">
                    Sure! Uploading your PDF invoice right now.
                  </div>
                </div>
              </div>
            </Link>
          </StaggerItem>

          {/* Card 2 — AI Agents (span 5, dark editorial) */}
          <StaggerItem index={1} className="md:col-span-6 lg:col-span-5">
            <Link
              href="/features/ai"
              className="group flex h-full flex-col justify-between rounded-[24px] bg-[#121212] p-6 text-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(18,18,18,0.22)] sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F66B21]">
                    <Bot className="size-4" /> AI Agents
                  </span>
                  <StatusBadge status="available" surface="dark" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold group-hover:text-[#F66B21]">
                  Knowledge-grounded AI replies
                </h3>
                <p className="mt-1.5 text-sm text-white/70">
                  Reads workspace docs, prevents hallucinations, and hands over to humans anytime.
                </p>
              </div>

              <div className="mt-6 rounded-2xl border border-white/15 bg-white/5 p-4 text-xs">
                <p className="text-white/60">Prompt: &ldquo;Return policy for bulk orders?&rdquo;</p>
                <div className="mt-2.5 rounded-xl bg-[#3D160B]/70 p-3 text-white/95">
                  <span className="font-semibold text-[#F4B942]">AI Agent:</span> 14-day unopened return window verified from Knowledge Base.
                </div>
              </div>
            </Link>
          </StaggerItem>

          {/* Card 3 — Workflow Automation (span 5) */}
          <StaggerItem index={2} className="md:col-span-6 lg:col-span-5">
            <Link
              href="/features/automation"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(18,18,18,0.08)] sm:p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">
                    <Workflow className="size-4" /> Workflow Automation
                  </span>
                  <StatusBadge status="available" />
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold text-[#121212] group-hover:text-[#C34B0B]">
                  Visual drag-and-drop flows
                </h3>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl border border-[#E6E0D9] bg-[#F6F5F3] p-4 text-[11px] font-semibold">
                <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-2xs">Trigger</span>
                <span className="h-0.5 flex-1 bg-[#C34B0B]" />
                <span className="rounded-lg bg-[#FCEEE6] px-2.5 py-1.5 text-[#C34B0B]">Condition</span>
                <span className="h-0.5 flex-1 bg-[#237B4B]" />
                <span className="rounded-lg bg-[#237B4B] px-2.5 py-1.5 text-white">Send</span>
              </div>
            </Link>
          </StaggerItem>

          {/* Card 4 — Commerce (span 4) */}
          <StaggerItem index={3} className="md:col-span-3 lg:col-span-4">
            <Link
              href="/features/commerce"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(18,18,18,0.08)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">
                    <ShoppingBag className="size-4" /> Commerce
                  </span>
                  <StatusBadge status="coming_soon" />
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-[#121212]">
                  Cart recovery &amp; COD verification
                </h3>
              </div>
              <div className="mt-4 rounded-xl bg-[#F6F5F3] p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-[#121212]">
                  <span>Shopify / Woo Sync</span>
                  <span className="text-[#C34B0B]">COD → Prepaid</span>
                </div>
                <p className="mt-1 text-[11px] text-[#5C554F]">Illustrative preview</p>
              </div>
            </Link>
          </StaggerItem>

          {/* Card 5 — Payments (span 3) */}
          <StaggerItem index={4} className="md:col-span-3 lg:col-span-3">
            <Link
              href="/features/payments"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-[#3D160B] p-6 text-white transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <CreditCard className="size-5 text-[#F4B942]" />
                  <StatusBadge status="beta" surface="dark" />
                </div>
                <h3 className="mt-3 font-display text-xl font-bold">B4U Pay</h3>
                <p className="mt-1 text-xs text-white/75">
                  Stripe live for wallet billing; multi-gateway payment links planned.
                </p>
              </div>
              <div className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-[#F4B942]">
                Verified Webhook Layer
              </div>
            </Link>
          </StaggerItem>

          {/* Card 6 — Campaigns (span 4) */}
          <StaggerItem index={5} className="md:col-span-3 lg:col-span-4">
            <Link
              href="/features/campaigns"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">
                    <Megaphone className="size-4" /> Campaigns
                  </span>
                  <StatusBadge status="available" />
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-[#121212]">
                  Scheduled broadcasts &amp; Meta templates
                </h3>
              </div>
              <div className="mt-4 space-y-1.5 rounded-xl bg-[#F6F5F3] p-3 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>Meta Template Status</span>
                  <span className="text-[#237B4B]">Approved</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E0D9]">
                  <div className="h-full w-4/5 rounded-full bg-[#237B4B]" />
                </div>
              </div>
            </Link>
          </StaggerItem>

          {/* Card 7 — Analytics (span 4) */}
          <StaggerItem index={6} className="md:col-span-3 lg:col-span-4">
            <Link
              href="/features/analytics"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">
                    <BarChart3 className="size-4" /> Analytics
                  </span>
                  <StatusBadge status="available" />
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-[#121212]">
                  Delivery, AI &amp; cost clarity
                </h3>
              </div>
              <div className="mt-4 flex items-end gap-1.5 rounded-xl bg-[#F6F5F3] p-3">
                {[38, 62, 54, 80, 72, 92].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-md bg-[#C34B0B]"
                    style={{ height: `${Math.round(h * 0.45)}px`, opacity: 0.45 + i * 0.1 }}
                  />
                ))}
              </div>
            </Link>
          </StaggerItem>

          {/* Card 8 — CRM (span 4) */}
          <StaggerItem index={7} className="md:col-span-6 lg:col-span-4">
            <Link
              href="/features/crm"
              className="group flex h-full flex-col justify-between rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">
                    <Users className="size-4" /> CRM &amp; Pipelines
                  </span>
                  <StatusBadge status="available" />
                </div>
                <h3 className="mt-3 font-display text-xl font-bold text-[#121212]">
                  Deduplicated contacts &amp; Kanban
                </h3>
              </div>
              <div className="mt-4 flex gap-2 text-[11px] font-semibold">
                <span className="flex-1 rounded-lg bg-[#F6F5F3] p-2 text-center">Qualified</span>
                <span className="flex-1 rounded-lg bg-[#FCEEE6] p-2 text-center text-[#C34B0B]">Proposal</span>
                <span className="flex-1 rounded-lg bg-[#237B4B]/10 p-2 text-center text-[#237B4B]">Won</span>
              </div>
            </Link>
          </StaggerItem>

          {/* Card 9 — Bookings (span 6) */}
          <StaggerItem index={8} className="md:col-span-3 lg:col-span-6">
            <Link
              href="/features/booking"
              className="group flex h-full items-center justify-between gap-4 rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Calendar className="size-4 text-[#C34B0B]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C34B0B]">Bookings</span>
                  <StatusBadge status="planned" />
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-[#121212]">
                  Appointments, reminders &amp; QR tickets
                </h3>
                <p className="mt-1 text-xs text-[#5C554F]">Google Calendar sync &amp; conversational scheduling.</p>
              </div>
              <ArrowUpRight className="size-5 shrink-0 text-[#5C554F] group-hover:text-[#C34B0B]" />
            </Link>
          </StaggerItem>

          {/* Card 10 — Integrations (span 6) */}
          <StaggerItem index={9} className="md:col-span-3 lg:col-span-6">
            <Link
              href="/marketplace"
              className="group flex h-full items-center justify-between gap-4 rounded-[24px] border border-[#E6E0D9] bg-white p-6 transition-all duration-300 hover:-translate-y-1"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Plug className="size-4 text-[#237B4B]" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#237B4B]">Integrations</span>
                  <StatusBadge status="available" />
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-[#121212]">
                  Google Sheets, Stripe, REST API &amp; MCP
                </h3>
                <p className="mt-1 text-xs text-[#5C554F]">Connect Codex, Claude, Cursor &amp; 40+ ecosystem tools.</p>
              </div>
              <ArrowUpRight className="size-5 shrink-0 text-[#5C554F] group-hover:text-[#C34B0B]" />
            </Link>
          </StaggerItem>
        </div>
      </div>
    </section>
  );
}
