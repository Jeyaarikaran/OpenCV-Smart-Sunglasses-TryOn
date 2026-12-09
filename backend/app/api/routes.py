"""FastAPI versioned routes for OCTO VISION V3.0."""
import platform
from typing import Optional
import cv2
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
import numpy as np
from app.core.config import get_settings
from app.schemas.eyewear import (
    EyewearDesign,
    EyewearListResponse,
    ImageProcessResponse,
    RecommendationRequest,
    RecommendationResponse,
    SystemInfoResponse,
)
from app.services.catalog_service import get_eyewear_by_id, list_eyewear
from app.services.image_service import HAS_MEDIAPIPE, process_uploaded_image
from app.services.recommendation_service import compute_recommendations

router = APIRouter()


@router.get('/api/health')
def health():
    return {'status': 'ok', 'service': 'octo-vision-api', 'version': get_settings().app_version}


@router.get('/api/v1/eyewear', response_model=EyewearListResponse)
def get_eyewear_catalog(
    category: Optional[str] = Query(default=None),
    material: Optional[str] = Query(default=None),
    color: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
):
    items = list_eyewear(category=category, material=material, color=color, search=search)
    return EyewearListResponse(count=len(items), items=items)


@router.get('/api/v1/eyewear/{eyewear_id}', response_model=EyewearDesign)
def get_eyewear_detail(eyewear_id: str):
    item = get_eyewear_by_id(eyewear_id)
    if item is None:
        raise HTTPException(status_code=404, detail=f'Eyewear design "{eyewear_id}" not found')
    return item


@router.post('/api/v1/recommendations', response_model=RecommendationResponse)
def recommend_eyewear(payload: RecommendationRequest):
    return compute_recommendations(payload)


@router.post('/api/v1/image/process', response_model=ImageProcessResponse)
async def process_image(
    file: UploadFile = File(...),
    eyewear_id: str = Form(default='01'),
    scale: float = Form(default=1.0),
    lens_opacity: float = Form(default=0.82),
    frame_color: str = Form(default=''),
    lens_style: str = Form(default=''),
):
    if not 0.5 <= scale <= 1.5:
        raise HTTPException(status_code=422, detail='scale must be between 0.5 and 1.5')
    if not 0.0 <= lens_opacity <= 1.0:
        raise HTTPException(status_code=422, detail='lens_opacity must be between 0.0 and 1.0')

    design = get_eyewear_by_id(eyewear_id)
    if design is None:
        raise HTTPException(status_code=404, detail=f'Eyewear design "{eyewear_id}" not found')

    raw = await file.read()
    max_bytes = get_settings().max_upload_bytes
    if len(raw) > max_bytes:
        raise HTTPException(status_code=413, detail='Uploaded file exceeds maximum allowed size')
    try:
        result = process_uploaded_image(
            raw,
            design=design,
            scale=scale,
            lens_opacity=lens_opacity,
            frame_color=frame_color,
            lens_style=lens_style,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return ImageProcessResponse(**result)


@router.get('/api/v1/system/info', response_model=SystemInfoResponse)
def system_info():
    settings = get_settings()
    return SystemInfoResponse(
        appName=settings.app_name,
        version=settings.app_version,
        pythonVersion=platform.python_version(),
        opencvVersion=cv2.__version__,
        numpyVersion=np.__version__,
        mediapipeAvailable=HAS_MEDIAPIPE,
        catalogCount=len(list_eyewear()),
    )
