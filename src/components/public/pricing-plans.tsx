import { ArrowRight, Check, Landmark, Smartphone } from 'lucide-react';
import { FadeUp, RolloverButton } from '@/components/motion/primitives';

interface PricingPlan {
  id: string;
  badge: string;
  name: string;
  priceUsd: number;
  billingCycle: string;
  summary: string;
  highlighted?: boolean;
  features: readonly string[];
}

const PLAN_FEATURES: readonly string[] = [
  '14 days free — no credit card required to start',
  '0% Markup on Meta WhatsApp Cloud API rates',
  'Multi-agent shared Team Inbox & role permissions',
  'AI Agents, Knowledge Base & Testing Playground',
  'Visual Flow Builder, Automations & Broadcasts',
  'Contacts CRM, Kanban Pipelines, REST API & Webhooks',
];

const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: 'six-months',
    badge: '6 Months Plan',
    name: 'Half-Yearly Plan',
    priceUsd: 80,
    billingCycle: 'USD / 6 months',
    summary: '14 days free, then $80 USD for 6 months of full workspace access.',
    features: PLAN_FEATURES,
  },
  {
    id: 'one-year',
    badge: 'Best Value • Save $40',
    name: 'Annual Plan (1 Year)',
    priceUsd: 120,
    billingCycle: 'USD / year',
    summary: '14 days free, then $120 USD for 1 full year of uninterrupted access.',
    highlighted: true,
    features: PLAN_FEATURES,
  },
];

const PAYMENT_METHODS = [
  {
    id: 'bank-transfer',
    name: 'Bank Transfer',
    detail: 'Direct bank / wire transfer (NEFT, IMPS, RTGS, or international wire)',
    icon: Landmark,
  },
  {
    id: 'upi',
    name: 'UPI',
    detail: 'Instant payment via any supported UPI app or QR code',
    icon: Smartphone,
  },
] as const;

interface PricingPlansSectionProps {
  /** Show the section heading above the cards (enabled on homepage, omitted under /pricing hero). */
  showHeader?: boolean;
  /** Optional HTML id for anchor navigation. */
  id?: string;
}

/**
 * Shared public pricing block featuring strictly the 6-month ($80 USD) and
 * 1-year ($120 USD) plans after a 14-day free trial, with only Bank Transfer
 * and UPI listed as payment methods.
 */
export function PricingPlansSection({ showHeader = true, id = 'pricing' }: PricingPlansSectionProps) {
  return (
    <section id={id} className="border-t border-slate-100 bg-slate-50/70 py-16 sm:py-20">
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
        {showHeader ? (
          <FadeUp className="mx-auto mb-12 max-w-3xl text-center">
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
              14 Days Free Trial &bull; 0% Meta API Markup
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Simple pricing for <span className="text-[#5E4BF4]">6 months or 1 year</span>
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Start with 14 days free. After your trial, pay $80 USD for 6 months or $120 USD for 1 year.
            </p>
          </FadeUp>
        ) : null}

        <div className="grid gap-8 lg:grid-cols-2">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={
                plan.highlighted
                  ? 'flex flex-col rounded-[28px] border-2 border-[#5E4BF4] bg-white p-8 shadow-[0_20px_50px_rgba(94,75,244,0.12)]'
                  : 'flex flex-col rounded-[28px] border border-slate-200 bg-white p-8'
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={
                    plan.highlighted
                      ? 'text-xs font-bold uppercase tracking-wider text-[#5E4BF4]'
                      : 'text-xs font-bold uppercase tracking-wider text-slate-500'
                  }
                >
                  {plan.badge}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  14 days free
                </span>
              </div>

              <h3 className="mt-3 font-display text-xl font-bold text-slate-900">{plan.name}</h3>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-5xl font-bold text-slate-900">
                  ${plan.priceUsd}
                </span>
                <span className="text-sm font-medium text-slate-500">{plan.billingCycle}</span>
              </div>

              <p className="mt-2 text-sm text-slate-600">{plan.summary}</p>

              <ul className="mt-6 space-y-3 text-sm text-slate-800">
                {plan.features.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-8">
                <RolloverButton
                  href="/signup"
                  variant={plan.highlighted ? 'primary' : 'dark'}
                  className="w-full"
                >
                  Start 14-day free trial <ArrowRight className="h-4 w-4" />
                </RolloverButton>
              </div>
            </div>
          ))}
        </div>

        {/* Accepted Payment Methods (strictly Bank Transfer and UPI) */}
        <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Accepted Payment Methods
              </h3>
              <p className="text-sm text-slate-600">
                Only two payment methods are accepted after your 14-day free trial.
              </p>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
              Bank Transfer &bull; UPI
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {PAYMENT_METHODS.map((method) => {
              const Icon = method.icon;
              return (
                <div
                  key={method.id}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#EEF2FF] text-[#5E4BF4]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">{method.name}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{method.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
