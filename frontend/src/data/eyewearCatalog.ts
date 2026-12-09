import catalogData from './eyewear_catalog.json';
import type { EyewearDesign } from '../types/eyewear';

export const EYEWEAR_CATALOG: EyewearDesign[] = catalogData as EyewearDesign[];

export const EYEWEAR_CATEGORIES = Array.from(new Set(EYEWEAR_CATALOG.map((item) => item.category)));

export function findEyewearById(idOrSlug: string): EyewearDesign {
  return (
    EYEWEAR_CATALOG.find((item) => item.id === idOrSlug || item.slug === idOrSlug) ??
    EYEWEAR_CATALOG[0]
  );
}
