"""6-DoF Head Pose estimation via facial transformation matrices or OpenCV solvePnP."""
from dataclasses import asdict, dataclass
import math
from typing import Sequence, Tuple
import cv2
import numpy as np
from .face_geometry import LANDMARK_INDICES

# Generic 3D canonical head model points (mm) matching MediaPipe landmark indices.
_MODEL_POINTS_3D = np.array(
    [
        (0.0, 0.0, 0.0),          # Nose tip (1)
        (0.0, -64.0, -14.0),      # Chin (152)
        (-43.0, 32.0, -26.0),     # Left eye outer corner (33)
        (43.0, 32.0, -26.0),      # Right eye outer corner (263)
        (-28.0, -28.0, -22.0),    # Left mouth corner (61)
        (28.0, -28.0, -22.0),     # Right mouth corner (291)
    ],
    dtype=np.float64,
)

_PNP_KEYS = (
    'nose_tip',
    'chin',
    'left_eye_outer',
    'right_eye_outer',
    'left_mouth',
    'right_mouth',
)


@dataclass(frozen=True)
class HeadPose:
    pitch_deg: float
    yaw_deg: float
    roll_deg: float
    translation: Tuple[float, float, float]
    relative_distance: float
    method: str

    def to_dict(self):
        return asdict(self)


def _rotation_matrix_to_euler_deg(rot: np.ndarray) -> Tuple[float, float, float]:
    """Convert 3x3 rotation matrix to (pitch, yaw, roll) in degrees."""
    sy = math.hypot(float(rot[0, 0]), float(rot[1, 0]))
    singular = sy < 1e-6
    if not singular:
        pitch = math.atan2(float(rot[2, 1]), float(rot[2, 2]))
        yaw = math.atan2(-float(rot[2, 0]), sy)
        roll = math.atan2(float(rot[1, 0]), float(rot[0, 0]))
    else:
        pitch = math.atan2(-float(rot[1, 2]), float(rot[1, 1]))
        yaw = math.atan2(-float(rot[2, 0]), sy)
        roll = 0.0
    return (math.degrees(pitch), math.degrees(yaw), math.degrees(roll))


def pose_from_transformation_matrix(matrix_16: Sequence[float]) -> HeadPose:
    """Decompose MediaPipe's column-major 4x4 facial transformation matrix."""
    arr = np.asarray(list(matrix_16), dtype=np.float64)
    if arr.size != 16:
        raise ValueError('Expected 16 values for 4x4 transformation matrix')
    mat = arr.reshape((4, 4), order='F')
    # Normalize upper-left 3x3 basis in case uniform scaling is embedded.
    upper = mat[:3, :3].copy()
    scale = max(1e-6, float(np.linalg.norm(upper[:, 0])))
    rot = upper / scale
    pitch, yaw, roll = _rotation_matrix_to_euler_deg(rot)
    tx, ty, tz = float(mat[0, 3]), float(mat[1, 3]), float(mat[2, 3])
    rel_dist = max(0.1, abs(tz) / 60.0) if tz != 0.0 else 1.0
    return HeadPose(
        pitch_deg=pitch,
        yaw_deg=yaw,
        roll_deg=roll,
        translation=(tx, ty, tz),
        relative_distance=rel_dist,
        method='mediapipe_matrix',
    )


def estimate_head_pose_pnp(pixel_landmarks: np.ndarray, width: int, height: int) -> HeadPose:
    """Estimate 6-DoF head pose from 2D pixel landmarks via calibrated OpenCV solvePnP."""
    pts = np.asarray(pixel_landmarks, dtype=np.float64)
    if pts.ndim != 2 or len(pts) < 468:
        raise ValueError('Expected pixel landmarks array of shape (>=468, >=2)')
    if width <= 0 or height <= 0:
        raise ValueError('Image width and height must be positive')

    image_points = np.array(
        [[pts[LANDMARK_INDICES[k], 0], pts[LANDMARK_INDICES[k], 1]] for k in _PNP_KEYS],
        dtype=np.float64,
    )
    focal = float(max(width, height))
    camera_matrix = np.array(
        [[focal, 0.0, width * 0.5], [0.0, focal, height * 0.5], [0.0, 0.0, 1.0]],
        dtype=np.float64,
    )
    dist_coeffs = np.zeros((4, 1), dtype=np.float64)
    ok, rvec, tvec = cv2.solvePnP(
        _MODEL_POINTS_3D,
        image_points,
        camera_matrix,
        dist_coeffs,
        flags=cv2.SOLVEPNP_ITERATIVE,
    )
    if not ok:
        return HeadPose(0.0, 0.0, 0.0, (0.0, 0.0, 1.0), 1.0, 'fallback')

    rot, _ = cv2.Rodrigues(rvec)
    pitch, yaw, roll = _rotation_matrix_to_euler_deg(rot)
    tx, ty, tz = float(tvec[0, 0]), float(tvec[1, 0]), float(tvec[2, 0])
    rel_dist = max(0.15, abs(tz) / 500.0)
    return HeadPose(
        pitch_deg=pitch,
        yaw_deg=yaw,
        roll_deg=roll,
        translation=(tx, ty, tz),
        relative_distance=rel_dist,
        method='opencv_solvepnp',
    )
