'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Gauge,
  MessageSquare,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ConnectWhatsAppModal } from '@/components/dashboard/connect-whatsapp-modal';
import type { WhatsAppAccountOverview } from '@/lib/whatsapp/account-overview';
import { cn } from '@/lib/utils';

interface WhatsAppAccountOverviewCardProps {
  connected: boolean | null;
  overview: WhatsAppAccountOverview | null;
  loading?: boolean;
  onRefresh?: () => void;
}

const STATUS_STYLE: Record<WhatsAppAccountOverview['account_status'], string> = {
  Connected: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  Limited: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Pending: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Flagged: 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  Restricted: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
};

const QUALITY_STYLE: Record<WhatsAppAccountOverview['quality_label'], string> = {
  High: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  Medium: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Low: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
  Unknown: 'border-border bg-muted text-muted-foreground',
};

export function WhatsAppAccountOverviewCard({
  connected,
  overview,
  loading = false,
  onRefresh,
}: WhatsAppAccountOverviewCardProps) {
  const [connectOpen, setConnectOpen] = useState(false);

  if (connected === null || loading) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <div className="h-5 w-48 animate-pulse rounded bg-muted" />
          <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </section>
    );
  }

  if (!connected || !overview) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">Your WhatsApp API Account</h2>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Not Connected
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Connect your official WhatsApp Business API number to view live messaging limits, quality rating, billing, and verification status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConnectOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <MessageSquare className="size-4" />
            Connect WhatsApp
          </button>
        </div>

        <ConnectWhatsAppModal
          open={connectOpen}
          onClose={() => setConnectOpen(false)}
          onSuccess={() => {
            setConnectOpen(false);
            onRefresh?.();
          }}
        />
      </section>
    );
  }

  const isBusinessVerified =
    overview.business_verification_status?.toLowerCase() === 'verified';

  return (
    <section
      aria-labelledby="wa-account-overview-heading"
      className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="wa-account-overview-heading" className="text-lg font-semibold text-foreground">
            Your WhatsApp API Account
          </h2>
          <p className="text-xs text-muted-foreground">
            Live account status synced from Meta WhatsApp Cloud API
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-3.5" />
            WhatsApp Business API Connected
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh WhatsApp account overview"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <RefreshCw className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Account Overview Metrics */}
      <div className="rounded-xl border border-border bg-muted/35 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Account Overview
          </span>
          <a
            href={overview.insights_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <BarChart3 className="size-3.5" />
            Message Usage &middot; View Insights
            <ExternalLink className="size-3" />
          </a>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-border bg-card p-3.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Building2 className="size-3.5" /> Business
            </span>
            <p className="mt-1.5 truncate text-sm font-semibold text-foreground">
              {overview.business_name || 'Connected Business'}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Phone className="size-3.5" /> WhatsApp Number
            </span>
            <p className="mt-1.5 truncate text-sm font-semibold text-foreground tabular-nums">
              {overview.display_phone_number || overview.phone_number_id}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Gauge className="size-3.5" /> Message Limit (24h)
            </span>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold text-foreground tabular-nums">
                {overview.messaging_limit_label}
              </span>
              <a
                href={overview.business_verification_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Increase limit
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5">
            <span className="text-[11px] font-medium text-muted-foreground">Account Status</span>
            <div className="mt-1.5">
              <span
                className={cn(
                  'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  STATUS_STYLE[overview.account_status],
                )}
              >
                {overview.account_status}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Sparkles className="size-3.5" /> Quality Rating
            </span>
            <div className="mt-1.5">
              <span
                className={cn(
                  'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                  QUALITY_STYLE[overview.quality_label],
                )}
              >
                {overview.quality_label}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Connected Status + Quick Actions */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              WhatsApp Business API Connected
            </p>
            <p className="text-xs text-muted-foreground">
              Your WhatsApp Business API is successfully connected and ready to use.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={overview.profile_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
          >
            Update Business Profile <ExternalLink className="size-3" />
          </a>
          <button
            type="button"
            onClick={() => setConnectOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            Reconnect WhatsApp
          </button>
        </div>
      </div>

      {/* Payment Method & Business Verification Checklist */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Step 1-2: Add Payment Method */}
        <div className="flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <CreditCard className="size-4 text-primary" />
                Add Payment Method
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                <AlertCircle className="size-3" /> Action Required
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Add a payment method to pay Meta directly for WhatsApp API messages (0% B4U markup).
            </p>
            <ol className="mt-3 space-y-1.5 text-xs text-foreground">
              <li className="flex items-start gap-2">
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                  1
                </span>
                <span>Click Add Payment Method and enter your payment details in Meta Business Manager.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                  2
                </span>
                <span>Complete business billing info.</span>
              </li>
            </ol>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <a
              href={overview.billing_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Add Payment Method <ExternalLink className="size-3" />
            </a>
            <Link href="/docs#whatsapp-setup" className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
              Setup guide
            </Link>
          </div>
        </div>

        {/* Step 3: Business Verification */}
        <div className="flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                3. Business Verification
              </span>
              <span
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                  isBusinessVerified
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-border bg-muted text-muted-foreground',
                )}
              >
                {isBusinessVerified ? 'Verified' : 'Optional'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Verify your business with Meta to unlock higher 24-hour messaging limits.
            </p>
            <div className="mt-3 text-xs text-foreground">
              <p className="font-medium text-muted-foreground">Requirements:</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>Business registration documents</li>
                <li>Business website</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <a
              href={overview.business_verification_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Verify Business <ExternalLink className="size-3" />
            </a>
            <Link href="/docs#whatsapp-setup" className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
              Setup guide
            </Link>
          </div>
        </div>
      </div>

      <ConnectWhatsAppModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        onSuccess={() => {
          setConnectOpen(false);
          onRefresh?.();
        }}
      />
    </section>
  );
}
