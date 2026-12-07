import type { Metadata } from 'next';
import { ModuleDiscoveryPage } from '@/components/dashboard/module-discovery-page';
import { WhatsAppShareTools } from '@/components/integrations/whatsapp-share-tools';

export const metadata: Metadata = { title: 'Growth Tools' };

export default function GrowthToolsPage() {
  return (
    <ModuleDiscoveryPage
      moduleId="growth-tools"
      primaryAction={{ label: 'View Campaigns', href: '/broadcasts' }}
      secondaryAction={{ label: 'Explore Roadmap', href: '/roadmap' }}
    >
      <WhatsAppShareTools />
    </ModuleDiscoveryPage>
  );
}
