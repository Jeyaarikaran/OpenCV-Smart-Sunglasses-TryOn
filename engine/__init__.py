"""OCTO VISION V3.0 shared Python computer vision & AR rendering engine."""
from .alpha_blending import composite_bgra_perspective, composite_layered_eyewear
from .eyewear_alignment import (
    AlignmentTransform,
    CalibrationAnchors,
    ManualFitOffsets,
    compute_eyewear_alignment,
)
from .face_geometry import FacialGeometry, classify_face_shape, compute_facial_geometry, normalized_to_pixel
from .head_pose import HeadPose, estimate_head_pose_pnp, pose_from_transformation_matrix
from .image_processing import decode_image_safe, encode_jpeg, encode_png, validate_upload_bytes
from .motion_smoothing import OneEuroFilter, PoseAndFitStabilizer, TrackingLifecycle, TrackingStateMachine

__all__ = [
    'AlignmentTransform',
    'CalibrationAnchors',
    'FacialGeometry',
    'HeadPose',
    'ManualFitOffsets',
    'OneEuroFilter',
    'PoseAndFitStabilizer',
    'TrackingLifecycle',
    'TrackingStateMachine',
    'classify_face_shape',
    'composite_bgra_perspective',
    'composite_layered_eyewear',
    'compute_eyewear_alignment',
    'compute_facial_geometry',
    'decode_image_safe',
    'encode_jpeg',
    'encode_png',
    'estimate_head_pose_pnp',
    'normalized_to_pixel',
    'pose_from_transformation_matrix',
    'validate_upload_bytes',
]
