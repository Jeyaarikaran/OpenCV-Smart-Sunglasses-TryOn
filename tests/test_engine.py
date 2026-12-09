"""Unit tests for the shared Python CV & AR engine (`engine/`)."""
import io
import math
import numpy as np
import pytest
from PIL import Image

from engine.alpha_blending import composite_bgra_perspective, composite_layered_eyewear
from engine.eyewear_alignment import CalibrationAnchors, ManualFitOffsets, compute_eyewear_alignment
from engine.face_geometry import LANDMARK_INDICES, classify_face_shape, compute_facial_geometry, normalized_to_pixel
from engine.head_pose import estimate_head_pose_pnp, pose_from_transformation_matrix
from engine.image_processing import decode_image_safe, encode_png, validate_upload_bytes
from engine.motion_smoothing import OneEuroFilter, PoseAndFitStabilizer, StabilizedSample, TrackingLifecycle, TrackingStateMachine


def _make_synthetic_478_landmarks(cx: float = 0.5, cy: float = 0.45, scale: float = 1.0):
    pts = np.zeros((478, 3), dtype=np.float32)
    pts[:, 0] = cx
    pts[:, 1] = cy
    pts[LANDMARK_INDICES['forehead']] = [cx, cy - 0.24 * scale, 0.0]
    pts[LANDMARK_INDICES['chin']] = [cx, cy + 0.28 * scale, 0.0]
    pts[LANDMARK_INDICES['left_forehead']] = [cx - 0.14 * scale, cy - 0.16 * scale, 0.02]
    pts[LANDMARK_INDICES['right_forehead']] = [cx + 0.14 * scale, cy - 0.16 * scale, 0.02]
    pts[LANDMARK_INDICES['left_cheek']] = [cx - 0.18 * scale, cy + 0.02 * scale, 0.04]
    pts[LANDMARK_INDICES['right_cheek']] = [cx + 0.18 * scale, cy + 0.02 * scale, 0.04]
    pts[LANDMARK_INDICES['left_temple']] = [cx - 0.19 * scale, cy - 0.06 * scale, 0.05]
    pts[LANDMARK_INDICES['right_temple']] = [cx + 0.19 * scale, cy - 0.06 * scale, 0.05]
    pts[LANDMARK_INDICES['left_jaw']] = [cx - 0.13 * scale, cy + 0.16 * scale, 0.04]
    pts[LANDMARK_INDICES['right_jaw']] = [cx + 0.13 * scale, cy + 0.16 * scale, 0.04]
    pts[LANDMARK_INDICES['left_iris']] = [cx - 0.08 * scale, cy - 0.05 * scale, -0.02]
    pts[LANDMARK_INDICES['right_iris']] = [cx + 0.08 * scale, cy - 0.05 * scale, -0.02]
    pts[LANDMARK_INDICES['left_eye_outer']] = [cx - 0.11 * scale, cy - 0.05 * scale, 0.0]
    pts[LANDMARK_INDICES['left_eye_inner']] = [cx - 0.05 * scale, cy - 0.05 * scale, 0.0]
    pts[LANDMARK_INDICES['right_eye_inner']] = [cx + 0.05 * scale, cy - 0.05 * scale, 0.0]
    pts[LANDMARK_INDICES['right_eye_outer']] = [cx + 0.11 * scale, cy - 0.05 * scale, 0.0]
    pts[LANDMARK_INDICES['nose_bridge']] = [cx, cy - 0.05 * scale, -0.04]
    pts[LANDMARK_INDICES['nose_tip']] = [cx, cy + 0.04 * scale, -0.08]
    pts[LANDMARK_INDICES['left_mouth']] = [cx - 0.06 * scale, cy + 0.12 * scale, -0.02]
    pts[LANDMARK_INDICES['right_mouth']] = [cx + 0.06 * scale, cy + 0.12 * scale, -0.02]
    return pts


def test_normalized_to_pixel_and_mirroring():
    norm = _make_synthetic_478_landmarks(cx=0.3, cy=0.5)
    px = normalized_to_pixel(norm, width=1000, height=500, mirrored=False)
    px_mirrored = normalized_to_pixel(norm, width=1000, height=500, mirrored=True)

    assert px[LANDMARK_INDICES['nose_tip'], 0] == pytest.approx(300.0)
    assert px[LANDMARK_INDICES['nose_tip'], 1] == pytest.approx(270.0)
    assert px_mirrored[LANDMARK_INDICES['nose_tip'], 0] == pytest.approx(700.0)


def test_facial_geometry_and_shape_classification():
    norm = _make_synthetic_478_landmarks()
    px = normalized_to_pixel(norm, 1000, 1000)
    geo = compute_facial_geometry(px)

    assert geo.interocular_px == pytest.approx(160.0, abs=1.0)
    assert geo.face_width_px == pytest.approx(380.0, abs=1.0)
    assert geo.eye_roll_deg == pytest.approx(0.0, abs=0.5)
    assert geo.symmetry_score == pytest.approx(1.0, abs=0.05)
    assert classify_face_shape(0.66, 0.9, 1.15) == 'Oblong'
    assert classify_face_shape(0.84, 0.72, 1.18) == 'Heart'
    assert classify_face_shape(0.83, 0.90, 1.30) == 'Diamond'


def test_head_pose_matrix_and_pnp():
    identity_col_major = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, -3, -55, 1]
    pose = pose_from_transformation_matrix(identity_col_major)
    assert pose.pitch_deg == pytest.approx(0.0, abs=1e-4)
    assert pose.yaw_deg == pytest.approx(0.0, abs=1e-4)
    assert pose.roll_deg == pytest.approx(0.0, abs=1e-4)

    px = normalized_to_pixel(_make_synthetic_478_landmarks(), 800, 600)
    pnp_pose = estimate_head_pose_pnp(px, 800, 600)
    assert pnp_pose.method == 'opencv_solvepnp'
    assert abs(pnp_pose.yaw_deg) < 25.0


def test_eyewear_alignment_and_extreme_yaw_fade():
    px = normalized_to_pixel(_make_synthetic_478_landmarks(), 1000, 800)
    geo = compute_facial_geometry(px)
    anchors = CalibrationAnchors(max_safe_yaw_deg=35.0)

    frontal_pose = pose_from_transformation_matrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -50, 1])
    aligned = compute_eyewear_alignment(geo, frontal_pose, anchors, ManualFitOffsets())
    assert aligned.visibility_alpha == pytest.approx(1.0)
    assert aligned.perspective_quad.shape == (4, 2)

    yaw_rad = math.radians(52.0)
    extreme_pose = pose_from_transformation_matrix([
        math.cos(yaw_rad), 0, -math.sin(yaw_rad), 0,
        0, 1, 0, 0,
        math.sin(yaw_rad), 0, math.cos(yaw_rad), 0,
        0, 0, -50, 1,
    ])
    faded = compute_eyewear_alignment(geo, extreme_pose, anchors, ManualFitOffsets())
    assert faded.visibility_alpha < 0.25


def test_one_euro_filter_and_lifecycle():
    flt = OneEuroFilter(min_cutoff=1.0, beta=0.02)
    outputs = [flt.filter(100.0 + (10.0 if i % 2 else -10.0), i * 0.033) for i in range(10)]
    assert abs(outputs[-1] - 100.0) < 6.0

    stab = PoseAndFitStabilizer()
    s1 = stab.update(StabilizedSample(100, 100, 80, 0, 0, 0), 0.0)
    s2 = stab.update(StabilizedSample(120, 100, 80, 0, 0, 0), 0.033)
    assert 100.0 < s2.center_x < 120.0
    assert s1.center_x == pytest.approx(100.0)

    sm = TrackingStateMachine(max_grace_frames=2)
    sm.set_ready()
    assert sm.step(True)[0] == TrackingLifecycle.DETECTED
    assert sm.step(True)[0] == TrackingLifecycle.ACTIVE
    s_lost, alpha_lost = sm.step(False)
    assert s_lost == TrackingLifecycle.TEMPORARILY_LOST and 0.0 < alpha_lost < 1.0
    sm.step(False)
    s_search, alpha_zero = sm.step(False)
    assert s_search == TrackingLifecycle.SEARCHING and alpha_zero == 0.0


def test_layered_alpha_compositing_and_clipping():
    bg = np.full((240, 320, 3), 180, dtype=np.uint8)
    frame = np.zeros((100, 200, 4), dtype=np.uint8)
    lens = np.zeros((100, 200, 4), dtype=np.uint8)
    frame[10:20, 20:180] = (30, 30, 220, 255)
    lens[25:80, 30:170] = (180, 80, 40, 200)

    quad = np.array([[60, 70], [260, 70], [260, 170], [60, 170]], dtype=np.float32)
    out = composite_layered_eyewear(bg, frame, lens, quad, lens_opacity=0.25, frame_opacity=1.0)
    assert out.shape == bg.shape
    assert np.all(out[0, 0] == bg[0, 0])
    # Solid frame border remains opaque even when lens_opacity is lowered.
    assert out[85, 160, 2] > out[85, 160, 0]

    # Boundary clipping test when quad extends off-canvas.
    off_quad = np.array([[-50, -20], [80, -20], [80, 40], [-50, 40]], dtype=np.float32)
    clipped = composite_bgra_perspective(bg, frame, off_quad, opacity=1.0)
    assert clipped.shape == bg.shape


def test_image_validation_and_safe_decode():
    with pytest.raises(ValueError):
        validate_upload_bytes(b'')
    with pytest.raises(ValueError):
        validate_upload_bytes(b'not-an-image')

    img = Image.new('RGB', (64, 48), color=(40, 120, 200))
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    raw = buf.getvalue()

    w, h, fmt = validate_upload_bytes(raw)
    assert (w, h, fmt) == (64, 48, 'PNG')
    bgr = decode_image_safe(raw)
    assert bgr.shape == (48, 64, 3)
    assert len(encode_png(bgr)) > 0
