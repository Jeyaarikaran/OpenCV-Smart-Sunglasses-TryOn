import { getFrameColorSpec, getLensStyleSpec, getMaterialSpec } from '../data/materials';
import type { EyewearPlacement } from '../geometry/eyewearAlignment';
import type { PixelPoint } from '../geometry/facialGeometry';
import type { CustomizationState, EyewearDesign, FacialGeometry } from '../types/eyewear';

const patternCache = new Map<string, CanvasPattern | null>();

function getMaterialPattern(
  ctx: CanvasRenderingContext2D,
  kind: 'tortoiseshell' | 'carbon',
  baseHex: string,
): CanvasPattern | null {
  const key = `${kind}:${baseHex}`;
  if (patternCache.has(key)) return patternCache.get(key) ?? null;

  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  if (kind === 'tortoiseshell') {
    tctx.fillStyle = '#3B1E0D';
    tctx.fillRect(0, 0, 64, 64);
    const spots = [
      [12, 14, 14, '#B46927'],
      [42, 18, 12, '#7C3E16'],
      [28, 42, 16, '#D9822B'],
      [54, 52, 11, '#4A210B'],
      [8, 52, 10, '#C67326'],
    ] as const;
    for (const [cx, cy, r, col] of spots) {
      const g = tctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(59, 30, 13, 0)');
      tctx.fillStyle = g;
      tctx.beginPath();
      tctx.arc(cx, cy, r, 0, Math.PI * 2);
      tctx.fill();
    }
  } else {
    tctx.fillStyle = '#11151E';
    tctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        tctx.fillStyle = (x + y) % 16 === 0 ? '#1F2937' : '#0B0F17';
        tctx.fillRect(x, y, 7, 4);
        tctx.fillStyle = '#293548';
        tctx.fillRect(x, y + 4, 4, 4);
      }
    }
  }

  const pat = ctx.createPattern(tile, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

export function sampleFaceLightingMultiplier(
  ctx: CanvasRenderingContext2D,
  geometry: FacialGeometry,
): number {
  try {
    const sx = Math.max(0, Math.min(ctx.canvas.width - 8, Math.round(geometry.noseBridge[0] - 4)));
    const sy = Math.max(0, Math.min(ctx.canvas.height - 8, Math.round(geometry.noseBridge[1] + 6)));
    const data = ctx.getImageData(sx, sy, 8, 8).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const avgLuma = sum / (data.length / 4);
    return Math.max(0.65, Math.min(1.2, 0.72 + (avgLuma / 255) * 0.45));
  } catch {
    return 1.0;
  }
}

export function draw2DEyewear(
  ctx: CanvasRenderingContext2D,
  design: EyewearDesign,
  placement: EyewearPlacement,
  custom: CustomizationState,
  lightingGain = 1.0,
): void {
  if (placement.visibilityAlpha <= 0.02) return;

  const mat = getMaterialSpec(custom.frameMaterial);
  const fCol = getFrameColorSpec(custom.frameColor);
  const lStyle = getLensStyleSpec(custom.lensStyle);

  const leftLens = new Path2D(design.leftLensPath);
  const rightLens = design.rimStyle !== 'shield' ? new Path2D(design.rightLensPath) : null;
  const bridge = new Path2D(design.bridgePath);
  const brow = design.browBarPath ? new Path2D(design.browBarPath) : null;
  const tLeft = new Path2D(design.templeLeftPath);
  const tRight = new Path2D(design.templeRightPath);

  ctx.save();
  ctx.translate(placement.centerX, placement.centerY);
  ctx.rotate((placement.rollDeg * Math.PI) / 180);
  ctx.transform(1, placement.skewY, 0, 1, 0, 0);
  ctx.scale(placement.scale * placement.yawScaleX, placement.scale * placement.pitchScaleY);
  ctx.translate(-design.frameWidth * 0.5, -design.frameHeight * 0.5);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Subtle contact shadow on nose bridge & upper cheekbones.
  ctx.save();
  ctx.translate(0, 16);
  ctx.globalAlpha = placement.visibilityAlpha * 0.24;
  ctx.filter = custom.renderQuality === 'standard' ? 'none' : 'blur(6px)';
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fill(leftLens);
  if (rightLens) ctx.fill(rightLens);
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.lineWidth = Math.max(6, design.frameThickness);
  ctx.stroke(bridge);
  ctx.restore();

  // 2. Temple arms with yaw-aware shortening on turning away side.
  const drawFrameStroke = (path: Path2D, width: number) => {
    ctx.lineWidth = width;
    if (mat.pattern) {
      const pat = getMaterialPattern(ctx, mat.pattern, fCol.hex);
      ctx.strokeStyle = pat ?? fCol.hex;
    } else {
      const grad = ctx.createLinearGradient(0, 110, 0, 340);
      grad.addColorStop(0, fCol.highlightHex);
      grad.addColorStop(0.32, fCol.hex);
      grad.addColorStop(1, fCol.shadowHex);
      ctx.strokeStyle = grad;
    }
    ctx.stroke(path);
  };

  ctx.save();
  ctx.globalAlpha = placement.visibilityAlpha * mat.frameAlpha;
  const yawFadeLeft = placement.yawDeg < -18 ? Math.max(0.25, 1 - (-placement.yawDeg - 18) / 25) : 1;
  const yawFadeRight = placement.yawDeg > 18 ? Math.max(0.25, 1 - (placement.yawDeg - 18) / 25) : 1;
  ctx.globalAlpha = placement.visibilityAlpha * mat.frameAlpha * yawFadeLeft;
  drawFrameStroke(tLeft, Math.max(7, design.frameThickness - 3));
  ctx.globalAlpha = placement.visibilityAlpha * mat.frameAlpha * yawFadeRight;
  drawFrameStroke(tRight, Math.max(7, design.frameThickness - 3));
  ctx.restore();

  // 3. Nose pads for wire/rimless/browline frames.
  if (design.hasNosePads) {
    ctx.save();
    ctx.globalAlpha = placement.visibilityAlpha * 0.65;
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    for (const px of [456, 544]) {
      ctx.beginPath();
      ctx.ellipse(px, 212, 8, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Independent Lens Layer (isolated from frame opacity/material).
  const lensPaths = rightLens ? [leftLens, rightLens] : [leftLens];
  const effLensOpacity = Math.max(0.05, Math.min(0.98, custom.lensOpacity * custom.tintIntensity * lStyle.defaultAlpha));
  for (const lPath of lensPaths) {
    ctx.save();
    ctx.clip(lPath);
    ctx.globalAlpha = placement.visibilityAlpha * effLensOpacity;
    const lg = ctx.createLinearGradient(0, 130, 0, 345);
    lg.addColorStop(0, lStyle.topHex);
    lg.addColorStop(1, lStyle.bottomHex);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, design.frameWidth, design.frameHeight);

    // Specular reflection bands & lighting adaptation.
    const sheenGain = custom.reflectionIntensity * lightingGain;
    if (sheenGain > 0.02) {
      ctx.globalAlpha = placement.visibilityAlpha * Math.min(0.75, 0.28 * sheenGain + (lStyle.mirrored ? 0.22 : 0));
      const refl = ctx.createLinearGradient(120, 120, 880, 340);
      refl.addColorStop(0, 'rgba(255,255,255,0)');
      refl.addColorStop(0.32, 'rgba(255,255,255,0.68)');
      refl.addColorStop(0.4, 'rgba(255,255,255,0.08)');
      refl.addColorStop(0.68, 'rgba(255,255,255,0.45)');
      refl.addColorStop(0.78, 'rgba(255,255,255,0)');
      ctx.fillStyle = refl;
      ctx.fillRect(0, 0, design.frameWidth, design.frameHeight);
    }
    ctx.restore();
  }

  // 5. Independent Frame Rim, Bridge, Brow & Metallic Specular Bevel.
  ctx.save();
  ctx.globalAlpha = placement.visibilityAlpha * mat.frameAlpha;
  if (design.rimStyle === 'rimless') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 3;
    ctx.stroke(leftLens);
    if (rightLens) ctx.stroke(rightLens);
  } else if (design.rimStyle === 'browline') {
    // Bold upper browline + thin wire lower rim.
    drawFrameStroke(leftLens, 8);
    if (rightLens) drawFrameStroke(rightLens, 8);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, design.frameWidth, 212);
    ctx.clip();
    drawFrameStroke(leftLens, design.frameThickness);
    if (rightLens) drawFrameStroke(rightLens, design.frameThickness);
    ctx.restore();
  } else {
    drawFrameStroke(leftLens, design.frameThickness);
    if (rightLens) drawFrameStroke(rightLens, design.frameThickness);
  }

  drawFrameStroke(bridge, Math.max(6, design.frameThickness - 4));
  if (brow) drawFrameStroke(brow, Math.max(5, design.frameThickness - 5));

  // Clearcoat rim highlight.
  if (mat.clearcoat > 0.25 && design.rimStyle !== 'rimless') {
    ctx.globalAlpha = placement.visibilityAlpha * mat.clearcoat * 0.38;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, design.frameWidth, 185);
    ctx.clip();
    ctx.stroke(leftLens);
    if (rightLens) ctx.stroke(rightLens);
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

export function drawLandmarkGuides(
  ctx: CanvasRenderingContext2D,
  geometry: FacialGeometry,
  pixelLandmarks?: readonly PixelPoint[],
): void {
  ctx.save();
  if (pixelLandmarks) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.42)';
    for (let i = 0; i < pixelLandmarks.length; i += 3) {
      ctx.fillRect(pixelLandmarks[i].x - 1, pixelLandmarks[i].y - 1, 2, 2);
    }
  }
  ctx.strokeStyle = '#22C55E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(geometry.leftEyeCenter[0], geometry.leftEyeCenter[1]);
  ctx.lineTo(geometry.rightEyeCenter[0], geometry.rightEyeCenter[1]);
  ctx.stroke();

  ctx.fillStyle = '#22D3EE';
  for (const pt of [geometry.leftEyeCenter, geometry.rightEyeCenter, geometry.noseBridge, geometry.leftTemple, geometry.rightTemple]) {
    ctx.beginPath();
    ctx.arc(pt[0], pt[1], 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
