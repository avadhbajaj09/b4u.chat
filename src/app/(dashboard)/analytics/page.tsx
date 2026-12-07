import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ModuleDiscoveryPage } from '@/components/dashboard/module-discovery-page';

export const metadata: Metadata = { title: 'Analytics' };

const LIVE_REPORTS = [
  { title: 'Workspace Overview KPIs', desc: 'Conversation volume, active contacts, and message activity.', href: '/dashboard' },
  { title: 'Broadcast Delivery Reports', desc: 'Sent, delivered, read, and failure breakdown per campaign.', href: '/broadcasts' },
  { title: 'AI Token & Cost Usage', desc: 'Monitor workspace AI token consumption and estimated costs.', href: '/agents' },
  { title: 'Messaging Wallet Ledger', desc: 'Track WhatsApp conversation charges and Stripe top-ups.', href: '/settings?tab=billing' },
];

export default function AnalyticsPage() {
  return (
    <ModuleDiscoveryPage
      moduleId="analytics"
      primaryAction={{ label: 'Open Live Dashboard', href: '/dashboard' }}
      secondaryAction={{ label: 'View Broadcast Reports', href: '/broadcasts' }}
    >
      <section aria-labelledby="live-reports" className="space-y-3">
        <h2 id="live-reports" className="text-lg font-semibold text-foreground">
          Live Workspace Reports
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {LIVE_REPORTS.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className="group flex items-start justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
            >
              <div>
                <h3 className="font-semibold text-foreground group-hover:text-primary">{r.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{r.desc}</p>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
            </Link>
          ))}
        </div>
      </section>
    </ModuleDiscoveryPage>
  );
}
