"""Asset-calibrated multi-point eyewear fitting and perspective warp math."""
from dataclasses import asdict, dataclass
import math
from typing import Tuple
import numpy as np
from .face_geometry import FacialGeometry
from .head_pose import HeadPose


@dataclass(frozen=True)
class CalibrationAnchors:
    asset_width: float = 1000.0
    asset_height: float = 440.0
    left_lens_center: Tuple[float, float] = (305.0, 220.0)
    right_lens_center: Tuple[float, float] = (695.0, 220.0)
    nose_bridge_anchor: Tuple[float, float] = (500.0, 195.0)
    recommended_scale: float = 1.0
    vertical_offset_ratio: float = 0.02
    max_safe_yaw_deg: float = 38.0
    max_safe_pitch_deg: float = 28.0


@dataclass(frozen=True)
class ManualFitOffsets:
    offset_x: float = 0.0
    offset_y: float = 0.0
    scale: float = 1.0
    rotation_deg: float = 0.0
    lens_opacity: float = 0.82


@dataclass(frozen=True)
class AlignmentTransform:
    center: Tuple[float, float]
    width_px: float
    height_px: float
    scale: float
    roll_deg: float
    yaw_deg: float
    pitch_deg: float
    perspective_quad: np.ndarray
    visibility_alpha: float

    def to_dict(self):
        data = asdict(self)
        data['perspective_quad'] = self.perspective_quad.tolist()
        return data


def compute_eyewear_alignment(
    geometry: FacialGeometry,
    head_pose: HeadPose,
    anchors: CalibrationAnchors = CalibrationAnchors(),
    offsets: ManualFitOffsets = ManualFitOffsets(),
) -> AlignmentTransform:
    """Compute calibrated eyewear placement, perspective quad, and visibility factor."""
    asset_eye_span = max(1.0, math.hypot(
        anchors.right_lens_center[0] - anchors.left_lens_center[0],
        anchors.right_lens_center[1] - anchors.left_lens_center[1],
    ))

    # Compensate yaw foreshortening using cheekbone/temple width as a stable width reference.
    yaw_rad = math.radians(max(-55.0, min(55.0, head_pose.yaw_deg)))
    yaw_cos = max(0.45, math.cos(yaw_rad))
    effective_interocular = max(geometry.interocular_px / yaw_cos, geometry.temple_distance_px * 0.44)

    base_scale = (effective_interocular / asset_eye_span) * anchors.recommended_scale * offsets.scale
    width_px = anchors.asset_width * base_scale
    height_px = anchors.asset_height * base_scale

    # Anchor vertically between eye center and nose bridge, plus asset/manual offsets.
    anchor_x = geometry.eye_center[0] * 0.72 + geometry.nose_bridge[0] * 0.28
    anchor_y = geometry.eye_center[1] * 0.76 + geometry.nose_bridge[1] * 0.24
    pitch_shift_y = math.sin(math.radians(max(-35.0, min(35.0, head_pose.pitch_deg)))) * height_px * 0.14
    cx = anchor_x + offsets.offset_x * geometry.face_width_px * 0.15
    cy = anchor_y + anchors.vertical_offset_ratio * height_px + pitch_shift_y + offsets.offset_y * geometry.face_height_px * 0.15

    roll_deg = geometry.eye_roll_deg + offsets.rotation_deg
    roll_rad = math.radians(roll_deg)

    # Perspective quad corners (TL, TR, BR, BL) with yaw/pitch depth taper.
    hw = width_px * 0.5 * yaw_cos
    hh = height_px * 0.5 * max(0.65, math.cos(math.radians(max(-40.0, min(40.0, head_pose.pitch_deg)))))
    yaw_taper = math.sin(yaw_rad) * 0.14
    pitch_taper = math.sin(math.radians(max(-35.0, min(35.0, head_pose.pitch_deg)))) * 0.10

    local_corners = np.array(
        [
            [-hw * (1.0 - pitch_taper), -hh * (1.0 - yaw_taper)],
            [hw * (1.0 - pitch_taper), -hh * (1.0 + yaw_taper)],
            [hw * (1.0 + pitch_taper), hh * (1.0 + yaw_taper)],
            [-hw * (1.0 + pitch_taper), hh * (1.0 - yaw_taper)],
        ],
        dtype=np.float32,
    )

    cos_r, sin_r = math.cos(roll_rad), math.sin(roll_rad)
    rot_2d = np.array([[cos_r, -sin_r], [sin_r, cos_r]], dtype=np.float32)
    world_corners = (local_corners @ rot_2d.T) + np.array([[cx, cy]], dtype=np.float32)

    # Graceful fade when viewing angles exceed reliable 2D projection limits.
    yaw_excess = max(0.0, abs(head_pose.yaw_deg) - anchors.max_safe_yaw_deg)
    pitch_excess = max(0.0, abs(head_pose.pitch_deg) - anchors.max_safe_pitch_deg)
    vis_yaw = max(0.0, 1.0 - yaw_excess / 15.0)
    vis_pitch = max(0.0, 1.0 - pitch_excess / 12.0)
    visibility = min(vis_yaw, vis_pitch)

    return AlignmentTransform(
        center=(cx, cy),
        width_px=width_px,
        height_px=height_px,
        scale=base_scale,
        roll_deg=roll_deg,
        yaw_deg=head_pose.yaw_deg,
        pitch_deg=head_pose.pitch_deg,
        perspective_quad=world_corners,
        visibility_alpha=visibility,
    )
