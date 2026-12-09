import type { FacialGeometry, HeadPose } from '../types/eyewear';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function decomposeTransformationMatrix(
  matrix16: readonly number[],
  mirrored = false,
): HeadPose {
  if (matrix16.length !== 16) {
    throw new Error(`Expected 16 floats for 4x4 matrix, received ${matrix16.length}`);
  }
  // MediaPipe column-major 4x4 matrix.
  const c0x = matrix16[0];
  const c0y = matrix16[1];
  const c0z = matrix16[2];
  const scale = Math.max(1e-6, Math.hypot(c0x, c0y, c0z));

  const r00 = c0x / scale;
  const r10 = c0y / scale;
  const r20 = c0z / scale;
  const r11 = matrix16[5] / scale;
  const r12 = matrix16[9] / scale;
  const r21 = matrix16[6] / scale;
  const r22 = matrix16[10] / scale;

  const sy = Math.hypot(r00, r10);
  let pitchRad: number;
  let yawRad: number;
  let rollRad: number;

  if (sy > 1e-6) {
    pitchRad = Math.atan2(r21, r22);
    yawRad = Math.atan2(-r20, sy);
    rollRad = Math.atan2(r10, r00);
  } else {
    pitchRad = Math.atan2(-r12, r11);
    yawRad = Math.atan2(-r20, sy);
    rollRad = 0;
  }

  const radToDeg = 180 / Math.PI;
  const pitchDeg = clamp(pitchRad * radToDeg, -60, 60);
  const rawYaw = clamp(yawRad * radToDeg, -70, 70);
  const rawRoll = clamp(rollRad * radToDeg, -60, 60);

  const tx = (mirrored ? -1 : 1) * matrix16[12];
  const ty = matrix16[13];
  const tz = matrix16[14];

  return {
    pitchDeg,
    yawDeg: mirrored ? -rawYaw : rawYaw,
    rollDeg: mirrored ? -rawRoll : rawRoll,
    translation: [tx, ty, tz],
    relativeDistance: tz !== 0 ? clamp(Math.abs(tz) / 55, 0.25, 3.0) : 1.0,
    matrix16: Array.from(matrix16),
    method: 'mediapipe_matrix',
  };
}

export function estimateHeadPoseFromGeometry(
  geometry: FacialGeometry,
  viewportWidth: number,
): HeadPose {
  const leftDist = Math.abs(geometry.noseTip[0] - geometry.leftTemple[0]);
  const rightDist = Math.abs(geometry.rightTemple[0] - geometry.noseTip[0]);
  const asym = (rightDist - leftDist) / Math.max(1, leftDist + rightDist);
  const yawDeg = clamp(asym * 65, -60, 60);

  const noseToEye = geometry.noseTip[1] - geometry.eyeCenter[1];
  const expectedNoseSpan = geometry.faceHeightPx * 0.24;
  const pitchDeg = clamp(((noseToEye - expectedNoseSpan) / Math.max(1, geometry.faceHeightPx)) * 90, -45, 45);

  const relDist = clamp((viewportWidth * 0.24) / Math.max(1, geometry.faceWidthPx), 0.35, 2.5);

  return {
    pitchDeg,
    yawDeg,
    rollDeg: geometry.eyeRollDeg,
    translation: [geometry.eyeCenter[0], geometry.eyeCenter[1], -relDist * 55],
    relativeDistance: relDist,
    matrix16: null,
    method: 'landmark_fallback',
  };
}
