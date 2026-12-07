import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://b4u.chat').replace(/\/$/, '');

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
