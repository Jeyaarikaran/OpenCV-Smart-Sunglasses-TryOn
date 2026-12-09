"""Pydantic v2 request and response schemas for OCTO VISION API."""
from typing import Dict, List, Optional, Tuple
from pydantic import BaseModel, Field


class EyewearDesign(BaseModel):
    id: str
    slug: str
    name: str
    category: str
    description: str
    thumbnailPath: str
    frontAssetPath: str
    model3dPath: Optional[str] = None
    leftLensCenter: Tuple[float, float]
    rightLensCenter: Tuple[float, float]
    noseBridgeAnchor: Tuple[float, float]
    leftTempleAnchor: Tuple[float, float]
    rightTempleAnchor: Tuple[float, float]
    frameWidth: int
    frameHeight: int
    recommendedScale: float
    verticalOffsetRatio: float
    maxSafeYawDeg: float
    maxSafePitchDeg: float
    defaultLensTint: str
    materialType: str
    defaultColor: str
    availableColors: List[str]
    lensTransparency: float
    faceProportions: List[str]
    rimStyle: str
    frameThickness: float
    leftLensPath: str
    rightLensPath: str
    bridgePath: str
    browBarPath: Optional[str] = None
    templeLeftPath: str
    templeRightPath: str
    hasNosePads: bool
    assetSource: str
    license: str


class EyewearListResponse(BaseModel):
    count: int
    items: List[EyewearDesign]


class RecommendationRequest(BaseModel):
    widthToLengthRatio: float = Field(..., ge=0.45, le=1.35)
    jawToForeheadRatio: float = Field(..., ge=0.45, le=1.45)
    cheekToJawRatio: float = Field(..., ge=0.65, le=1.80)
    symmetryScore: float = Field(default=0.95, ge=0.0, le=1.0)
    preferredCategories: List[str] = Field(default_factory=list)
    preferredMaterials: List[str] = Field(default_factory=list)


class RecommendedItem(BaseModel):
    design: EyewearDesign
    compatibilityScore: float
    reasons: List[str]


class RecommendationResponse(BaseModel):
    estimatedShape: str
    measurements: Dict[str, float]
    topRecommendations: List[RecommendedItem]
    alternatives: List[RecommendedItem]
    limitations: List[str]


class ImageProcessResponse(BaseModel):
    eyewearId: str
    eyewearName: str
    facesDetected: int
    detectionEngine: str
    processingMs: float
    width: int
    height: int
    imageBase64Png: str


class SystemInfoResponse(BaseModel):
    appName: str
    version: str
    pythonVersion: str
    opencvVersion: str
    numpyVersion: str
    mediapipeAvailable: bool
    catalogCount: int
