import type { Metadata } from 'next';
import { ModuleDiscoveryPage } from '@/components/dashboard/module-discovery-page';

export const metadata: Metadata = { title: 'Payments' };

export default function PaymentsPage() {
  return (
    <ModuleDiscoveryPage
      moduleId="payments"
      primaryAction={{ label: 'Open Billing & Stripe Wallet', href: '/settings?tab=billing' }}
      secondaryAction={{ label: 'View Payment Gateways', href: '/marketplace' }}
    />
  );
}
