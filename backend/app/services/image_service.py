"""Optional server-side image processing fallback using OpenCV/MediaPipe & engine."""
import base64
import math
import time
from typing import Tuple
import cv2
import numpy as np
from app.schemas.eyewear import EyewearDesign
from engine.alpha_blending import composite_layered_eyewear
from engine.eyewear_alignment import CalibrationAnchors, ManualFitOffsets, compute_eyewear_alignment
from engine.face_geometry import compute_facial_geometry, normalized_to_pixel
from engine.head_pose import estimate_head_pose_pnp
from engine.image_processing import decode_image_safe, encode_png
from engine.svg_rasterizer import rasterize_design_layers

try:
    import mediapipe as mp  # type: ignore
    HAS_MEDIAPIPE = True
except Exception:
    mp = None
    HAS_MEDIAPIPE = False


def _rasterize_design_layers(design: EyewearDesign, frame_color: str, lens_style: str) -> Tuple[np.ndarray, np.ndarray]:
    """Build separated 1000x440 BGRA frame & lens masks using catalog Bézier SVG paths."""
    return rasterize_design_layers(
        design.model_dump(),
        frame_color=frame_color or design.defaultColor,
        lens_style=lens_style or design.defaultLensTint,
    )


def _detect_haar_quad(image_bgr: np.ndarray, design: EyewearDesign, scale: float):
    """Fallback OpenCV Haar detector returning perspective quads when MediaPipe isn't installed."""
    gray = cv2.equalizeHist(cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY))
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye_tree_eyeglasses.xml')
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48))

    quads = []
    for x, y, w, h in faces:
        roi = gray[y + int(h * 0.16):y + int(h * 0.62), x:x + w]
        eyes = eye_cascade.detectMultiScale(roi, scaleFactor=1.1, minNeighbors=4, minSize=(max(12, w // 12), max(12, h // 12)))
        centers = [(x + ex + ew / 2.0, y + int(h * 0.16) + ey + eh / 2.0) for ex, ey, ew, eh in eyes]
        left_eye, right_eye = (x + 0.30 * w, y + 0.40 * h), (x + 0.70 * w, y + 0.40 * h)
        best_score = float('inf')
        for l_pt in centers:
            for r_pt in centers:
                dx, dy = r_pt[0] - l_pt[0], r_pt[1] - l_pt[1]
                if 0.22 * w <= dx <= 0.72 * w and abs(dy) <= 0.20 * h and l_pt[0] < x + 0.58 * w and r_pt[0] > x + 0.42 * w:
                    score = abs(dx - 0.46 * w) / w + abs(dy) / h
                    if score < best_score:
                        best_score = score
                        left_eye, right_eye = l_pt, r_pt

        eye_span = max(1.0, math.hypot(right_eye[0] - left_eye[0], right_eye[1] - left_eye[1]))
        asset_span = max(1.0, design.rightLensCenter[0] - design.leftLensCenter[0])
        s = (eye_span / asset_span) * design.recommendedScale * scale
        gw = design.frameWidth * s
        gh = design.frameHeight * s
        cx = (left_eye[0] + right_eye[0]) * 0.5
        cy = (left_eye[1] + right_eye[1]) * 0.5 + design.verticalOffsetRatio * gh
        ang = math.atan2(right_eye[1] - left_eye[1], right_eye[0] - left_eye[0])
        ca, sa = math.cos(ang), math.sin(ang)
        local = np.array([[-gw * 0.5, -gh * 0.5], [gw * 0.5, -gh * 0.5], [gw * 0.5, gh * 0.5], [-gw * 0.5, gh * 0.5]], dtype=np.float32)
        rot = np.array([[ca, -sa], [sa, ca]], dtype=np.float32)
        quads.append((local @ rot.T) + np.array([[cx, cy]], dtype=np.float32))
    return quads


def process_uploaded_image(
    raw_bytes: bytes,
    design: EyewearDesign,
    scale: float = 1.0,
    lens_opacity: float = 0.82,
    frame_color: str = '',
    lens_style: str = '',
):
    t0 = time.perf_counter()
    image_bgr = decode_image_safe(raw_bytes)
    h, w = image_bgr.shape[:2]

    f_col = frame_color or design.defaultColor
    l_sty = lens_style or design.defaultLensTint
    frame_bgra, lens_bgra = _rasterize_design_layers(design, f_col, l_sty)

    quads = []
    engine_name = 'opencv_haar_fallback'

    if HAS_MEDIAPIPE and hasattr(mp, 'solutions') and hasattr(mp.solutions, 'face_mesh'):
        rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
        with mp.solutions.face_mesh.FaceMesh(
            static_image_mode=True,
            max_num_faces=3,
            refine_landmarks=True,
            min_detection_confidence=0.5,
        ) as mesh:
            res = mesh.process(rgb)
            if res.multi_face_landmarks:
                engine_name = 'mediapipe_facemesh'
                anchors = CalibrationAnchors(
                    asset_width=float(design.frameWidth),
                    asset_height=float(design.frameHeight),
                    left_lens_center=design.leftLensCenter,
                    right_lens_center=design.rightLensCenter,
                    nose_bridge_anchor=design.noseBridgeAnchor,
                    recommended_scale=design.recommendedScale,
                    vertical_offset_ratio=design.verticalOffsetRatio,
                    max_safe_yaw_deg=design.maxSafeYawDeg,
                    max_safe_pitch_deg=design.maxSafePitchDeg,
                )
                offsets = ManualFitOffsets(scale=scale, lens_opacity=lens_opacity)
                for lm_list in res.multi_face_landmarks:
                    norm = [(lm.x, lm.y, lm.z) for lm in lm_list.landmark]
                    px = normalized_to_pixel(norm, w, h)
                    geo = compute_facial_geometry(px)
                    pose = estimate_head_pose_pnp(px, w, h)
                    align = compute_eyewear_alignment(geo, pose, anchors, offsets)
                    if align.visibility_alpha > 0.05:
                        quads.append(align.perspective_quad)
    else:
        quads = _detect_haar_quad(image_bgr, design, scale)

    out = image_bgr.copy()
    for quad in quads:
        out = composite_layered_eyewear(
            out,
            frame_bgra,
            lens_bgra,
            quad,
            lens_opacity=lens_opacity,
            frame_opacity=1.0,
        )

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    b64 = base64.b64encode(encode_png(out)).decode('ascii')
    return {
        'eyewearId': design.id,
        'eyewearName': design.name,
        'facesDetected': len(quads),
        'detectionEngine': engine_name,
        'processingMs': round(elapsed_ms, 2),
        'width': w,
        'height': h,
        'imageBase64Png': b64,
    }
