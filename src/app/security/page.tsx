import type { Metadata } from 'next';
import { ShieldCheck, Lock, Key, Server } from 'lucide-react';
import { PublicShell } from '@/components/public/public-shell';
import { FadeUp } from '@/components/motion/primitives';

export const metadata: Metadata = {
  title: 'Security & Compliance',
  description:
    'Learn how B4U.chat protects customer data with multi-tenant RLS isolation, encrypted credentials, HMAC webhook verification, and Meta compliance controls.',
  alternates: { canonical: '/security' },
};

const SAFEGUARDS = [
  {
    icon: Lock,
    title: 'Multi-Tenant Workspace Isolation',
    desc: 'Supabase Row-Level Security (RLS) policies isolate contacts, conversations, messages, templates, and credentials per workspace.',
  },
  {
    icon: Key,
    title: 'Encrypted Integration Credentials',
    desc: 'WhatsApp and integration tokens are encrypted at rest on the server using ENCRYPTION_KEY and never exposed to client browsers.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Webhooks & SSRF Protection',
    desc: 'Inbound Meta webhooks verify X-Hub-Signature-256 HMAC signatures; outbound webhooks validate target URLs against SSRF and sign payloads.',
  },
  {
    icon: Server,
    title: 'RBAC & WhatsApp Compliance',
    desc: 'Role-based permissions (Owner, Admin, Agent, Viewer), broadcast opt-out exclusions, and 24-hour WhatsApp customer service window enforcement.',
  },
];

export default function SecurityPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-slate-900"
              style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4rem)', lineHeight: 1.06 }}
            >
              Security, Privacy &amp; Compliance
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
              Built with workspace isolation, encrypted secrets, role-based access control, and WhatsApp messaging compliance from the ground up.
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="mx-auto grid max-w-[1040px] gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
          {SAFEGUARDS.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-[24px] border border-slate-200 bg-white p-6">
              <Icon className="h-6 w-6 text-[#5E4BF4]" />
              <h2 className="mt-4 font-display text-lg font-bold text-slate-900">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
