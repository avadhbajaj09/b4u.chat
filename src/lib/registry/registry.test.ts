import { describe, expect, it } from 'vitest';
import {
  INDUSTRY_SOLUTIONS,
  INTEGRATIONS_REGISTRY,
  MODULE_MAP,
  PRODUCT_FEATURES,
  PRODUCT_MODULES,
} from './index';

describe('B4U Product Registry integrity', () => {
  it('has unique module IDs and slugs', () => {
    const ids = new Set(PRODUCT_MODULES.map((m) => m.id));
    const slugs = new Set(PRODUCT_MODULES.map((m) => m.slug));
    expect(ids.size).toBe(PRODUCT_MODULES.length);
    expect(slugs.size).toBe(PRODUCT_MODULES.length);
  });

  it('links every feature to a valid moduleId', () => {
    const ids = new Set<string>();
    for (const feat of PRODUCT_FEATURES) {
      expect(ids.has(feat.id)).toBe(false);
      ids.add(feat.id);
      expect(MODULE_MAP[feat.moduleId]).toBeDefined();
    }
  });

  it('has unique integration slugs and 18 unique industry solutions', () => {
    const intSlugs = new Set(INTEGRATIONS_REGISTRY.map((i) => i.slug));
    expect(intSlugs.size).toBe(INTEGRATIONS_REGISTRY.length);

    const solSlugs = new Set(INDUSTRY_SOLUTIONS.map((s) => s.slug));
    expect(solSlugs.size).toBe(18);
  });
});
