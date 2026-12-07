'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  PlugZap,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { RechargeModal } from '@/components/wallet/recharge-modal';

const META_BILLING_URL = 'https://business.facebook.com/latest/billing_hub/payment_methods/';

export function WhatsAppBilling() {
  const [stripeConfigured, setStripeConfigured] = useState<boolean>(
    Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY),
  );
  const [openStripeModal, setOpenStripeModal] = useState(false);
  const [quickPaying, setQuickPaying] = useState(false);

  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';
  const isTestMode = publishableKey.startsWith('pk_test_');

  useEffect(() => {
    fetch('/api/wallet', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json && typeof json.stripeConfigured === 'boolean') {
          setStripeConfigured(json.stripeConfigured || Boolean(publishableKey));
        }
      })
      .catch(() => {
        // Keep publishable-key fallback state when offline
      });

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get('stripe_session_id');
      const cancelled = params.get('stripe_cancel');

      if (cancelled === 'true') {
        toast.info('Stripe payment was cancelled.');
        params.delete('stripe_cancel');
        const nextUrl = params.toString() ? `${window.location.pathname}?${params.toString()}` : window.location.pathname;
        window.history.replaceState({}, '', nextUrl);
        return;
      }

      if (sessionId) {
        toast.loading('Verifying your Stripe payment...', { id: 'stripe-verify' });
        fetch(`/api/wallet/stripe-verify?session_id=${encodeURIComponent(sessionId)}`)
          .then((res) => res.json())
          .then((result) => {
            if (result.paid) {
              toast.success(
                `Stripe payment verified! ₹${result.amount} credited.`,
                { id: 'stripe-verify' },
              );
            } else {
              toast.error(result.message || 'Payment not yet verified', { id: 'stripe-verify' });
            }
          })
          .catch(() => {
            toast.error('Could not verify Stripe payment', { id: 'stripe-verify' });
          })
          .finally(() => {
            params.delete('stripe_session_id');
            const nextUrl = params.toString() ? `${window.location.pathname}?${params.toString()}` : window.location.pathname;
            window.history.replaceState({}, '', nextUrl);
          });
      }
    }
  }, [publishableKey]);

  async function handlePlanCheckout(amount: number) {
    setQuickPaying(true);
    try {
      const res = await fetch('/api/wallet/stripe-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not start Stripe Checkout');
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('Stripe Checkout URL missing');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Stripe payment failed');
      setQuickPaying(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* ── B4U.chat Plan & Stripe Checkout Card ────────────────────────── */}
      <section aria-labelledby="stripe-billing" className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="bg-gradient-to-r from-[#5E4BF4] to-[#4330D8] px-5 py-6 text-white sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-white/15 text-white">
                <Sparkles aria-hidden="true" className="size-5" />
              </div>
              <div>
                <h2 id="stripe-billing" className="text-xl font-semibold tracking-tight sm:text-2xl">
                  Stripe Billing &amp; Checkout
                </h2>
                <p className="text-xs text-indigo-100 sm:text-sm">
                  Pay for your B4U.chat plan or top up workspace credits globally via card, Apple Pay &amp; Google Pay.
                </p>
              </div>
            </div>
            {stripeConfigured ? (
              <Badge className="border-emerald-300/40 bg-emerald-400/20 text-white">
                <CheckCircle2 className="mr-1 size-3.5" />
                {isTestMode ? 'Stripe Active (Test Mode)' : 'Stripe Active'}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-white/30 text-white/90">
                Stripe Key Missing
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-6">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              All-in-One Growth Plan (₹999/month) &amp; Custom Top-ups
            </p>
            <p className="text-xs text-muted-foreground">
              Instant checkout secured by Stripe. International cards and wallets supported with 0% Meta API markup.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              onClick={() => handlePlanCheckout(999)}
              disabled={quickPaying || !stripeConfigured}
              className="bg-[#5E4BF4] text-white hover:bg-[#4E3CE0]"
            >
              {quickPaying ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Redirecting…
                </>
              ) : (
                'Pay ₹999 with Stripe'
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpenStripeModal(true)}
              disabled={!stripeConfigured}
            >
              Custom Amount
            </Button>
          </div>
        </div>
      </section>

      {/* ── Meta WhatsApp Direct Billing Card ───────────────────────────── */}
      <section aria-labelledby="whatsapp-billing" className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="bg-[#16253b] px-5 py-6 text-white sm:px-7">
          <div className="mb-4 grid size-10 place-items-center rounded-xl bg-teal-300/15 text-teal-200">
            <CreditCard aria-hidden="true" className="size-5" />
          </div>
          <h2 id="whatsapp-billing" className="text-2xl font-semibold tracking-tight">
            WhatsApp billing (Meta Direct)
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-slate-200">
            Add your company credit card to your WhatsApp Business Account in Meta.
            Meta bills messaging usage directly in the currency of that billing account with 0% B4U markup.
          </p>
        </div>

        <div className="divide-y divide-border px-5 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3 py-5">
            <div className="flex items-start gap-3">
              <PlugZap aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="font-medium">Connect your WhatsApp number</h3>
                <p className="mt-1 text-sm text-muted-foreground">Use the WhatsApp Business Account your company owns.</p>
              </div>
            </div>
            <Link href="/settings?tab=whatsapp" className={buttonVariants({ variant: 'outline' })}>
              WhatsApp connection
            </Link>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 py-5">
            <div className="flex items-start gap-3">
              <CreditCard aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="font-medium">Add or verify your card in Meta</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Select the matching WhatsApp Business Account in Meta Billing before running paid automations.
                </p>
              </div>
            </div>
            <a href={META_BILLING_URL} target="_blank" rel="noreferrer" className={buttonVariants()}>
              Open Meta Billing <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <div className="flex items-start gap-3 py-5">
            <FileText aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <h3 className="font-medium">Review usage and invoices</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Meta Billing shows your payment method, billing currency, and invoices.
              </p>
            </div>
          </div>
        </div>
      </section>

      <RechargeModal open={openStripeModal} onOpenChange={setOpenStripeModal} />
    </div>
  );
}
