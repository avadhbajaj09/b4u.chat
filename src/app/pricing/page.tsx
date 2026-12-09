import type { Metadata } from 'next';
import { PublicShell } from '@/components/public/public-shell';
import { PricingPlansSection } from '@/components/public/pricing-plans';
import { FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Pricing — 14 Days Free, Then 6 Months or 1 Year',
  description:
    'Start with a 14-day free trial on B4U.chat. After that, choose $80 USD for 6 months or $120 USD for 1 year with 0% Meta API markup. Pay via Bank Transfer or UPI.',
  alternates: { canonical: '/pricing' },
};

const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Does B4U.chat add any markup on Meta WhatsApp API fees?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. B4U.chat charges 0% markup on Meta WhatsApp Cloud API conversation rates.',
      },
    },
    {
      '@type': 'Question',
      name: 'How long is the free trial and what are the plans?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'You get 14 days free to start. After the trial, only two plans are offered: $80 USD for 6 months or $120 USD for 1 year, payable via Bank Transfer or UPI.',
      },
    },
  ],
};

export default function PricingPage() {
  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />
      <section className="border-b border-slate-200 bg-white py-16 text-center sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
              14 Days Free Trial &bull; 0% Meta WhatsApp API Markup
            </span>
            <h1
              className="mt-4 font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Simple 6-month and 1-year plans
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Try everything free for 14 days. After that, continue for $80 USD (6 months) or $120 USD (1 year) via Bank Transfer or UPI.
            </p>
          </FadeUp>
        </div>
      </section>

      <PricingPlansSection showHeader={false} id="plans" />
    </PublicShell>
  );
}
