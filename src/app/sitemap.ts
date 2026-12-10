import type { MetadataRoute } from 'next';
import { getCanonicalProductionOrigin } from '@/lib/whatsapp/canonical-domain';
import {
  INDUSTRY_SOLUTIONS,
  INTEGRATIONS_REGISTRY,
  PRODUCT_MODULES,
} from '@/lib/registry';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getCanonicalProductionOrigin();
  const now = new Date();

  const staticRoutes = [
    '',
    '/features',
    '/marketplace',
    '/solutions',
    '/developers',
    '/docs',
    '/pricing',
    '/roadmap',
    '/changelog',
    '/security',
    '/blog',
    '/about',
    '/contact',
    '/help',
    '/codex',
    '/support',
    '/privacy',
    '/terms',
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  for (const mod of PRODUCT_MODULES) {
    entries.push({
      url: `${baseUrl}${mod.publicHref}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.75,
    });
  }

  for (const int of INTEGRATIONS_REGISTRY) {
    entries.push({
      url: `${baseUrl}/marketplace/${int.slug}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  for (const sol of INDUSTRY_SOLUTIONS) {
    entries.push({
      url: `${baseUrl}/solutions/${sol.slug}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.75,
    });
  }

  return entries;
}
