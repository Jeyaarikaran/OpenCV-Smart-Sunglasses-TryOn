import { describe, expect, it } from 'vitest';
import { computeEyewearPlacement } from '../src/geometry/eyewearAlignment';
import {
  classifyFaceShape,
  computeContainRect,
  computeFacialGeometry,
  LANDMARK_INDICES,
  normalizedToPixelLandmarks,
  recommendEyewearLocal,
} from '../src/geometry/facialGeometry';
import { EYEWEAR_CATALOG } from '../src/data/eyewearCatalog';
import { decomposeTransformationMatrix, estimateHeadPoseFromGeometry } from '../src/tracking/headPose';
import { OneEuroFilter, TrackingLifecycleController } from '../src/tracking/oneEuroFilter';
import type { NormalizedLandmark } from '../src/types/eyewear';

function buildSyntheticLandmarks(cx = 0.5, cy = 0.45): NormalizedLandmark[] {
  const arr: NormalizedLandmark[] = Array.from({ length: 478 }, () => ({ x: cx, y: cy, z: 0 }));
  arr[LANDMARK_INDICES.forehead] = { x: cx, y: cy - 0.24, z: 0 };
  arr[LANDMARK_INDICES.chin] = { x: cx, y: cy + 0.26, z: 0 };
  arr[LANDMARK_INDICES.leftForehead] = { x: cx - 0.14, y: cy - 0.16, z: 0 };
  arr[LANDMARK_INDICES.rightForehead] = { x: cx + 0.14, y: cy - 0.16, z: 0 };
  arr[LANDMARK_INDICES.leftCheek] = { x: cx - 0.18, y: cy + 0.02, z: 0 };
  arr[LANDMARK_INDICES.rightCheek] = { x: cx + 0.18, y: cy + 0.02, z: 0 };
  arr[LANDMARK_INDICES.leftTemple] = { x: cx - 0.19, y: cy - 0.06, z: 0 };
  arr[LANDMARK_INDICES.rightTemple] = { x: cx + 0.19, y: cy - 0.06, z: 0 };
  arr[LANDMARK_INDICES.leftJaw] = { x: cx - 0.13, y: cy + 0.16, z: 0 };
  arr[LANDMARK_INDICES.rightJaw] = { x: cx + 0.13, y: cy + 0.16, z: 0 };
  arr[LANDMARK_INDICES.leftIris] = { x: cx - 0.08, y: cy - 0.04, z: -0.02 };
  arr[LANDMARK_INDICES.rightIris] = { x: cx + 0.08, y: cy - 0.04, z: -0.02 };
  arr[LANDMARK_INDICES.noseBridge] = { x: cx, y: cy - 0.04, z: -0.04 };
  arr[LANDMARK_INDICES.noseTip] = { x: cx, y: cy + 0.05, z: -0.08 };
  return arr;
}

describe('Facial geometry and coordinate conversion', () => {
  it('converts normalized landmarks with mirroring and aspect-fit rects', () => {
    const rect = computeContainRect(1280, 720, 1280, 720);
    const lms = buildSyntheticLandmarks(0.25, 0.5);
    const normal = normalizedToPixelLandmarks(lms, rect, false);
    const mirrored = normalizedToPixelLandmarks(lms, rect, true);

    expect(normal[LANDMARK_INDICES.noseTip].x).toBeCloseTo(320, 1);
    expect(mirrored[LANDMARK_INDICES.noseTip].x).toBeCloseTo(960, 1);
  });

  it('computes eye center, interocular span, and face shape classification', () => {
    const px = normalizedToPixelLandmarks(buildSyntheticLandmarks(), { x: 0, y: 0, width: 1000, height: 1000 });
    const geo = computeFacialGeometry(px);

    expect(geo.interocularPx).toBeCloseTo(160, 1);
    expect(geo.eyeRollDeg).toBeCloseTo(0, 1);
    expect(geo.symmetryScore).toBeGreaterThan(0.95);
    expect(classifyFaceShape(0.68, 0.9, 1.15)).toBe('Oblong');
    expect(classifyFaceShape(0.84, 0.72, 1.18)).toBe('Heart');
  });

  it('decomposes 4x4 transformation matrix and clamps extreme 2D yaw visibility', () => {
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -55, 1];
    const pose = decomposeTransformationMatrix(identity, false);
    expect(pose.yawDeg).toBeCloseTo(0, 3);
    expect(pose.pitchDeg).toBeCloseTo(0, 3);

    const px = normalizedToPixelLandmarks(buildSyntheticLandmarks(), { x: 0, y: 0, width: 1000, height: 800 });
    const geo = computeFacialGeometry(px);
    const fallbackPose = estimateHeadPoseFromGeometry(geo, 1000);
    const placement = computeEyewearPlacement(EYEWEAR_CATALOG[0], geo, fallbackPose, {
      frameScale: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,
    });
    expect(placement.visibilityAlpha).toBe(1);
    expect(placement.widthPx).toBeGreaterThan(180);
  });

  it('filters jitter via One Euro Filter and manages tracking lifecycle', () => {
    const filter = new OneEuroFilter(1.1, 0.02);
    let last = 0;
    for (let i = 0; i < 10; i++) {
      last = filter.filter(i % 2 === 0 ? 110 : 90, i * 0.033);
    }
    expect(Math.abs(last - 100)).toBeLessThan(7);

    const lifecycle = new TrackingLifecycleController(2);
    lifecycle.setSearching();
    expect(lifecycle.step(true).lifecycle).toBe('DETECTED');
    expect(lifecycle.step(true).lifecycle).toBe('ACTIVE');
    expect(lifecycle.step(false).lifecycle).toBe('TEMPORARILY_LOST');
    lifecycle.step(false);
    expect(lifecycle.step(false)).toEqual({ lifecycle: 'SEARCHING', visibilityAlpha: 0 });
  });

  it('produces explainable recommendations with limitations', () => {
    const px = normalizedToPixelLandmarks(buildSyntheticLandmarks(), { x: 0, y: 0, width: 1000, height: 1000 });
    const geo = computeFacialGeometry(px);
    const rec = recommendEyewearLocal(geo, ['Wayfarer'], []);
    expect(rec.topRecommendations).toHaveLength(4);
    expect(rec.alternatives).toHaveLength(4);
    expect(rec.limitations.length).toBeGreaterThanOrEqual(2);
  });
});
