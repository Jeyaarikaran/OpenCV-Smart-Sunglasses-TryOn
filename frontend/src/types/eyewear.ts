export type FrameMaterialId =
  | 'matte-plastic'
  | 'glossy-acetate'
  | 'gold-metal'
  | 'silver-metal'
  | 'titanium'
  | 'transparent-plastic'
  | 'tortoiseshell'
  | 'carbon-fiber';

export type FrameColorId =
  | 'black'
  | 'gold'
  | 'silver'
  | 'brown'
  | 'white'
  | 'blue'
  | 'green'
  | 'burgundy'
  | 'rose-gold'
  | 'transparent';

export type LensStyleId =
  | 'classic-black'
  | 'smoke-gray'
  | 'brown'
  | 'green'
  | 'blue'
  | 'yellow'
  | 'amber'
  | 'purple'
  | 'gradient'
  | 'mirrored'
  | 'clear-fashion';

export type FaceShapeCategory = 'Round' | 'Oval' | 'Square' | 'Heart' | 'Diamond' | 'Oblong';

export type RimStyle = 'full' | 'wire' | 'browline' | 'rimless' | 'shield';

export interface EyewearDesign {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  thumbnailPath: string;
  frontAssetPath: string;
  model3dPath: string | null;
  leftLensCenter: [number, number];
  rightLensCenter: [number, number];
  noseBridgeAnchor: [number, number];
  leftTempleAnchor: [number, number];
  rightTempleAnchor: [number, number];
  frameWidth: number;
  frameHeight: number;
  recommendedScale: number;
  verticalOffsetRatio: number;
  maxSafeYawDeg: number;
  maxSafePitchDeg: number;
  defaultLensTint: LensStyleId;
  materialType: FrameMaterialId;
  defaultColor: FrameColorId;
  availableColors: FrameColorId[];
  lensTransparency: number;
  faceProportions: FaceShapeCategory[];
  rimStyle: RimStyle;
  frameThickness: number;
  leftLensPath: string;
  rightLensPath: string;
  bridgePath: string;
  browBarPath: string | null;
  templeLeftPath: string;
  templeRightPath: string;
  hasNosePads: boolean;
  assetSource: string;
  license: string;
}

export interface CustomizationState {
  frameMaterial: FrameMaterialId;
  frameColor: FrameColorId;
  lensStyle: LensStyleId;
  lensOpacity: number;
  tintIntensity: number;
  reflectionIntensity: number;
  frameScale: number;
  offsetX: number;
  offsetY: number;
  rotationDeg: number;
  renderQuality: 'standard' | 'high' | 'ultra';
}

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
}

export interface FacialGeometry {
  interocularPx: number;
  faceWidthPx: number;
  faceHeightPx: number;
  foreheadWidthPx: number;
  jawWidthPx: number;
  cheekboneWidthPx: number;
  templeDistancePx: number;
  leftEyeCenter: [number, number];
  rightEyeCenter: [number, number];
  eyeCenter: [number, number];
  eyeRollDeg: number;
  noseBridge: [number, number];
  noseTip: [number, number];
  leftTemple: [number, number];
  rightTemple: [number, number];
  symmetryScore: number;
  widthToLengthRatio: number;
  jawToForeheadRatio: number;
  cheekToJawRatio: number;
  faceShape: FaceShapeCategory;
}

export interface HeadPose {
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  translation: [number, number, number];
  relativeDistance: number;
  matrix16: number[] | null;
  method: 'mediapipe_matrix' | 'landmark_fallback';
}

export type TrackingLifecycle =
  | 'INITIALIZING'
  | 'SEARCHING'
  | 'DETECTED'
  | 'ACTIVE'
  | 'TEMPORARILY_LOST'
  | 'REACQUIRING'
  | 'DISCONNECTED';

export interface PerformanceTelemetry {
  displayFps: number;
  trackingFps: number;
  inferenceMs: number;
  renderMs: number;
  totalLatencyMs: number;
  cameraResolution: string;
  renderMode: '2d' | '3d';
  faceDetected: boolean;
  faceCount: number;
  lifecycle: TrackingLifecycle;
  pose: HeadPose | null;
  geometry: FacialGeometry | null;
  landmarkStability: number;
  confidenceLabel: string;
}

export interface CaptureRecord {
  id: string;
  createdAt: string;
  eyewearId: string;
  eyewearName: string;
  frameColor: FrameColorId;
  lensStyle: LensStyleId;
  renderMode: '2d' | '3d';
  dataUrl: string;
  favorite: boolean;
  width: number;
  height: number;
}

export type StudioScreenId =
  | 'home'
  | 'live'
  | 'photo'
  | 'collection'
  | 'customize'
  | 'recommend'
  | 'compare'
  | 'gallery'
  | 'monitor'
  | 'settings';
