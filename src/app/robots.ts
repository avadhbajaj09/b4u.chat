import type { MetadataRoute } from 'next';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getCanonicalProductionOrigin();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/auth/',
          '/connect/',
          '/dashboard',
          '/inbox',
          '/contacts',
          '/leads',
          '/pipelines',
          '/broadcasts',
          '/templates',
          '/flows',
          '/automations',
          '/agents',
          '/integrations',
          '/commerce',
          '/payments',
          '/bookings',
          '/growth-tools',
          '/analytics',
          '/developer-console',
          '/notifications',
          '/onboarding',
          '/settings',
          '/login',
          '/signup',
          '/forgot-password',
          '/join/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
