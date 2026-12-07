import type { Metadata } from 'next';
import { ModuleDiscoveryPage } from '@/components/dashboard/module-discovery-page';

export const metadata: Metadata = { title: 'Developer Console' };

export default function DeveloperConsolePage() {
  return (
    <ModuleDiscoveryPage
      moduleId="developers"
      primaryAction={{ label: 'Manage API Keys', href: '/settings?tab=api' }}
      secondaryAction={{ label: 'Open Public API & MCP Docs', href: '/developers' }}
    />
  );
}
