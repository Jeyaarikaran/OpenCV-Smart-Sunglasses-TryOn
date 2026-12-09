"""Face detection, eye alignment, temporal tracking, and procedural sunglasses."""
from functools import lru_cache
import math
import cv2
import numpy as np

STYLES = ('Classic', 'Aviator', 'Round', 'Neon')

_SCALE = 2
_CANVAS_W = 360
_CANVAS_H = 160


@lru_cache(maxsize=2)
def _cascade(filename):
    classifier = cv2.CascadeClassifier(cv2.data.haarcascades + filename)
    if classifier.empty():
        raise RuntimeError(f'Could not load OpenCV cascade: {filename}')
    return classifier


def _chaikin_smooth(points, iterations=3):
    """Subdivide a closed polygon into a smooth curve using Chaikin's algorithm."""
    pts = np.asarray(points, dtype=np.float32)
    for _ in range(iterations):
        nxt = np.roll(pts, -1, axis=0)
        q = 0.75 * pts + 0.25 * nxt
        r = 0.25 * pts + 0.75 * nxt
        pts = np.empty((len(pts) * 2, 2), dtype=np.float32)
        pts[0::2] = q
        pts[1::2] = r
    return np.round(pts).astype(np.int32)


def _lens_polygon(style, side):
    """Return smooth 2x-resolution lens contour around origin; side is -1 (left) or +1 (right)."""
    if style == 'Classic':
        ctrl = [
            (-136, -68), (-40, -76), (82, -68), (118, -50),
            (116, 12), (90, 58), (20, 74), (-64, 70),
            (-116, 44), (-134, -12),
        ]
    elif style == 'Aviator':
        ctrl = [
            (-128, -68), (-10, -80), (96, -72), (118, -42),
            (112, 24), (74, 80), (6, 94), (-68, 80),
            (-116, 36), (-132, -24),
        ]
    elif style == 'Round':
        angles = np.linspace(0, 2 * np.pi, 16, endpoint=False)
        pts = np.column_stack((108 * np.cos(angles), 98 * np.sin(angles)))
        pts[:, 1] += np.where(pts[:, 1] < 0, 4, 0)
        ctrl = pts.tolist()
    else:  # Neon wrap-around sport/cyber profile
        ctrl = [
            (-140, -56), (-20, -72), (104, -64), (122, -38),
            (114, 18), (74, 58), (-20, 62), (-102, 48),
            (-134, 14),
        ]
    pts = _chaikin_smooth(ctrl, iterations=3)
    if side > 0:
        pts[:, 0] = -pts[:, 0]
    cx = 200 if side < 0 else 520
    cy = 160
    pts[:, 0] += cx
    pts[:, 1] += cy
    return pts


def _fill_gradient_lens(canvas, pts, top_bgra, bot_bgra, sheen_alpha=58):
    """Fill a lens polygon with a vertical tint gradient and diagonal glass sheen."""
    h, w = canvas.shape[:2]
    mask = np.zeros((h, w), dtype=np.uint8)
    cv2.fillPoly(mask, [pts], 255, cv2.LINE_AA)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return
    y0, y1 = int(ys.min()), int(ys.max())
    span = max(1, y1 - y0)
    t = ((ys - y0) / span)[:, None]
    top = np.asarray(top_bgra, dtype=np.float32)
    bot = np.asarray(bot_bgra, dtype=np.float32)
    grad = top * (1.0 - t) + bot * t

    # Subtle diagonal specular reflection band across the lens surface.
    x0, x1 = int(xs.min()), int(xs.max())
    diag = ((xs - x0) / max(1, x1 - x0)) * 0.65 + ((ys - y0) / span) * 0.85
    band1 = np.exp(-((diag - 0.52) / 0.11) ** 2)
    band2 = 0.55 * np.exp(-((diag - 0.84) / 0.06) ** 2)
    sheen = np.clip(band1 + band2, 0.0, 1.0)[:, None] * sheen_alpha

    grad[:, :3] = np.clip(grad[:, :3] + sheen * 2.2, 0, 255)
    grad[:, 3] = np.clip(grad[:, 3] + sheen[:, 0] * 0.25, 0, 255)

    cov = (mask[ys, xs].astype(np.float32) / 255.0)[:, None]
    dst = canvas[ys, xs].astype(np.float32)
    src_a = (grad[:, 3:4] / 255.0) * cov
    dst_a = dst[:, 3:4] / 255.0
    out_a = src_a + dst_a * (1.0 - src_a)
    safe_a = np.maximum(out_a, 1e-6)
    out_rgb = (grad[:, :3] * src_a + dst[:, :3] * dst_a * (1.0 - src_a)) / safe_a
    canvas[ys, xs, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
    canvas[ys, xs, 3] = np.clip(out_a[:, 0] * 255.0, 0, 255).astype(np.uint8)


def _downsample_premult(hi_res):
    """Premultiply alpha, downsample 2x to 360x160 with INTER_AREA, and un-premultiply."""
    alpha = hi_res[:, :, 3:4].astype(np.float32) / 255.0
    premult = np.concatenate((hi_res[:, :, :3].astype(np.float32) * alpha, alpha), axis=2)
    small = cv2.resize(premult, (_CANVAS_W, _CANVAS_H), interpolation=cv2.INTER_AREA)
    a_out = small[:, :, 3:4]
    rgb_out = np.where(a_out > 1e-4, small[:, :, :3] / np.maximum(a_out, 1e-4), 0.0)
    out = np.empty((_CANVAS_H, _CANVAS_W, 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb_out, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(a_out[:, :, 0] * 255.0, 0, 255).astype(np.uint8)
    out[0, 0] = (0, 0, 0, 0)
    return out


@lru_cache(maxsize=8)
def make_style(style):
    """Return a 360x160 BGRA overlay; lens centers at (100,80), (260,80)."""
    configs = {
        'Classic': {
            'top': (26, 22, 20, 228),
            'bot': (54, 48, 44, 175),
            'frame': (22, 22, 26, 255),
            'accent': (175, 180, 190, 255),
            'rim': 15,
            'sheen': 54,
            'double_bridge': False,
        },
        'Aviator': {
            'top': (46, 72, 48, 212),
            'bot': (68, 108, 128, 145),
            'frame': (78, 184, 222, 255),
            'accent': (170, 230, 250, 255),
            'rim': 8,
            'sheen': 62,
            'double_bridge': True,
        },
        'Round': {
            'top': (56, 36, 76, 218),
            'bot': (82, 72, 130, 158),
            'frame': (36, 52, 92, 255),
            'accent': (120, 185, 225, 255),
            'rim': 12,
            'sheen': 56,
            'double_bridge': False,
        },
        'Neon': {
            'top': (165, 38, 135, 218),
            'bot': (195, 155, 38, 172),
            'frame': (240, 82, 250, 255),
            'accent': (255, 225, 110, 255),
            'rim': 13,
            'sheen': 72,
            'double_bridge': True,
        },
    }
    if style not in configs:
        raise ValueError(f'Unknown style: {style}')
    cfg = configs[style]

    hi_w, hi_h = _CANVAS_W * _SCALE, _CANVAS_H * _SCALE
    canvas = np.zeros((hi_h, hi_w, 4), dtype=np.uint8)
    left_pts = _lens_polygon(style, -1)
    right_pts = _lens_polygon(style, +1)

    # Soft drop shadow behind lenses and bridge for depth against skin.
    shadow = np.zeros((hi_h, hi_w), dtype=np.uint8)
    cv2.fillPoly(shadow, [left_pts + [0, 12]], 95)
    cv2.fillPoly(shadow, [right_pts + [0, 12]], 95)
    shadow = cv2.GaussianBlur(shadow, (21, 21), 0)
    canvas[:, :, 3] = np.maximum(canvas[:, :, 3], shadow)

    # Temple arms attached seamlessly to the outer-upper rim of each lens.
    frame = cfg['frame']
    accent = cfg['accent']
    arm_thick = max(8, cfg['rim'] - 2)
    upper_l = left_pts[left_pts[:, 1] <= 155]
    upper_r = right_pts[right_pts[:, 1] <= 155]
    l_hinge = tuple(upper_l[np.argmin(upper_l[:, 0])].tolist())
    r_hinge = tuple(upper_r[np.argmax(upper_r[:, 0])].tolist())
    cv2.line(canvas, (26, l_hinge[1] + 10), (l_hinge[0] + 4, l_hinge[1]), frame, arm_thick, cv2.LINE_AA)
    cv2.line(canvas, (694, r_hinge[1] + 10), (r_hinge[0] - 4, r_hinge[1]), frame, arm_thick, cv2.LINE_AA)

    # Nose bridge and optional brow bar spanning directly between inner rims.
    inner_l_x = int(left_pts[:, 0].max())
    inner_r_x = int(right_pts[:, 0].min())
    bridge_rx = max(24, (inner_r_x - inner_l_x) // 2 + 8)
    bridge_y = 136 if style != 'Neon' else 130
    cv2.ellipse(canvas, (360, bridge_y), (bridge_rx, 20), 0, 195, 345, frame, max(7, cfg['rim'] - 3), cv2.LINE_AA)
    if cfg['double_bridge']:
        top_l = upper_l[upper_l[:, 0] > 260]
        top_r = upper_r[upper_r[:, 0] < 460]
        brow_y = int(min(top_l[:, 1].min(), top_r[:, 1].min())) + 6
        cv2.line(canvas, (inner_l_x - 14, brow_y), (inner_r_x + 14, brow_y), frame, max(5, cfg['rim'] - 2), cv2.LINE_AA)

    # Gradient tinted lenses + specular glass sheen.
    _fill_gradient_lens(canvas, left_pts, cfg['top'], cfg['bot'], cfg['sheen'])
    _fill_gradient_lens(canvas, right_pts, cfg['top'], cfg['bot'], cfg['sheen'])

    # Sculpted rims + subtle top highlight + temple hinge pins.
    cv2.polylines(canvas, [left_pts], True, frame, cfg['rim'], cv2.LINE_AA)
    cv2.polylines(canvas, [right_pts], True, frame, cfg['rim'], cv2.LINE_AA)

    top_left = left_pts[left_pts[:, 1] < 130]
    top_right = right_pts[right_pts[:, 1] < 130]
    if len(top_left) > 2:
        cv2.polylines(canvas, [top_left], False, accent, 2, cv2.LINE_AA)
    if len(top_right) > 2:
        cv2.polylines(canvas, [top_right], False, accent, 2, cv2.LINE_AA)

    if style in ('Classic', 'Round'):
        cv2.circle(canvas, (l_hinge[0] + 4, l_hinge[1]), 4, accent, -1, cv2.LINE_AA)
        cv2.circle(canvas, (r_hinge[0] - 4, r_hinge[1]), 4, accent, -1, cv2.LINE_AA)

    return _downsample_premult(canvas)


def detect_faces(image):
    gray = cv2.equalizeHist(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY))
    faces = _cascade('haarcascade_frontalface_default.xml').detectMultiScale(
        gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40)
    )
    return gray, faces


def eye_positions(gray, face):
    """Choose a plausible pair of eyes, otherwise use face-relative estimates."""
    x, y, w, h = map(int, face)
    y_top = y + int(h * 0.16)
    y_bot = y + int(h * 0.62)
    roi = gray[y_top:y_bot, x:x + w]
    detected = _cascade('haarcascade_eye_tree_eyeglasses.xml').detectMultiScale(
        roi, scaleFactor=1.1, minNeighbors=4, minSize=(max(12, w // 12), max(12, h // 12))
    )
    centers = [(x + ex + ew / 2, y_top + ey + eh / 2) for ex, ey, ew, eh in detected]
    best = None
    for left in centers:
        for right in centers:
            dx, dy = right[0] - left[0], right[1] - left[1]
            if not (0.22 * w <= dx <= 0.72 * w and abs(dy) <= 0.20 * h):
                continue
            if left[0] >= x + 0.58 * w or right[0] <= x + 0.42 * w:
                continue
            mid_y_err = abs((left[1] + right[1]) / 2 - (y + 0.39 * h)) / h
            score = abs(dx - 0.46 * w) / w + 1.2 * abs(dy) / h + abs((left[0] + right[0]) / 2 - (x + w / 2)) / w + mid_y_err
            if best is None or score < best[0]:
                best = (score, left, right)
    if best is not None:
        return best[1], best[2], True
    return (x + 0.30 * w, y + 0.40 * h), (x + 0.70 * w, y + 0.40 * h), False


def composite_glasses(image, overlay, left, right, size=1.0, opacity=1.0):
    """Align lens centers with eyes and alpha-blend; returns a new BGR image."""
    if not 0.5 <= size <= 1.5 or not 0 <= opacity <= 1:
        raise ValueError('size must be 0.5–1.5 and opacity 0–1')
    dx, dy = right[0] - left[0], right[1] - left[1]
    distance = math.hypot(dx, dy)
    if distance < 1 or opacity == 0:
        return image.copy()
    s = distance / 160.0 * size
    angle = math.atan2(dy, dx)
    a, b = s * math.cos(angle), s * math.sin(angle)
    cx, cy = (left[0] + right[0]) / 2, (left[1] + right[1]) / 2
    matrix = np.array([[a, -b, cx - a * 180 + b * 80], [b, a, cy - b * 180 - a * 80]], np.float32)
    # Premultiply before interpolation to avoid dark halos at transparent edges.
    alpha = overlay[:, :, 3:4].astype(np.float32) / 255
    premult = np.concatenate((overlay[:, :, :3].astype(np.float32) * alpha, alpha), axis=2)
    h, w = image.shape[:2]
    warped = cv2.warpAffine(
        premult, matrix, (w, h), flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0),
    )
    out = image.astype(np.float32) * (1 - warped[:, :, 3:4] * opacity) + warped[:, :, :3] * opacity
    return np.clip(out, 0, 255).astype(np.uint8)


def _validate_image(image):
    if image is None or image.ndim != 3 or image.shape[2] != 3 or image.dtype != np.uint8:
        raise ValueError('Expected a nonempty uint8 BGR image with three channels')
    if image.size == 0:
        raise ValueError('Image is empty')


def _draw_guides(canvas, detections):
    """Draw subtle face bounding boxes and eye alignment markers."""
    for item in detections:
        x, y, w, h = [int(round(v)) for v in item['face']]
        lx, ly = int(round(item['left'][0])), int(round(item['left'][1]))
        rx, ry = int(round(item['right'][0])), int(round(item['right'][1]))
        color = (80, 230, 140) if item['found'] else (70, 195, 255)
        cv2.rectangle(canvas, (x, y), (x + w, y + h), color, 1, cv2.LINE_AA)
        cv2.circle(canvas, (lx, ly), 4, color, -1, cv2.LINE_AA)
        cv2.circle(canvas, (rx, ry), 4, color, -1, cv2.LINE_AA)
        cv2.line(canvas, (lx, ly), (rx, ry), color, 1, cv2.LINE_AA)


def apply_sunglasses(image, style='Classic', size=1.0, opacity=1.0, show_guides=False):
    _validate_image(image)
    overlay = make_style(style)
    gray, faces = detect_faces(image)
    result = image.copy()
    aligned = 0
    detections = []
    for face in faces:
        left, right, found = eye_positions(gray, face)
        result = composite_glasses(result, overlay, left, right, size, opacity)
        aligned += int(found)
        detections.append({'face': face, 'left': left, 'right': right, 'found': found})
    if show_guides and detections:
        _draw_guides(result, detections)
    return result, {'faces': len(faces), 'eye_aligned': aligned, 'estimated': len(faces) - aligned}


class SunglassesTracker:
    """Real-time video tracker with downscaled detection, EMA smoothing, and flicker hold."""

    def __init__(self, smoothing=0.45, hold_frames=4, detect_width=480):
        self.smoothing = smoothing
        self.hold_frames = hold_frames
        self.detect_width = detect_width
        self._tracks = []
        self._frame_shape = None

    def reset(self):
        self._tracks = []
        self._frame_shape = None

    def process(self, frame, style='Classic', size=1.0, opacity=1.0, show_guides=False):
        _validate_image(frame)
        if self._frame_shape != frame.shape[:2]:
            self.reset()
            self._frame_shape = frame.shape[:2]

        h, w = frame.shape[:2]
        scale = min(1.0, self.detect_width / max(1, w))
        small = cv2.resize(frame, (max(1, round(w * scale)), max(1, round(h * scale))), interpolation=cv2.INTER_AREA) if scale < 1.0 else frame
        gray, faces = detect_faces(small)

        raw = []
        inv = 1.0 / scale
        for face in faces:
            left_s, right_s, found = eye_positions(gray, face)
            fx, fy, fw, fh = [v * inv for v in face]
            raw.append({
                'face': (fx, fy, fw, fh),
                'left': (left_s[0] * inv, left_s[1] * inv),
                'right': (right_s[0] * inv, right_s[1] * inv),
                'found': found,
                'center': (fx + fw * 0.5, fy + fh * 0.5),
            })

        matched = set()
        updated = []
        for det in raw:
            best_idx, best_dist = None, float('inf')
            max_match_dist = max(40.0, det['face'][2] * 0.65)
            for idx, tr in enumerate(self._tracks):
                if idx in matched:
                    continue
                dist = math.hypot(det['center'][0] - tr['center'][0], det['center'][1] - tr['center'][1])
                if dist < max_match_dist and dist < best_dist:
                    best_idx, best_dist = idx, dist
            if best_idx is not None:
                matched.add(best_idx)
                prev = self._tracks[best_idx]
                a = self.smoothing
                # Dampen jitter when eyes fall back to face-only estimates.
                if not det['found'] and prev['found']:
                    a = min(a, 0.25)
                sm_left = (prev['left'][0] * (1 - a) + det['left'][0] * a, prev['left'][1] * (1 - a) + det['left'][1] * a)
                sm_right = (prev['right'][0] * (1 - a) + det['right'][0] * a, prev['right'][1] * (1 - a) + det['right'][1] * a)
                sm_face = tuple(prev['face'][i] * (1 - a) + det['face'][i] * a for i in range(4))
                updated.append({
                    'face': sm_face,
                    'left': sm_left,
                    'right': sm_right,
                    'found': det['found'],
                    'center': (sm_face[0] + sm_face[2] * 0.5, sm_face[1] + sm_face[3] * 0.5),
                    'missed': 0,
                })
            else:
                updated.append({**det, 'missed': 0})

        for idx, tr in enumerate(self._tracks):
            if idx not in matched and tr['missed'] + 1 <= self.hold_frames:
                updated.append({**tr, 'missed': tr['missed'] + 1})

        self._tracks = updated
        overlay = make_style(style)
        result = frame.copy()
        aligned = 0
        for tr in self._tracks:
            result = composite_glasses(result, overlay, tr['left'], tr['right'], size, opacity)
            aligned += int(tr['found'])
        if show_guides and self._tracks:
            _draw_guides(result, self._tracks)
        return result, {
            'faces': len(self._tracks),
            'eye_aligned': aligned,
            'estimated': len(self._tracks) - aligned,
        }

