import type { EyewearDesign, FacialGeometry } from '../types/eyewear';

export interface BackendHealthStatus {
  online: boolean;
  version?: string;
  opencvVersion?: string;
  mediapipeAvailable?: boolean;
  catalogCount?: number;
}

export interface BackendRecommendationResult {
  estimatedShape: string;
  measurements: Record<string, number>;
  topRecommendations: Array<{
    design: EyewearDesign;
    compatibilityScore: number;
    reasons: string[];
  }>;
  alternatives: Array<{
    design: EyewearDesign;
    compatibilityScore: number;
    reasons: string[];
  }>;
  limitations: string[];
}

export async function checkBackendStatus(): Promise<BackendHealthStatus> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const [healthRes, infoRes] = await Promise.all([
      fetch('/api/health', { signal: controller.signal }),
      fetch('/api/v1/system/info', { signal: controller.signal }),
    ]);
    clearTimeout(timer);
    if (!healthRes.ok) return { online: false };
    const health = (await healthRes.json()) as { version?: string };
    const info = infoRes.ok ? ((await infoRes.json()) as Record<string, unknown>) : {};
    return {
      online: true,
      version: health.version,
      opencvVersion: typeof info.opencvVersion === 'string' ? info.opencvVersion : undefined,
      mediapipeAvailable: typeof info.mediapipeAvailable === 'boolean' ? info.mediapipeAvailable : undefined,
      catalogCount: typeof info.catalogCount === 'number' ? info.catalogCount : undefined,
    };
  } catch {
    return { online: false };
  }
}

export async function fetchBackendRecommendations(
  geometry: FacialGeometry,
  preferredCategories: string[],
  preferredMaterials: string[],
): Promise<BackendRecommendationResult | null> {
  try {
    const res = await fetch('/api/v1/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        widthToLengthRatio: geometry.widthToLengthRatio,
        jawToForeheadRatio: geometry.jawToForeheadRatio,
        cheekToJawRatio: geometry.cheekToJawRatio,
        symmetryScore: geometry.symmetryScore,
        preferredCategories,
        preferredMaterials,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendRecommendationResult;
  } catch {
    return null;
  }
}

export async function processImageOnBackend(
  file: File,
  eyewearId: string,
  scale: number,
  lensOpacity: number,
  frameColor: string,
  lensStyle: string,
): Promise<{ imageBase64Png: string; facesDetected: number; detectionEngine: string; processingMs: number } | null> {
  try {
    const form = new FormData();
    form.append('file', file);
    form.append('eyewear_id', eyewearId);
    form.append('scale', String(scale));
    form.append('lens_opacity', String(lensOpacity));
    form.append('frame_color', frameColor);
    form.append('lens_style', lensStyle);
    const res = await fetch('/api/v1/image/process', { method: 'POST', body: form });
    if (!res.ok) return null;
    return (await res.json()) as {
      imageBase64Png: string;
      facesDetected: number;
      detectionEngine: string;
      processingMs: number;
    };
  } catch {
    return null;
  }
}
