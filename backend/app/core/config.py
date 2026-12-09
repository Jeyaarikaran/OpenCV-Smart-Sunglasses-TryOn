"""Backend configuration and repository path resolution."""
from functools import lru_cache
import os
from pathlib import Path
import sys

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


class Settings:
    """Runtime configuration loaded from environment variables with safe defaults."""

    def __init__(self) -> None:
        self.app_name: str = 'OCTO VISION API'
        self.app_version: str = '3.0.0'
        origins_raw = os.getenv(
            'OCTO_CORS_ORIGINS',
            'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173',
        )
        self.cors_origins: list[str] = [o.strip() for o in origins_raw.split(',') if o.strip()]
        self.max_upload_bytes: int = int(os.getenv('OCTO_MAX_UPLOAD_BYTES', str(12 * 1024 * 1024)))
        self.catalog_path: Path = Path(__file__).resolve().parents[1] / 'data' / 'eyewear_catalog.json'


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
