"""Rasterize canonical 1000x440 SVG-path eyewear designs into separated BGRA frame and lens layers."""
import re
from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np

_TOKEN_RE = re.compile(r'[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)')

_FRAME_COLORS_BGR: Dict[str, Tuple[int, int, int]] = {
    'black': (26, 22, 20),
    'gold': (65, 175, 218),
    'silver': (204, 210, 218),
    'brown': (38, 66, 108),
    'white': (236, 238, 242),
    'blue': (175, 105, 38),
    'green': (76, 118, 52),
    'burgundy': (52, 32, 118),
    'rose-gold': (138, 152, 214),
    'transparent': (220, 228, 236),
}

_LENS_GRADIENTS_BGR: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int], int]] = {
    'classic-black': ((20, 18, 16), (48, 44, 42), 224),
    'smoke-gray': ((64, 62, 60), (112, 108, 104), 205),
    'brown': ((30, 52, 88), (62, 98, 148), 210),
    'green': ((42, 74, 40), (74, 118, 68), 210),
    'blue': ((148, 72, 28), (198, 132, 54), 212),
    'yellow': ((34, 148, 198), (72, 212, 245), 182),
    'amber': ((32, 96, 178), (62, 165, 240), 196),
    'purple': ((132, 42, 112), (218, 102, 178), 202),
    'gradient': ((128, 48, 72), (168, 92, 224), 206),
    'mirrored': ((168, 128, 28), (242, 224, 118), 228),
    'clear-fashion': ((205, 212, 220), (240, 244, 248), 90),
}


def sample_svg_path(d: Optional[str], steps: int = 24) -> Tuple[np.ndarray, bool]:
    """Parse SVG M/L/Q/C/Z path data into an (N, 2) float32 polyline and closed flag."""
    if not d:
        return np.zeros((0, 2), dtype=np.float32), False
    tokens = _TOKEN_RE.findall(d)
    pts: List[Tuple[float, float]] = []
    i = 0
    cmd = 'M'
    cx, cy = 0.0, 0.0
    closed = False

    def nxt() -> float:
        nonlocal i
        val = float(tokens[i])
        i += 1
        return val

    while i < len(tokens):
        if tokens[i].isalpha():
            cmd = tokens[i]
            i += 1
            if cmd in ('Z', 'z'):
                closed = True
                continue
        if cmd == 'M':
            cx, cy = nxt(), nxt()
            pts.append((cx, cy))
            cmd = 'L'
        elif cmd == 'L':
            cx, cy = nxt(), nxt()
            pts.append((cx, cy))
        elif cmd == 'Q':
            qx, qy = nxt(), nxt()
            ex, ey = nxt(), nxt()
            t = np.linspace(0.0, 1.0, steps, dtype=np.float32)[1:]
            x = (1 - t) ** 2 * cx + 2 * (1 - t) * t * qx + t ** 2 * ex
            y = (1 - t) ** 2 * cy + 2 * (1 - t) * t * qy + t ** 2 * ey
            pts.extend(zip(x.tolist(), y.tolist()))
            cx, cy = ex, ey
        elif cmd == 'C':
            c1x, c1y = nxt(), nxt()
            c2x, c2y = nxt(), nxt()
            ex, ey = nxt(), nxt()
            t = np.linspace(0.0, 1.0, steps, dtype=np.float32)[1:]
            x = (1 - t) ** 3 * cx + 3 * (1 - t) ** 2 * t * c1x + 3 * (1 - t) * t ** 2 * c2x + t ** 3 * ex
            y = (1 - t) ** 3 * cy + 3 * (1 - t) ** 2 * t * c1y + 3 * (1 - t) * t ** 2 * c2y + t ** 3 * ey
            pts.extend(zip(x.tolist(), y.tolist()))
            cx, cy = ex, ey
        else:
            i += 1

    return np.asarray(pts, dtype=np.float32), closed


def _fill_lens_poly(canvas: np.ndarray, poly: np.ndarray, top_bgr: Tuple[int, int, int], bot_bgr: Tuple[int, int, int], alpha_val: int) -> None:
    if len(poly) < 3:
        return
    h, w = canvas.shape[:2]
    mask = np.zeros((h, w), dtype=np.uint8)
    cv2.fillPoly(mask, [np.round(poly).astype(np.int32)], 255, cv2.LINE_AA)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return

    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    span_y = max(1, y1 - y0)
    span_x = max(1, x1 - x0)
    t = ((ys - y0) / span_y)[:, None]

    top = np.asarray(top_bgr, dtype=np.float32)
    bot = np.asarray(bot_bgr, dtype=np.float32)
    grad = top * (1.0 - t) + bot * t

    diag = ((xs - x0) / span_x) * 0.62 + ((ys - y0) / span_y) * 0.88
    sheen = (
        np.exp(-((diag - 0.50) / 0.10) ** 2)
        + 0.55 * np.exp(-((diag - 0.82) / 0.055) ** 2)
    )[:, None] * 62.0

    rgb = np.clip(grad + sheen * 2.2, 0.0, 255.0)
    a = np.clip((alpha_val + sheen[:, 0] * 0.25) * (mask[ys, xs] / 255.0), 0.0, 255.0)
    canvas[ys, xs, :3] = rgb.astype(np.uint8)
    canvas[ys, xs, 3] = a.astype(np.uint8)


def rasterize_design_layers(
    design_dict: dict,
    frame_color: str = '',
    lens_style: str = '',
) -> Tuple[np.ndarray, np.ndarray]:
    """Render separated 1000x440 BGRA (frame_bgra, lens_bgra) layers from catalog SVG paths."""
    w = int(design_dict.get('frameWidth', 1000))
    h = int(design_dict.get('frameHeight', 440))
    f_col = frame_color or design_dict.get('defaultColor', 'black')
    l_sty = lens_style or design_dict.get('defaultLensTint', 'classic-black')

    f_bgr = _FRAME_COLORS_BGR.get(f_col, (26, 22, 20))
    l_top, l_bot, l_alpha = _LENS_GRADIENTS_BGR.get(l_sty, _LENS_GRADIENTS_BGR['classic-black'])
    thick = max(4, int(round(float(design_dict.get('frameThickness', 18)))))
    rim_style = design_dict.get('rimStyle', 'full')
    frame_alpha = 140 if design_dict.get('materialType') == 'transparent-plastic' else 255

    frame_bgra = np.zeros((h, w, 4), dtype=np.uint8)
    lens_bgra = np.zeros((h, w, 4), dtype=np.uint8)

    left_pts, _ = sample_svg_path(design_dict.get('leftLensPath'))
    right_pts, _ = sample_svg_path(design_dict.get('rightLensPath'))

    _fill_lens_poly(lens_bgra, left_pts, l_top, l_bot, l_alpha)
    if rim_style != 'shield':
        _fill_lens_poly(lens_bgra, right_pts, l_top, l_bot, l_alpha)

    # Temple arms, bridge, and optional brow bar.
    for path_key, line_w in (
        ('templeLeftPath', max(5, thick - 2)),
        ('templeRightPath', max(5, thick - 2)),
        ('bridgePath', max(5, thick - 4)),
        ('browBarPath', max(4, thick - 5)),
    ):
        pts, is_closed = sample_svg_path(design_dict.get(path_key))
        if len(pts) >= 2:
            cv2.polylines(
                frame_bgra,
                [np.round(pts).astype(np.int32)],
                is_closed,
                (*f_bgr, frame_alpha),
                line_w,
                cv2.LINE_AA,
            )

    if design_dict.get('hasNosePads'):
        for px in (456, 544):
            cv2.ellipse(frame_bgra, (px, 212), (8, 15), 0, 0, 360, (226, 232, 240, 150), -1, cv2.LINE_AA)

    if rim_style == 'rimless':
        for pts in (left_pts, right_pts):
            if len(pts) >= 3:
                cv2.polylines(frame_bgra, [np.round(pts).astype(np.int32)], True, (245, 248, 255, 130), 3, cv2.LINE_AA)
    elif rim_style == 'shield':
        if len(left_pts) >= 3:
            cv2.polylines(frame_bgra, [np.round(left_pts).astype(np.int32)], True, (*f_bgr, frame_alpha), thick, cv2.LINE_AA)
    else:
        for pts in (left_pts, right_pts):
            if len(pts) >= 3:
                cv2.polylines(frame_bgra, [np.round(pts).astype(np.int32)], True, (*f_bgr, frame_alpha), thick, cv2.LINE_AA)

    # Subtle top bevel highlight along upper rims.
    if rim_style != 'rimless':
        hi_bgr = tuple(min(255, int(c * 0.65 + 95)) for c in f_bgr)
        for pts in (left_pts, right_pts) if rim_style != 'shield' else (left_pts,):
            upper = pts[pts[:, 1] < 185] if len(pts) else pts
            if len(upper) >= 2:
                cv2.polylines(frame_bgra, [np.round(upper).astype(np.int32)], False, (*hi_bgr, 140), 2, cv2.LINE_AA)

    return frame_bgra, lens_bgra
