import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, MessageSquare, HelpCircle } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with B4U.chat for sales, agency partnerships, enterprise onboarding, or support.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Contact B4U.chat
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Questions about WhatsApp Cloud API onboarding, enterprise workspaces, or custom integrations? Reach out anytime.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto grid max-w-[960px] gap-6 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="rounded-[24px] border border-slate-200 bg-white p-6">
            <Mail className="h-5 w-5 text-[#5E4BF4]" />
            <h2 className="mt-3 font-display font-bold text-slate-900">Email</h2>
            <p className="mt-1 text-sm text-slate-600">hello@b4u.chat</p>
          </div>
          <div className="rounded-[24px] border border-slate-200 bg-white p-6">
            <HelpCircle className="h-5 w-5 text-[#5E4BF4]" />
            <h2 className="mt-3 font-display font-bold text-slate-900">Help Center</h2>
            <p className="mt-1 text-sm">
              <Link href="/help" className="font-semibold text-[#5E4BF4] hover:underline">Browse FAQs &amp; guides</Link>
            </p>
          </div>
          <div className="rounded-[24px] border border-slate-200 bg-white p-6">
            <MessageSquare className="h-5 w-5 text-[#5E4BF4]" />
            <h2 className="mt-3 font-display font-bold text-slate-900">Start Free Trial</h2>
            <p className="mt-1 text-sm">
              <Link href="/signup" className="font-semibold text-[#5E4BF4] hover:underline">Create your workspace</Link>
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
