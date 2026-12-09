"""Safe image validation, decoding, and encoding utilities."""
import io
from typing import Tuple
import cv2
import numpy as np
from PIL import Image, ImageOps

MAX_IMAGE_BYTES = 12 * 1024 * 1024
ALLOWED_FORMATS = {'JPEG', 'PNG', 'WEBP'}


def validate_upload_bytes(raw: bytes, max_bytes: int = MAX_IMAGE_BYTES) -> Tuple[int, int, str]:
    """Validate uploaded image bytes without trusting client filenames or MIME headers."""
    if not raw:
        raise ValueError('Empty image payload')
    if len(raw) > max_bytes:
        raise ValueError(f'Image exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB')
    try:
        with Image.open(io.BytesIO(raw)) as img:
            fmt = (img.format or '').upper()
            if fmt not in ALLOWED_FORMATS:
                raise ValueError(f'Unsupported image format: {fmt or "unknown"}')
            img.verify()
        with Image.open(io.BytesIO(raw)) as img2:
            w, h = img2.size
            if w <= 0 or h <= 0 or w * h > 36_000_000:
                raise ValueError('Image dimensions out of safe bounds')
            return w, h, fmt
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError('Malformed or corrupted image data') from exc


def decode_image_safe(raw: bytes, max_side: int = 1600) -> np.ndarray:
    """Safely decode raw bytes into an EXIF-oriented, bounded uint8 BGR image."""
    validate_upload_bytes(raw)
    with Image.open(io.BytesIO(raw)) as img:
        oriented = ImageOps.exif_transpose(img)
        rgb = oriented.convert('RGB')
        w, h = rgb.size
        if max(w, h) > max_side:
            scale = max_side / float(max(w, h))
            rgb = rgb.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.LANCZOS)
        arr = np.asarray(rgb, dtype=np.uint8)
        return cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)


def encode_png(image_bgr: np.ndarray) -> bytes:
    ok, buf = cv2.imencode('.png', image_bgr)
    if not ok:
        raise RuntimeError('Failed to encode PNG output')
    return buf.tobytes()


def encode_jpeg(image_bgr: np.ndarray, quality: int = 92) -> bytes:
    ok, buf = cv2.imencode('.jpg', image_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), int(quality)])
    if not ok:
        raise RuntimeError('Failed to encode JPEG output')
    return buf.tobytes()
