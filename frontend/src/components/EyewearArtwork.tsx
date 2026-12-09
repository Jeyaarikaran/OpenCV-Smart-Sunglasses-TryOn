import { useId } from 'react';
import { getFrameColorSpec, getLensStyleSpec, getMaterialSpec } from '../data/materials';
import type { EyewearDesign, FrameColorId, FrameMaterialId, LensStyleId } from '../types/eyewear';

interface EyewearArtworkProps {
  design: EyewearDesign;
  frameColor?: FrameColorId;
  frameMaterial?: FrameMaterialId;
  lensStyle?: LensStyleId;
  lensOpacity?: number;
  className?: string;
}

export function EyewearArtwork({
  design,
  frameColor,
  frameMaterial,
  lensStyle,
  lensOpacity,
  className = 'w-full h-auto',
}: EyewearArtworkProps) {
  const uid = useId().replace(/:/g, '');
  const fCol = getFrameColorSpec(frameColor ?? design.defaultColor);
  const fMat = getMaterialSpec(frameMaterial ?? design.materialType);
  const lSpec = getLensStyleSpec(lensStyle ?? design.defaultLensTint);

  const effLensOpacity = Math.max(
    0.1,
    Math.min(0.95, (lensOpacity ?? design.lensTransparency) * lSpec.defaultAlpha),
  );
  const frameStrokeOpacity = fMat.frameAlpha;
  const frameGradId = `fg-${uid}`;
  const lensGradId = `lg-${uid}`;
  const sheenGradId = `sg-${uid}`;

  return (
    <svg
      viewBox={`0 0 ${design.frameWidth} ${design.frameHeight}`}
      className={className}
      role="img"
      aria-label={design.name}
    >
      <defs>
        <linearGradient id={frameGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={fCol.highlightHex} />
          <stop offset="35%" stopColor={fCol.hex} />
          <stop offset="100%" stopColor={fCol.shadowHex} />
        </linearGradient>
        <linearGradient id={lensGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={lSpec.topHex} />
          <stop offset="100%" stopColor={lSpec.bottomHex} />
        </linearGradient>
        <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="36%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="72%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Temple arms */}
        <path
          d={design.templeLeftPath}
          fill="none"
          stroke={`url(#${frameGradId})`}
          strokeWidth={Math.max(7, design.frameThickness - 2)}
          strokeOpacity={frameStrokeOpacity}
        />
        <path
          d={design.templeRightPath}
          fill="none"
          stroke={`url(#${frameGradId})`}
          strokeWidth={Math.max(7, design.frameThickness - 2)}
          strokeOpacity={frameStrokeOpacity}
        />

        {/* Nose pads */}
        {design.hasNosePads && (
          <g fill="#E2E8F0" fillOpacity="0.5" stroke="#94A3B8" strokeWidth="2">
            <ellipse cx="456" cy="212" rx="8" ry="15" />
            <ellipse cx="544" cy="212" rx="8" ry="15" />
          </g>
        )}

        {/* Independent Lenses + Sheen */}
        <path d={design.leftLensPath} fill={`url(#${lensGradId})`} fillOpacity={effLensOpacity} />
        <path d={design.leftLensPath} fill={`url(#${sheenGradId})`} />
        {design.rimStyle !== 'shield' && (
          <>
            <path d={design.rightLensPath} fill={`url(#${lensGradId})`} fillOpacity={effLensOpacity} />
            <path d={design.rightLensPath} fill={`url(#${sheenGradId})`} />
          </>
        )}

        {/* Independent Frame Rim */}
        {design.rimStyle === 'rimless' ? (
          <>
            <path d={design.leftLensPath} fill="none" stroke="rgba(255,255,255,0.48)" strokeWidth="3" />
            <path d={design.rightLensPath} fill="none" stroke="rgba(255,255,255,0.48)" strokeWidth="3" />
          </>
        ) : design.rimStyle === 'shield' ? (
          <path
            d={design.leftLensPath}
            fill="none"
            stroke={`url(#${frameGradId})`}
            strokeWidth={design.frameThickness}
            strokeOpacity={frameStrokeOpacity}
          />
        ) : (
          <>
            <path
              d={design.leftLensPath}
              fill="none"
              stroke={`url(#${frameGradId})`}
              strokeWidth={design.frameThickness}
              strokeOpacity={frameStrokeOpacity}
            />
            <path
              d={design.rightLensPath}
              fill="none"
              stroke={`url(#${frameGradId})`}
              strokeWidth={design.frameThickness}
              strokeOpacity={frameStrokeOpacity}
            />
          </>
        )}

        {/* Bridge & optional Brow Bar */}
        <path
          d={design.bridgePath}
          fill="none"
          stroke={`url(#${frameGradId})`}
          strokeWidth={Math.max(6, design.frameThickness - 4)}
          strokeOpacity={frameStrokeOpacity}
        />
        {design.browBarPath && (
          <path
            d={design.browBarPath}
            fill="none"
            stroke={`url(#${frameGradId})`}
            strokeWidth={Math.max(5, design.frameThickness - 5)}
            strokeOpacity={frameStrokeOpacity}
          />
        )}
      </g>
    </svg>
  );
}
