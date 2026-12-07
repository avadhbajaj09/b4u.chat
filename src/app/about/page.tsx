import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp, RolloverButton } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'About',
  description: 'About B4U.chat: Your Entire Business. Connected. Communicate, automate, sell, get paid, and grow.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              B4U — Your Entire Business. Connected.
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              B4U.chat is built on Next.js, Supabase, and the official Meta WhatsApp Business Cloud API so modern businesses can communicate, automate, and scale without BSP message markups.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto max-w-[960px] space-y-6 px-4 text-base leading-relaxed text-slate-600 sm:px-6 lg:px-8">
          <div className="rounded-[24px] border border-slate-200 bg-white p-8">
            <p>
              Traditional WhatsApp tools charge 20%–50% markups on Meta conversation fees and trap customer data in isolated silos. B4U combines a multi-agent inbox, knowledge-grounded AI agents, visual workflow automation, Kanban CRM, campaigns, and an open REST/MCP developer layer in one unified platform.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <RolloverButton href="/features" variant="primary">
                Explore Features
              </RolloverButton>
              <Link
                href="/contact"
                className="inline-flex h-12 items-center rounded-full border border-slate-200 px-6 text-sm font-semibold text-slate-900 hover:border-[#5E4BF4]"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
