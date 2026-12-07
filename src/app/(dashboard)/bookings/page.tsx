import type { Metadata } from 'next';
import { ModuleDiscoveryPage } from '@/components/dashboard/module-discovery-page';

export const metadata: Metadata = { title: 'Bookings' };

export default function BookingsPage() {
  return (
    <ModuleDiscoveryPage
      moduleId="booking"
      primaryAction={{ label: 'Automate Appointment Replies', href: '/flows' }}
      secondaryAction={{ label: 'View Product Roadmap', href: '/roadmap' }}
    />
  );
}
