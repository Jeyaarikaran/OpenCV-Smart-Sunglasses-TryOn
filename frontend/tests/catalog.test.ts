import { describe, expect, it } from 'vitest';
import { EYEWEAR_CATALOG } from '../src/data/eyewearCatalog';

describe('Eyewear catalog integrity', () => {
  it('contains at least 20 distinct eyewear designs with valid anchors and paths', () => {
    expect(EYEWEAR_CATALOG.length).toBeGreaterThanOrEqual(20);
    const ids = new Set<string>();
    const slugs = new Set<string>();
    const paths = new Set<string>();

    for (const item of EYEWEAR_CATALOG) {
      expect(ids.has(item.id)).toBe(false);
      expect(slugs.has(item.slug)).toBe(false);
      ids.add(item.id);
      slugs.add(item.slug);
      paths.add(item.leftLensPath);

      expect(item.leftLensCenter[0]).toBeLessThan(item.rightLensCenter[0]);
      expect(item.noseBridgeAnchor[0]).toBeGreaterThan(item.leftLensCenter[0]);
      expect(item.noseBridgeAnchor[0]).toBeLessThan(item.rightLensCenter[0]);
      expect(item.thumbnailPath.startsWith('/assets/thumbnails/')).toBe(true);
      expect(item.frontAssetPath.startsWith('/assets/eyewear/')).toBe(true);
      expect(item.leftLensPath.startsWith('M ')).toBe(true);
    }

    expect(paths.size).toBe(EYEWEAR_CATALOG.length);
  });
});
