import { EYEWEAR_CATALOG } from '../data/eyewearCatalog';
import type {
  EyewearDesign,
  FaceShapeCategory,
  FacialGeometry,
  NormalizedLandmark,
} from '../types/eyewear';

export const LANDMARK_INDICES = {
  forehead: 10,
  chin: 152,
  noseBridge: 168,
  noseMid: 6,
  noseTip: 1,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  rightEyeInner: 362,
  rightEyeOuter: 263,
  leftIris: 468,
  rightIris: 473,
  leftTemple: 127,
  rightTemple: 356,
  leftCheek: 234,
  rightCheek: 454,
  leftJaw: 172,
  rightJaw: 397,
  leftForehead: 54,
  rightForehead: 284,
  leftMouth: 61,
  rightMouth: 291,
} as const;

export interface PixelPoint {
  x: number;
  y: number;
  z: number;
}

export interface ViewportRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computeContainRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): ViewportRect {
  if (sourceWidth <= 0 || sourceHeight <= 0 || targetWidth <= 0 || targetHeight <= 0) {
    return { x: 0, y: 0, width: targetWidth, height: targetHeight };
  }
  const srcAspect = sourceWidth / sourceHeight;
  const dstAspect = targetWidth / targetHeight;
  if (srcAspect > dstAspect) {
    const drawH = targetWidth / srcAspect;
    return { x: 0, y: (targetHeight - drawH) * 0.5, width: targetWidth, height: drawH };
  }
  const drawW = targetHeight * srcAspect;
  return { x: (targetWidth - drawW) * 0.5, y: 0, width: drawW, height: targetHeight };
}

export function normalizedToPixelLandmarks(
  landmarks: readonly NormalizedLandmark[],
  rect: ViewportRect,
  mirrored = false,
): PixelPoint[] {
  if (landmarks.length < 468) {
    throw new Error(`Expected at least 468 facial landmarks, received ${landmarks.length}`);
  }
  return landmarks.map((lm) => {
    const nx = mirrored ? 1 - lm.x : lm.x;
    return {
      x: rect.x + nx * rect.width,
      y: rect.y + lm.y * rect.height,
      z: (lm.z ?? 0) * rect.width,
    };
  });
}

function dist2D(a: [number, number], b: [number, number]): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function mid2D(a: [number, number], b: [number, number]): [number, number] {
  return [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
}

export function classifyFaceShape(
  widthToLengthRatio: number,
  jawToForeheadRatio: number,
  cheekToJawRatio: number,
): FaceShapeCategory {
  if (widthToLengthRatio < 0.72) return 'Oblong';
  if (widthToLengthRatio >= 0.9) {
    return cheekToJawRatio < 1.14 && jawToForeheadRatio >= 0.88 ? 'Square' : 'Round';
  }
  if (jawToForeheadRatio <= 0.78) return 'Heart';
  if (cheekToJawRatio >= 1.24 && jawToForeheadRatio <= 0.94) return 'Diamond';
  if (cheekToJawRatio < 1.12 && jawToForeheadRatio >= 0.92) return 'Square';
  return 'Oval';
}

export function computeFacialGeometry(pixelLandmarks: readonly PixelPoint[]): FacialGeometry {
  if (pixelLandmarks.length < 468) {
    throw new Error('Expected at least 468 pixel landmarks');
  }
  const pt = (idx: number): [number, number] => [pixelLandmarks[idx].x, pixelLandmarks[idx].y];

  const hasIris = pixelLandmarks.length >= 478;
  let leftEye = hasIris
    ? pt(LANDMARK_INDICES.leftIris)
    : mid2D(pt(LANDMARK_INDICES.leftEyeOuter), pt(LANDMARK_INDICES.leftEyeInner));
  let rightEye = hasIris
    ? pt(LANDMARK_INDICES.rightIris)
    : mid2D(pt(LANDMARK_INDICES.rightEyeInner), pt(LANDMARK_INDICES.rightEyeOuter));

  if (leftEye[0] > rightEye[0]) {
    [leftEye, rightEye] = [rightEye, leftEye];
  }

  const eyeCenter = mid2D(leftEye, rightEye);
  const interocularPx = Math.max(1, dist2D(leftEye, rightEye));
  const eyeRollDeg = (Math.atan2(rightEye[1] - leftEye[1], rightEye[0] - leftEye[0]) * 180) / Math.PI;

  const forehead = pt(LANDMARK_INDICES.forehead);
  const chin = pt(LANDMARK_INDICES.chin);
  const noseBridge = pt(LANDMARK_INDICES.noseBridge);
  const noseTip = pt(LANDMARK_INDICES.noseTip);
  let leftTemple = pt(LANDMARK_INDICES.leftTemple);
  let rightTemple = pt(LANDMARK_INDICES.rightTemple);
  if (leftTemple[0] > rightTemple[0]) {
    [leftTemple, rightTemple] = [rightTemple, leftTemple];
  }

  const cheekboneWidthPx = Math.max(1, dist2D(pt(LANDMARK_INDICES.leftCheek), pt(LANDMARK_INDICES.rightCheek)));
  const templeDistancePx = Math.max(1, dist2D(leftTemple, rightTemple));
  const foreheadWidthPx = Math.max(1, dist2D(pt(LANDMARK_INDICES.leftForehead), pt(LANDMARK_INDICES.rightForehead)));
  const jawWidthPx = Math.max(1, dist2D(pt(LANDMARK_INDICES.leftJaw), pt(LANDMARK_INDICES.rightJaw)));
  const faceHeightPx = Math.max(1, dist2D(forehead, chin));
  const faceWidthPx = Math.max(cheekboneWidthPx, templeDistancePx);

  const leftHalf = dist2D(noseBridge, pt(LANDMARK_INDICES.leftCheek));
  const rightHalf = dist2D(noseBridge, pt(LANDMARK_INDICES.rightCheek));
  const symmetryScore = Math.max(
    0,
    Math.min(1, 1 - Math.abs(leftHalf - rightHalf) / Math.max(1, leftHalf + rightHalf)),
  );

  const widthToLengthRatio = faceWidthPx / faceHeightPx;
  const jawToForeheadRatio = jawWidthPx / foreheadWidthPx;
  const cheekToJawRatio = cheekboneWidthPx / jawWidthPx;

  return {
    interocularPx,
    faceWidthPx,
    faceHeightPx,
    foreheadWidthPx,
    jawWidthPx,
    cheekboneWidthPx,
    templeDistancePx,
    leftEyeCenter: leftEye,
    rightEyeCenter: rightEye,
    eyeCenter,
    eyeRollDeg,
    noseBridge,
    noseTip,
    leftTemple,
    rightTemple,
    symmetryScore,
    widthToLengthRatio,
    jawToForeheadRatio,
    cheekToJawRatio,
    faceShape: classifyFaceShape(widthToLengthRatio, jawToForeheadRatio, cheekToJawRatio),
  };
}

export interface LocalRecommendationResult {
  estimatedShape: FaceShapeCategory;
  shapeSummary: string;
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

const SHAPE_SUMMARIES: Record<FaceShapeCategory, string> = {
  Round: 'Width and length measurements are relatively balanced with softer jawline angles; angular frames introduce geometric contrast.',
  Square: 'Forehead and jaw widths align closely; rounded, aviator, and butterfly curves balance angular contours.',
  Oval: 'Vertical proportion slightly exceeds cheekbone width with tapered jawlines, matching a wide range of frame geometries.',
  Heart: 'Upper facial width exceeds lower jaw width; lighter lower rims, aviators, and rimless frames maintain visual equilibrium.',
  Diamond: 'Cheekbones are the widest horizontal axis; browline, cat-eye, and oval frames emphasize upper balance.',
  Oblong: 'Vertical facial span is significantly taller than facial width; oversized, square, and shield frames add horizontal structure.',
};

export function recommendEyewearLocal(
  geometry: FacialGeometry,
  preferredCategories: readonly string[] = [],
  preferredMaterials: readonly string[] = [],
): LocalRecommendationResult {
  const prefCats = new Set(preferredCategories.map((c) => c.toLowerCase()));
  const prefMats = new Set(preferredMaterials.map((m) => m.toLowerCase()));

  const scored = EYEWEAR_CATALOG.map((design) => {
    let score = 55;
    const reasons: string[] = [];

    const idx = design.faceProportions.indexOf(geometry.faceShape);
    if (idx !== -1) {
      score += 24 + Math.max(0, 4 - idx) * 4.5;
      reasons.push(`${design.category} geometry contrasts cleanly with ${geometry.faceShape.toLowerCase()} proportions.`);
    } else {
      reasons.push(`Alternative stylistic contrast option for ${geometry.faceShape.toLowerCase()} proportions.`);
    }

    if (prefCats.has(design.category.toLowerCase())) {
      score += 12;
      reasons.push(`Matches preferred ${design.category} category.`);
    }
    if (prefMats.has(design.materialType.toLowerCase())) {
      score += 8;
      reasons.push(`Features preferred ${design.materialType.replace('-', ' ')} finish.`);
    }
    if (design.hasNosePads && geometry.symmetryScore < 0.94) {
      score += 3;
      reasons.push('Adjustable nose pads assist bridge leveling.');
    }

    return {
      design,
      compatibilityScore: Math.round(Math.min(99, score) * 10) / 10,
      reasons,
    };
  }).sort((a, b) => b.compatibilityScore - a.compatibilityScore);

  return {
    estimatedShape: geometry.faceShape,
    shapeSummary: SHAPE_SUMMARIES[geometry.faceShape],
    topRecommendations: scored.slice(0, 4),
    alternatives: scored.slice(4, 8),
    limitations: [
      'Geometric ratios vary with camera focal length, perspective distance, head pitch/yaw, and facial expression.',
      'Suggestions use rule-based frame-to-landmark contrast heuristics rather than clinical optometry or subjective beauty metrics.',
    ],
  };
}
