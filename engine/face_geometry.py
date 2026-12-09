"""Facial landmark geometry calculations for 468/478 MediaPipe landmarks."""
from dataclasses import asdict, dataclass
import math
from typing import Iterable, Tuple
import numpy as np

# Canonical MediaPipe Face Landmarker indices (478-point topology).
LANDMARK_INDICES = {
    'forehead': 10,
    'chin': 152,
    'nose_bridge': 168,
    'nose_mid': 6,
    'nose_tip': 1,
    'left_eye_outer': 33,
    'left_eye_inner': 133,
    'right_eye_inner': 362,
    'right_eye_outer': 263,
    'left_iris': 468,
    'right_iris': 473,
    'left_temple': 127,
    'right_temple': 356,
    'left_cheek': 234,
    'right_cheek': 454,
    'left_jaw': 172,
    'right_jaw': 397,
    'left_forehead': 54,
    'right_forehead': 284,
    'left_mouth': 61,
    'right_mouth': 291,
}


@dataclass(frozen=True)
class FacialGeometry:
    interocular_px: float
    face_width_px: float
    face_height_px: float
    forehead_width_px: float
    jaw_width_px: float
    cheekbone_width_px: float
    temple_distance_px: float
    left_eye_center: Tuple[float, float]
    right_eye_center: Tuple[float, float]
    eye_center: Tuple[float, float]
    eye_roll_deg: float
    nose_bridge: Tuple[float, float]
    nose_tip: Tuple[float, float]
    left_temple: Tuple[float, float]
    right_temple: Tuple[float, float]
    symmetry_score: float
    width_to_length_ratio: float
    jaw_to_forehead_ratio: float
    cheek_to_jaw_ratio: float
    face_shape: str

    def to_dict(self):
        return asdict(self)


def _dist(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    return math.hypot(b[0] - a[0], b[1] - a[1])


def _midpoint(a: Tuple[float, float], b: Tuple[float, float]) -> Tuple[float, float]:
    return ((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5)


def normalized_to_pixel(
    landmarks: Iterable[Tuple[float, ...]],
    width: int,
    height: int,
    mirrored: bool = False,
) -> np.ndarray:
    """Convert normalized [0..1] landmarks into pixel coordinates (x, y, z_px)."""
    if width <= 0 or height <= 0:
        raise ValueError('Image dimensions must be positive')
    arr = np.asarray(list(landmarks), dtype=np.float32)
    if arr.ndim != 2 or arr.shape[1] < 2 or len(arr) < 468:
        raise ValueError('Expected at least 468 landmarks with (x, y[, z]) coordinates')
    out = np.empty((len(arr), 3), dtype=np.float32)
    xs = 1.0 - arr[:, 0] if mirrored else arr[:, 0]
    out[:, 0] = xs * float(width)
    out[:, 1] = arr[:, 1] * float(height)
    out[:, 2] = (arr[:, 2] if arr.shape[1] >= 3 else 0.0) * float(width)
    return out


def classify_face_shape(
    width_to_length: float,
    jaw_to_forehead: float,
    cheek_to_jaw: float,
) -> str:
    """Classify approximate facial geometry category purely from structural ratios."""
    if width_to_length < 0.72:
        return 'Oblong'
    if width_to_length >= 0.90:
        return 'Square' if cheek_to_jaw < 1.14 and jaw_to_forehead >= 0.88 else 'Round'
    if jaw_to_forehead <= 0.78:
        return 'Heart'
    if cheek_to_jaw >= 1.24 and jaw_to_forehead <= 0.94:
        return 'Diamond'
    if cheek_to_jaw < 1.12 and jaw_to_forehead >= 0.92:
        return 'Square'
    return 'Oval'


def compute_facial_geometry(pixel_landmarks: np.ndarray) -> FacialGeometry:
    """Calculate key facial geometry metrics from 468/478 pixel-space landmarks."""
    pts = np.asarray(pixel_landmarks, dtype=np.float32)
    if pts.ndim != 2 or len(pts) < 468:
        raise ValueError('Expected pixel landmarks array of shape (>=468, >=2)')

    def pt(key: str) -> Tuple[float, float]:
        idx = LANDMARK_INDICES[key]
        return (float(pts[idx, 0]), float(pts[idx, 1]))

    has_iris = len(pts) >= 478
    left_eye = pt('left_iris') if has_iris else _midpoint(pt('left_eye_outer'), pt('left_eye_inner'))
    right_eye = pt('right_iris') if has_iris else _midpoint(pt('right_eye_inner'), pt('right_eye_outer'))
    if left_eye[0] > right_eye[0]:
        left_eye, right_eye = right_eye, left_eye

    eye_center = _midpoint(left_eye, right_eye)
    interocular = max(1.0, _dist(left_eye, right_eye))
    eye_roll_deg = math.degrees(math.atan2(right_eye[1] - left_eye[1], right_eye[0] - left_eye[0]))

    forehead = pt('forehead')
    chin = pt('chin')
    nose_bridge = pt('nose_bridge')
    nose_tip = pt('nose_tip')
    left_temple = pt('left_temple')
    right_temple = pt('right_temple')
    left_cheek = pt('left_cheek')
    right_cheek = pt('right_cheek')
    left_jaw = pt('left_jaw')
    right_jaw = pt('right_jaw')
    left_forehead = pt('left_forehead')
    right_forehead = pt('right_forehead')

    cheek_width = max(1.0, _dist(left_cheek, right_cheek))
    temple_dist = max(1.0, _dist(left_temple, right_temple))
    forehead_width = max(1.0, _dist(left_forehead, right_forehead))
    jaw_width = max(1.0, _dist(left_jaw, right_jaw))
    face_height = max(1.0, _dist(forehead, chin))
    face_width = max(cheek_width, temple_dist)

    left_half = _dist(nose_bridge, left_cheek)
    right_half = _dist(nose_bridge, right_cheek)
    symmetry = max(0.0, min(1.0, 1.0 - abs(left_half - right_half) / max(1.0, left_half + right_half)))

    width_to_length = face_width / face_height
    jaw_to_forehead = jaw_width / forehead_width
    cheek_to_jaw = cheek_width / jaw_width
    face_shape = classify_face_shape(width_to_length, jaw_to_forehead, cheek_to_jaw)

    return FacialGeometry(
        interocular_px=interocular,
        face_width_px=face_width,
        face_height_px=face_height,
        forehead_width_px=forehead_width,
        jaw_width_px=jaw_width,
        cheekbone_width_px=cheek_width,
        temple_distance_px=temple_dist,
        left_eye_center=left_eye,
        right_eye_center=right_eye,
        eye_center=eye_center,
        eye_roll_deg=eye_roll_deg,
        nose_bridge=nose_bridge,
        nose_tip=nose_tip,
        left_temple=left_temple,
        right_temple=right_temple,
        symmetry_score=symmetry,
        width_to_length_ratio=width_to_length,
        jaw_to_forehead_ratio=jaw_to_forehead,
        cheek_to_jaw_ratio=cheek_to_jaw,
        face_shape=face_shape,
    )
