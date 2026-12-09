"""Premultiplied perspective alpha compositing with separated frame/lens layers."""
import cv2
import numpy as np


def composite_bgra_perspective(
    background_bgr: np.ndarray,
    overlay_bgra: np.ndarray,
    dst_quad: np.ndarray,
    opacity: float = 1.0,
) -> np.ndarray:
    """Warp a BGRA asset onto background_bgr using dst_quad (TL, TR, BR, BL) without haloing."""
    if background_bgr is None or background_bgr.ndim != 3 or background_bgr.shape[2] != 3:
        raise ValueError('background_bgr must be a 3-channel BGR image')
    if overlay_bgra is None or overlay_bgra.ndim != 3 or overlay_bgra.shape[2] != 4:
        raise ValueError('overlay_bgra must be a 4-channel BGRA image')
    if opacity <= 0.0:
        return background_bgr.copy()
    opacity = float(min(1.0, max(0.0, opacity)))

    oh, ow = overlay_bgra.shape[:2]
    src_quad = np.array(
        [[0.0, 0.0], [ow - 1.0, 0.0], [ow - 1.0, oh - 1.0], [0.0, oh - 1.0]],
        dtype=np.float32,
    )
    dst = np.asarray(dst_quad, dtype=np.float32)
    if dst.shape != (4, 2):
        raise ValueError('dst_quad must have shape (4, 2)')

    h_mat = cv2.getPerspectiveTransform(src_quad, dst)
    alpha = overlay_bgra[:, :, 3:4].astype(np.float32) / 255.0
    premult = np.concatenate((overlay_bgra[:, :, :3].astype(np.float32) * alpha, alpha), axis=2)
    bh, bw = background_bgr.shape[:2]
    warped = cv2.warpPerspective(
        premult,
        h_mat,
        (bw, bh),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0.0, 0.0, 0.0, 0.0),
    )
    a_eff = np.clip(warped[:, :, 3:4] * opacity, 0.0, 1.0)
    out = background_bgr.astype(np.float32) * (1.0 - a_eff) + warped[:, :, :3] * opacity
    return np.clip(out, 0.0, 255.0).astype(np.uint8)


def composite_layered_eyewear(
    background_bgr: np.ndarray,
    frame_bgra: np.ndarray,
    lens_bgra: np.ndarray,
    dst_quad: np.ndarray,
    lens_opacity: float = 0.82,
    frame_opacity: float = 1.0,
    shadow_opacity: float = 0.22,
) -> np.ndarray:
    """Composite contact shadow, lens layer, and frame layer independently."""
    result = background_bgr.copy()
    if shadow_opacity > 0.0:
        shadow_quad = np.asarray(dst_quad, dtype=np.float32).copy()
        span_y = max(4.0, float(np.linalg.norm(shadow_quad[3] - shadow_quad[0])))
        shadow_quad[:, 1] += span_y * 0.045
        shadow_layer = np.zeros_like(frame_bgra)
        shadow_layer[:, :, 3] = np.maximum(frame_bgra[:, :, 3], (lens_bgra[:, :, 3] * 0.55).astype(np.uint8))
        result = composite_bgra_perspective(result, shadow_layer, shadow_quad, opacity=shadow_opacity * frame_opacity)

    result = composite_bgra_perspective(result, lens_bgra, dst_quad, opacity=lens_opacity * frame_opacity)
    result = composite_bgra_perspective(result, frame_bgra, dst_quad, opacity=frame_opacity)
    return result
