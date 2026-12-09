import type { FrameColorId, FrameMaterialId, LensStyleId } from '../types/eyewear';

export interface MaterialSpec {
  id: FrameMaterialId;
  label: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  frameAlpha: number;
  pattern?: 'tortoiseshell' | 'carbon';
}

export const FRAME_MATERIALS: MaterialSpec[] = [
  { id: 'matte-plastic', label: 'Matte Plastic', roughness: 0.78, metalness: 0.05, clearcoat: 0.05, frameAlpha: 1.0 },
  { id: 'glossy-acetate', label: 'Glossy Acetate', roughness: 0.22, metalness: 0.08, clearcoat: 0.92, frameAlpha: 1.0 },
  { id: 'gold-metal', label: 'Gold Metal', roughness: 0.24, metalness: 0.92, clearcoat: 0.65, frameAlpha: 1.0 },
  { id: 'silver-metal', label: 'Silver Metal', roughness: 0.2, metalness: 0.95, clearcoat: 0.7, frameAlpha: 1.0 },
  { id: 'titanium', label: 'Brushed Titanium', roughness: 0.36, metalness: 0.85, clearcoat: 0.4, frameAlpha: 1.0 },
  { id: 'transparent-plastic', label: 'Transparent Acetate', roughness: 0.14, metalness: 0.02, clearcoat: 0.95, frameAlpha: 0.52 },
  { id: 'tortoiseshell', label: 'Tortoiseshell', roughness: 0.24, metalness: 0.06, clearcoat: 0.9, frameAlpha: 0.94, pattern: 'tortoiseshell' },
  { id: 'carbon-fiber', label: 'Carbon Fiber', roughness: 0.48, metalness: 0.35, clearcoat: 0.55, frameAlpha: 1.0, pattern: 'carbon' },
];

export interface FrameColorSpec {
  id: FrameColorId;
  label: string;
  hex: string;
  highlightHex: string;
  shadowHex: string;
}

export const FRAME_COLORS: FrameColorSpec[] = [
  { id: 'black', label: 'Obsidian Black', hex: '#181C26', highlightHex: '#64748B', shadowHex: '#07090F' },
  { id: 'gold', label: 'Champagne Gold', hex: '#D4A017', highlightHex: '#FEF08A', shadowHex: '#78550A' },
  { id: 'silver', label: 'Brushed Silver', hex: '#CBD5E1', highlightHex: '#FFFFFF', shadowHex: '#64748B' },
  { id: 'brown', label: 'Havana Brown', hex: '#6B3E26', highlightHex: '#C28A5B', shadowHex: '#331A0E' },
  { id: 'white', label: 'Ivory White', hex: '#E2E8F0', highlightHex: '#FFFFFF', shadowHex: '#94A3B8' },
  { id: 'blue', label: 'Cobalt Blue', hex: '#2563EB', highlightHex: '#93C5FD', shadowHex: '#1E3A8A' },
  { id: 'green', label: 'Forest Green', hex: '#15803D', highlightHex: '#86EFAC', shadowHex: '#052E16' },
  { id: 'burgundy', label: 'Deep Burgundy', hex: '#881337', highlightHex: '#FDA4AF', shadowHex: '#4C0519' },
  { id: 'rose-gold', label: 'Rose Gold', hex: '#E08E79', highlightHex: '#FDE2D8', shadowHex: '#9A5445' },
  { id: 'transparent', label: 'Crystal Clear', hex: '#E2E8F0', highlightHex: '#FFFFFF', shadowHex: '#94A3B8' },
];

export interface LensStyleSpec {
  id: LensStyleId;
  label: string;
  topHex: string;
  bottomHex: string;
  defaultAlpha: number;
  mirrored?: boolean;
  swatchHex: string;
}

export const LENS_STYLES: LensStyleSpec[] = [
  { id: 'classic-black', label: 'Classic Black', topHex: '#090D16', bottomHex: '#1E293B', defaultAlpha: 0.88, swatchHex: '#111827' },
  { id: 'smoke-gray', label: 'Smoke Gray', topHex: '#334155', bottomHex: '#64748B', defaultAlpha: 0.78, swatchHex: '#475569' },
  { id: 'brown', label: 'Warm Brown', topHex: '#451A03', bottomHex: '#92400E', defaultAlpha: 0.8, swatchHex: '#78350F' },
  { id: 'green', label: 'G-15 Green', topHex: '#064E3B', bottomHex: '#15803D', defaultAlpha: 0.8, swatchHex: '#166534' },
  { id: 'blue', label: 'Ocean Blue', topHex: '#1E3A8A', bottomHex: '#0284C7', defaultAlpha: 0.82, swatchHex: '#0369A1' },
  { id: 'yellow', label: 'Night Yellow', topHex: '#B45309', bottomHex: '#FACC15', defaultAlpha: 0.68, swatchHex: '#EAB308' },
  { id: 'amber', label: 'Sunset Amber', topHex: '#7C2D12', bottomHex: '#F59E0B', defaultAlpha: 0.74, swatchHex: '#D97706' },
  { id: 'purple', label: 'Violet Dusk', topHex: '#581C87', bottomHex: '#A855F7', defaultAlpha: 0.76, swatchHex: '#9333EA' },
  { id: 'gradient', label: 'Runway Gradient', topHex: '#312E81', bottomHex: '#EC4899', defaultAlpha: 0.78, swatchHex: '#7C3AED' },
  { id: 'mirrored', label: 'Iridium Mirror (Sim)', topHex: '#0891B2', bottomHex: '#67E8F9', defaultAlpha: 0.9, mirrored: true, swatchHex: '#06B6D4' },
  { id: 'clear-fashion', label: 'Clear Blue-Filter', topHex: '#CBD5E1', bottomHex: '#F8FAFC', defaultAlpha: 0.28, swatchHex: '#E2E8F0' },
];

export function getMaterialSpec(id: FrameMaterialId): MaterialSpec {
  return FRAME_MATERIALS.find((m) => m.id === id) ?? FRAME_MATERIALS[0];
}

export function getFrameColorSpec(id: FrameColorId): FrameColorSpec {
  return FRAME_COLORS.find((c) => c.id === id) ?? FRAME_COLORS[0];
}

export function getLensStyleSpec(id: LensStyleId): LensStyleSpec {
  return LENS_STYLES.find((l) => l.id === id) ?? LENS_STYLES[0];
}
