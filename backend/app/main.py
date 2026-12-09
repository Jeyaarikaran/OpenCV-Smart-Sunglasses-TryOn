"""FastAPI entrypoint for OCTO VISION V3.0."""
import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.api.routes import router
from app.core.config import get_settings

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(name)s: %(message)s')
logger = logging.getLogger('octo_vision.api')

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description='Optional server-side catalog, geometry recommendation, and fallback image processing API for OCTO VISION.',
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=['GET', 'POST', 'OPTIONS'],
    allow_headers=['Content-Type', 'Accept'],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.error('Unhandled API error on %s %s: %s', request.method, request.url.path, type(exc).__name__)
    return JSONResponse(status_code=500, content={'detail': 'Internal server error'})


app.include_router(router)
