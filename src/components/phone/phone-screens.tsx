'use client';

import {
  Bot,
  CalendarCheck,
  Check,
  CheckCircle2,
  Code2,
  CreditCard,
  Mail,
  Megaphone,
  MessageSquare,
  Plug,
  ShoppingBag,
  Sparkles,
  Users,
  Workflow,
} from 'lucide-react';
import { MODULE_MAP, type ModuleId } from '@/lib/registry';
import { StatusBadge } from '@/components/public/status-badge';

export type PhoneScreenId = Exclude<ModuleId, 'growth-tools' | 'enterprise'> | 'overview';

function OrangeAreaChart({
  headline = '94% delivered',
  badge = 'This week',
}: {
  headline?: string;
  badge?: string;
}) {
  return (
    <div className="mt-3 rounded-2xl border border-white/10 bg-[#1F1E1D] p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white">{headline}</span>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] text-white/75">
          {badge}
        </span>
      </div>
      <svg viewBox="0 0 240 82" className="mt-2 h-20 w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="b4uAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F4510A" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#F4510A" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[35, 75, 115, 155, 195].map((x) => (
          <line
            key={x}
            x1={x}
            y1="8"
            x2={x}
            y2="68"
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="3 3"
          />
        ))}
        <path
          d="M 4 56 C 22 10, 42 18, 60 30 C 78 42, 92 24, 112 44 C 132 62, 152 14, 174 22 C 196 30, 214 48, 236 38 L 236 70 L 4 70 Z"
          fill="url(#b4uAreaGrad)"
        />
        <path
          d="M 4 56 C 22 10, 42 18, 60 30 C 78 42, 92 24, 112 44 C 132 62, 152 14, 174 22 C 196 30, 214 48, 236 38"
          fill="none"
          stroke="#F66B21"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="112" cy="44" r="5" fill="#141414" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>
      <div className="mt-1 flex justify-between text-[9px] text-white/45">
        <span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span>
      </div>
    </div>
  );
}

function KpiPair({
  leftNum,
  leftLabel,
  rightNum,
  rightLabel,
}: {
  leftNum: string;
  leftLabel: string;
  rightNum: string;
  rightLabel: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="flex items-center gap-2.5 rounded-2xl border border-[#E6E0D9] bg-white px-3 py-2.5 shadow-2xs">
        <span className="font-display text-lg font-bold text-[#121212]">{leftNum}</span>
        <span className="text-[10px] leading-tight text-[#5C554F]">{leftLabel}</span>
      </div>
      <div className="flex items-center gap-2.5 rounded-2xl border border-[#E6E0D9] bg-white px-3 py-2.5 shadow-2xs">
        <span className="font-display text-lg font-bold text-[#121212]">{rightNum}</span>
        <span className="text-[10px] leading-tight text-[#5C554F]">{rightLabel}</span>
      </div>
    </div>
  );
}

function PastelRow({
  cards,
  heading,
}: {
  heading: string;
  cards: Array<{ pill: string; pillBg: string; cardBg: string; title: string; sub: string }>;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold text-[#121212]">{heading}</p>
      <div className="grid grid-cols-2 gap-2">
        {cards.map((c) => (
          <div
            key={c.title}
            className="rounded-2xl border border-black/5 p-2.5"
            style={{ backgroundColor: c.cardBg }}
          >
            <span
              className="inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold text-white"
              style={{ backgroundColor: c.pillBg }}
            >
              {c.pill}
            </span>
            <p className="mt-2 text-[11px] font-bold text-[#121212]">{c.title}</p>
            <p className="mt-0.5 text-[9.5px] leading-tight text-[#494542]">{c.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function AiFooterSuggestion({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mt-auto">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="grid size-5 place-items-center rounded-full bg-[#C34B0B] text-white">
          <Bot className="size-3" />
        </span>
        <span className="text-[11px] font-bold text-[#121212]">B4U AI Assist</span>
      </div>
      <div className="rounded-2xl border border-[#E6E0D9] bg-white px-3 py-2.5">
        <p className="text-[11px] font-semibold text-[#121212]">{title}</p>
        <p className="mt-0.5 text-[10px] text-[#5C554F]">{desc}</p>
      </div>
    </div>
  );
}

export function B4uPhoneScreen({ screen }: { screen: PhoneScreenId }) {
  const mod = screen === 'overview' ? MODULE_MAP.analytics : MODULE_MAP[screen];

  return (
    <div className="flex flex-1 flex-col bg-[#F6F5F3] text-[#121212]">
      {/* Dark Curved Upper Header (referencing phone-weekly-overview-reference.webp) */}
      <div className="rounded-b-[28px] bg-[#141414] px-4 pt-2 pb-4 text-white">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display text-base font-bold leading-tight">
              {screen === 'overview' ? 'Workspace Overview' : mod.name}
            </p>
            <p className="mt-0.5 text-[10.5px] text-white/65">
              {screen === 'overview'
                ? 'Illustrative preview across modules'
                : mod.tagline}
            </p>
          </div>
          {screen !== 'overview' && <StatusBadge status={mod.status} surface="dark" />}
        </div>

        {(screen === 'overview' || screen === 'analytics' || screen === 'campaigns') && (
          <OrangeAreaChart
            headline={
              screen === 'campaigns'
                ? '96% template read rate (demo)'
                : '86% workflow efficiency (demo)'
            }
            badge="Last 7 days"
          />
        )}

        {screen === 'connect' && (
          <div className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-white">
                <MessageSquare className="size-3.5 text-[#237B4B]" /> WhatsApp Cloud API
              </span>
              <span className="text-emerald-400">Connected</span>
            </div>
            <div className="flex items-center justify-between text-white/65">
              <span className="flex items-center gap-1.5">
                <Mail className="size-3.5" /> Instagram DM &amp; Email
              </span>
              <span>Planned</span>
            </div>
          </div>
        )}

        {screen === 'inbox' && (
          <div className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[10.5px]">
            <div className="flex justify-between text-white/60">
              <span>#1042 • Order Inquiry</span>
              <span className="text-[#F4B942]">Agent: Riya</span>
            </div>
            <p className="rounded-xl bg-white/10 px-2.5 py-1.5 text-white">
              &ldquo;Can you share my invoice PDF?&rdquo;
            </p>
          </div>
        )}

        {screen === 'ai' && (
          <div className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[10.5px]">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#F4B942]">
              <Sparkles className="size-3" /> knowledge.lookup(&quot;shipping&quot;)
            </div>
            <p className="rounded-xl bg-[#C34B0B] px-2.5 py-1.5 text-white">
              Orders ship within 24h. Handover ready if needed.
            </p>
          </div>
        )}

        {screen === 'automation' && (
          <div className="mt-3 flex items-center justify-between gap-1.5 rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[10px] font-semibold">
            <span className="rounded-lg bg-white/10 px-2 py-1">Trigger</span>
            <span className="h-0.5 flex-1 bg-[#F66B21]" />
            <span className="rounded-lg bg-[#C34B0B] px-2 py-1">Condition</span>
            <span className="h-0.5 flex-1 bg-[#237B4B]" />
            <span className="rounded-lg bg-[#237B4B] px-2 py-1">Send</span>
          </div>
        )}

        {screen === 'commerce' && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[11px]">
            <div className="flex items-center gap-2">
              <ShoppingBag className="size-4 text-[#F66B21]" />
              <div>
                <p className="font-semibold">Cart #892 • ₹2,499</p>
                <p className="text-[10px] text-white/60">COD → Prepaid nudge</p>
              </div>
            </div>
            <span className="text-[10px] text-[#F4B942]">Coming Soon</span>
          </div>
        )}

        {screen === 'payments' && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[11px]">
            <div className="flex items-center gap-2">
              <CreditCard className="size-4 text-[#F4B942]" />
              <div>
                <p className="font-semibold">Stripe Wallet Top-Up</p>
                <p className="text-[10px] text-emerald-400">Webhook verified</p>
              </div>
            </div>
            <span className="font-bold text-white">$100 USD</span>
          </div>
        )}

        {screen === 'crm' && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[11px]">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-[#F66B21]" />
              <div>
                <p className="font-semibold">Stage: Qualified Lead</p>
                <p className="text-[10px] text-white/60">Tags: VIP, WhatsApp</p>
              </div>
            </div>
            <span className="rounded-full bg-[#237B4B]/25 px-2 py-0.5 text-[10px] text-emerald-300">
              Deduplicated
            </span>
          </div>
        )}

        {screen === 'booking' && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[11px]">
            <div className="flex items-center gap-2">
              <CalendarCheck className="size-4 text-[#F4B942]" />
              <div>
                <p className="font-semibold">Thu • 4:00 PM Slot</p>
                <p className="text-[10px] text-white/60">Google Calendar sync</p>
              </div>
            </div>
            <span className="text-[10px] text-white/70">Planned</span>
          </div>
        )}

        {screen === 'integrations' && (
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold">
              <Plug className="size-3.5 text-[#F66B21]" /> Google Sheets + Stripe
            </span>
            <span className="text-emerald-400">Active</span>
          </div>
        )}

        {screen === 'developers' && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-[#1F1E1D] p-3 font-mono text-[10px] text-[#F4B942]">
            <div className="flex items-center justify-between text-white/60">
              <span>POST /api/v1/messages</span>
              <span className="text-emerald-400">200 OK</span>
            </div>
            <p className="mt-1 text-white/80">MCP Server: stdio ready</p>
          </div>
        )}
      </div>

      {/* Warm-White Lower Section (referencing phone-weekly-overview-reference.webp) */}
      <div className="flex flex-1 flex-col gap-3 px-4 pt-3.5 pb-2">
        <KpiPair
          leftNum={screen === 'campaigns' ? '0%' : '24h'}
          leftLabel={screen === 'campaigns' ? 'Meta API markup' : 'Service window'}
          rightNum={screen === 'developers' ? 'MCP' : 'RLS'}
          rightLabel={screen === 'developers' ? 'Server ready' : 'Tenant isolated'}
        />

        <PastelRow
          heading="Active Modules"
          cards={
            screen === 'connect' || screen === 'inbox'
              ? [
                  {
                    pill: 'Live',
                    pillBg: '#237B4B',
                    cardBg: '#DFF5DF',
                    title: 'Cloud API',
                    sub: '0% markup & buttons',
                  },
                  {
                    pill: 'AI',
                    pillBg: '#C34B0B',
                    cardBg: '#FCE8DF',
                    title: 'Smart Drafts',
                    sub: 'Human handover safe',
                  },
                ]
              : [
                  {
                    pill: 'Flow',
                    pillBg: '#237B4B',
                    cardBg: '#DFF5DF',
                    title: 'Visual Builder',
                    sub: 'Triggers, delays, logs',
                  },
                  {
                    pill: 'CRM',
                    pillBg: '#4668EA',
                    cardBg: '#E6ECFF',
                    title: 'Kanban Leads',
                    sub: 'Tags & CSV import',
                  },
                ]
          }
        />

        <AiFooterSuggestion
          title={
            screen === 'developers'
              ? 'Scoped Keys & HMAC Webhooks'
              : 'Illustrative Product Preview'
          }
          desc={
            screen === 'developers'
              ? 'Connect Codex, Claude & Cursor via mcp-server.'
              : `${mod.name} — ${mod.highlights[0]}`
          }
        />
      </div>
    </div>
  );
}

export const TWELVE_PHONE_MODULES: Array<{
  id: Exclude<PhoneScreenId, 'overview'>;
  icon: typeof MessageSquare;
}> = [
  { id: 'connect', icon: MessageSquare },
  { id: 'inbox', icon: MessageSquare },
  { id: 'ai', icon: Bot },
  { id: 'automation', icon: Workflow },
  { id: 'commerce', icon: ShoppingBag },
  { id: 'payments', icon: CreditCard },
  { id: 'crm', icon: Users },
  { id: 'campaigns', icon: Megaphone },
  { id: 'analytics', icon: Sparkles },
  { id: 'booking', icon: CalendarCheck },
  { id: 'integrations', icon: Plug },
  { id: 'developers', icon: Code2 },
];

export { Check, CheckCircle2 };
