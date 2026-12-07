import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public/public-shell';
import { AccordionItem, FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Help Center',
  description: 'Onboarding guides, troubleshooting steps, and FAQs for B4U.chat.',
  alternates: { canonical: '/help' },
};

const FAQS = [
  {
    q: 'How do I connect my WhatsApp Business number?',
    a: 'Open Settings → WhatsApp in your dashboard and click Continue with Facebook (Embedded Signup) or switch to Direct API Credentials to enter your Phone Number ID, WABA ID, and permanent token.',
  },
  {
    q: 'Why can’t I send a free-form message to an older contact?',
    a: 'WhatsApp Cloud API enforces a 24-hour customer service window after a customer’s last inbound message. Outside that window, send an approved Meta template message.',
  },
  {
    q: 'How do I connect Codex, Claude, or Cursor to B4U?',
    a: 'Create a scoped API key in Settings → API Keys and configure the MCP server in mcp-server/ using our Developers guide.',
  },
];

export default function HelpPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Help Center
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Quick answers for onboarding, WhatsApp Cloud API rules, and developer setup.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[960px] space-y-4 px-4 sm:px-6 lg:px-8">
          {FAQS.map((item, idx) => (
            <AccordionItem key={item.q} question={item.q} answer={item.a} defaultOpen={idx === 0} />
          ))}
          <div className="pt-4 text-sm text-slate-600">
            Need more detail? Check <Link href="/docs" className="font-semibold text-[#5E4BF4] underline">Documentation</Link> or{' '}
            <Link href="/contact" className="font-semibold text-[#5E4BF4] underline">Contact support</Link>.
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
