import type { Metadata } from 'next';
import { ModuleDiscoveryPage } from '@/components/dashboard/module-discovery-page';

export const metadata: Metadata = { title: 'Commerce' };

export default function CommercePage() {
  return (
    <ModuleDiscoveryPage
      moduleId="commerce"
      primaryAction={{ label: 'View Commerce Integrations', href: '/marketplace' }}
      secondaryAction={{ label: 'Build Order Flows', href: '/flows' }}
    />
  );
}
