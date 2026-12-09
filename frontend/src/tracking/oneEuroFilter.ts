import type { TrackingLifecycle } from '../types/eyewear';

export class OneEuroFilter {
  minCutoff: number;
  beta: number;
  dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(minCutoff = 1.35, beta = 0.035, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * Math.max(1e-4, cutoff));
    return 1 / (1 + tau / Math.max(1e-4, dt));
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  filter(value: number, timestampSec: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrev = timestampSec;
      return value;
    }
    const dt = Math.max(1e-4, timestampSec - this.tPrev);
    this.tPrev = timestampSec;

    const dx = (value - this.xPrev) / dt;
    const alphaD = this.alpha(this.dCutoff, dt);
    const dxHat = alphaD * dx + (1 - alphaD) * this.dxPrev;
    this.dxPrev = dxHat;

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = this.alpha(cutoff, dt);
    const xHat = a * value + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }
}

export interface StabilizedPoseSample {
  centerX: number;
  centerY: number;
  interocularPx: number;
  templeDistPx: number;
  rollDeg: number;
  pitchDeg: number;
  yawDeg: number;
  relDistance: number;
}

export class EyewearPoseStabilizer {
  private filters: Record<keyof StabilizedPoseSample, OneEuroFilter>;
  private prevSample: StabilizedPoseSample | null = null;

  constructor(minCutoff = 1.4, beta = 0.035) {
    this.filters = {
      centerX: new OneEuroFilter(minCutoff, beta),
      centerY: new OneEuroFilter(minCutoff, beta),
      interocularPx: new OneEuroFilter(minCutoff, beta * 0.6),
      templeDistPx: new OneEuroFilter(minCutoff, beta * 0.5),
      rollDeg: new OneEuroFilter(minCutoff * 1.1, beta * 0.8),
      pitchDeg: new OneEuroFilter(minCutoff, beta * 0.5),
      yawDeg: new OneEuroFilter(minCutoff, beta * 0.5),
      relDistance: new OneEuroFilter(minCutoff, beta * 0.4),
    };
  }

  setResponsiveness(level: number): void {
    const clamped = Math.max(0.1, Math.min(1.0, level));
    const cutoff = 0.6 + clamped * 2.2;
    const beta = 0.01 + clamped * 0.06;
    for (const flt of Object.values(this.filters)) {
      flt.minCutoff = cutoff;
      flt.beta = beta;
    }
  }

  reset(): void {
    for (const flt of Object.values(this.filters)) {
      flt.reset();
    }
    this.prevSample = null;
  }

  update(sample: StabilizedPoseSample, timestampMs: number): { stabilized: StabilizedPoseSample; stabilityScore: number } {
    const tSec = timestampMs / 1000;
    const stabilized: StabilizedPoseSample = {
      centerX: this.filters.centerX.filter(sample.centerX, tSec),
      centerY: this.filters.centerY.filter(sample.centerY, tSec),
      interocularPx: this.filters.interocularPx.filter(sample.interocularPx, tSec),
      templeDistPx: this.filters.templeDistPx.filter(sample.templeDistPx, tSec),
      rollDeg: this.filters.rollDeg.filter(sample.rollDeg, tSec),
      pitchDeg: this.filters.pitchDeg.filter(sample.pitchDeg, tSec),
      yawDeg: this.filters.yawDeg.filter(sample.yawDeg, tSec),
      relDistance: this.filters.relDistance.filter(sample.relDistance, tSec),
    };

    let stabilityScore = 1.0;
    if (this.prevSample) {
      const shift = Math.hypot(
        stabilized.centerX - this.prevSample.centerX,
        stabilized.centerY - this.prevSample.centerY,
      );
      stabilityScore = Math.max(0.2, Math.min(1.0, 1.0 - shift / Math.max(12, stabilized.interocularPx * 0.45)));
    }
    this.prevSample = stabilized;
    return { stabilized, stabilityScore };
  }
}

export class TrackingLifecycleController {
  state: TrackingLifecycle = 'INITIALIZING';
  private missedFrames = 0;
  private activeStreak = 0;
  private readonly maxGraceFrames: number;

  constructor(maxGraceFrames = 6) {
    this.maxGraceFrames = maxGraceFrames;
  }

  setSearching(): void {
    this.state = 'SEARCHING';
    this.missedFrames = 0;
    this.activeStreak = 0;
  }

  setDisconnected(): void {
    this.state = 'DISCONNECTED';
    this.missedFrames = 0;
    this.activeStreak = 0;
  }

  step(faceDetected: boolean): { lifecycle: TrackingLifecycle; visibilityAlpha: number } {
    if (faceDetected) {
      this.missedFrames = 0;
      this.activeStreak += 1;
      if (this.state === 'TEMPORARILY_LOST' || this.state === 'REACQUIRING') {
        this.state = this.activeStreak < 2 ? 'REACQUIRING' : 'ACTIVE';
      } else {
        this.state = this.activeStreak >= 2 ? 'ACTIVE' : 'DETECTED';
      }
      return { lifecycle: this.state, visibilityAlpha: 1.0 };
    }

    this.activeStreak = 0;
    this.missedFrames += 1;
    if (
      this.state === 'ACTIVE' ||
      this.state === 'DETECTED' ||
      this.state === 'REACQUIRING' ||
      this.state === 'TEMPORARILY_LOST'
    ) {
      if (this.missedFrames <= this.maxGraceFrames) {
        this.state = 'TEMPORARILY_LOST';
        const fade = Math.max(0, 1 - this.missedFrames / (this.maxGraceFrames + 1));
        return { lifecycle: this.state, visibilityAlpha: fade };
      }
    }
    this.state = 'SEARCHING';
    return { lifecycle: this.state, visibilityAlpha: 0 };
  }
}
