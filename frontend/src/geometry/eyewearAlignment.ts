import type { CustomizationState, EyewearDesign, FacialGeometry, HeadPose } from '../types/eyewear';
import type { StabilizedPoseSample } from '../tracking/oneEuroFilter';

export interface EyewearPlacement {
  centerX: number;
  centerY: number;
  widthPx: number;
  heightPx: number;
  scale: number;
  rollDeg: number;
  yawDeg: number;
  pitchDeg: number;
  yawScaleX: number;
  pitchScaleY: number;
  skewY: number;
  visibilityAlpha: number;
}

export function computeEyewearPlacement(
  design: EyewearDesign,
  geometry: FacialGeometry,
  pose: HeadPose,
  custom: Pick<CustomizationState, 'frameScale' | 'offsetX' | 'offsetY' | 'rotationDeg'>,
  stabilized?: StabilizedPoseSample,
): EyewearPlacement {
  const eyeCenterX = stabilized ? stabilized.centerX : geometry.eyeCenter[0] * 0.72 + geometry.noseBridge[0] * 0.28;
  const eyeCenterY = stabilized ? stabilized.centerY : geometry.eyeCenter[1] * 0.76 + geometry.noseBridge[1] * 0.24;
  const interocularPx = stabilized ? stabilized.interocularPx : geometry.interocularPx;
  const templeDistPx = stabilized ? stabilized.templeDistPx : geometry.templeDistancePx;
  const rollDeg = (stabilized ? stabilized.rollDeg : geometry.eyeRollDeg) + custom.rotationDeg;
  const yawDeg = stabilized ? stabilized.yawDeg : pose.yawDeg;
  const pitchDeg = stabilized ? stabilized.pitchDeg : pose.pitchDeg;

  const assetEyeSpan = Math.max(
    1,
    Math.hypot(
      design.rightLensCenter[0] - design.leftLensCenter[0],
      design.rightLensCenter[1] - design.leftLensCenter[1],
    ),
  );

  const clampedYaw = Math.max(-55, Math.min(55, yawDeg));
  const clampedPitch = Math.max(-40, Math.min(40, pitchDeg));
  const yawRad = (clampedYaw * Math.PI) / 180;
  const pitchRad = (clampedPitch * Math.PI) / 180;
  const yawCos = Math.max(0.45, Math.cos(yawRad));

  const effectiveEyeSpan = Math.max(interocularPx / yawCos, templeDistPx * 0.44);
  const scale = (effectiveEyeSpan / assetEyeSpan) * design.recommendedScale * custom.frameScale;
  const widthPx = design.frameWidth * scale;
  const heightPx = design.frameHeight * scale;

  const pitchShiftY = Math.sin(pitchRad) * heightPx * 0.14;
  const centerX = eyeCenterX + custom.offsetX * geometry.faceWidthPx * 0.14;
  const centerY =
    eyeCenterY +
    design.verticalOffsetRatio * heightPx +
    pitchShiftY +
    custom.offsetY * geometry.faceHeightPx * 0.14;

  // Graceful fade when head rotation exceeds reliable 2D rendering limits.
  const yawExcess = Math.max(0, Math.abs(yawDeg) - design.maxSafeYawDeg);
  const pitchExcess = Math.max(0, Math.abs(pitchDeg) - design.maxSafePitchDeg);
  const visYaw = Math.max(0, 1 - yawExcess / 15);
  const visPitch = Math.max(0, 1 - pitchExcess / 12);

  return {
    centerX,
    centerY,
    widthPx,
    heightPx,
    scale,
    rollDeg,
    yawDeg,
    pitchDeg,
    yawScaleX: yawCos,
    pitchScaleY: Math.max(0.68, Math.cos(pitchRad)),
    skewY: Math.sin(yawRad) * 0.12,
    visibilityAlpha: Math.min(visYaw, visPitch),
  };
}
