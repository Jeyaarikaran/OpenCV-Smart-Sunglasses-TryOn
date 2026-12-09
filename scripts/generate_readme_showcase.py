"""Generate docs/showcase/demo-before.jpg and docs/showcase/demo-after.png for README.md."""
import argparse
import json
import math
from pathlib import Path
import shutil
import sys
import cv2
import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from engine.alpha_blending import composite_layered_eyewear
from engine.svg_rasterizer import rasterize_design_layers

DEFAULT_SOURCE = Path(
    r'C:\Users\admin\.gemini\antigravity\brain\d1836d60-eeef-4e84-a9a4-7203675f0197\.user_uploaded\media_1796828067522_1688ea2c.jpg'
)
CATALOG_PATH = REPO_ROOT / 'backend' / 'app' / 'data' / 'eyewear_catalog.json'
SHOWCASE_DIR = REPO_ROOT / 'docs' / 'showcase'


def _detect_eyes(image_bgr: np.ndarray, design: dict):
    gray = cv2.equalizeHist(cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY))
    face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye_tree_eyeglasses.xml')
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(48, 48))

    if len(faces) == 0:
        raise RuntimeError('No frontal face detected in showcase portrait.')

    x, y, w, h = map(int, max(faces, key=lambda f: f[2] * f[3]))
    y_top = y + int(h * 0.16)
    roi = gray[y_top:y + int(h * 0.62), x:x + w]
    eyes = eye_cascade.detectMultiScale(roi, scaleFactor=1.1, minNeighbors=4, minSize=(max(12, w // 12), max(12, h // 12)))
    centers = [(x + ex + ew / 2.0, y_top + ey + eh / 2.0) for ex, ey, ew, eh in eyes]

    left_eye, right_eye = (x + 0.30 * w, y + 0.40 * h), (x + 0.70 * w, y + 0.40 * h)
    best = float('inf')
    for l_pt in centers:
        for r_pt in centers:
            dx, dy = r_pt[0] - l_pt[0], r_pt[1] - l_pt[1]
            if 0.22 * w <= dx <= 0.72 * w and abs(dy) <= 0.20 * h and l_pt[0] < x + 0.58 * w and r_pt[0] > x + 0.42 * w:
                score = abs(dx - 0.46 * w) / w + abs(dy) / h
                if score < best:
                    best = score
                    left_eye, right_eye = l_pt, r_pt

    span = max(1.0, math.hypot(right_eye[0] - left_eye[0], right_eye[1] - left_eye[1]))
    asset_span = max(1.0, design['rightLensCenter'][0] - design['leftLensCenter'][0])
    scale = (span / asset_span) * float(design.get('recommendedScale', 1.0)) * 1.04
    gw = float(design['frameWidth']) * scale
    gh = float(design['frameHeight']) * scale
    cx = (left_eye[0] + right_eye[0]) * 0.5
    cy = (left_eye[1] + right_eye[1]) * 0.5 + float(design.get('verticalOffsetRatio', 0.02)) * gh
    ang = math.atan2(right_eye[1] - left_eye[1], right_eye[0] - left_eye[0])
    ca, sa = math.cos(ang), math.sin(ang)
    local = np.array([[-gw * 0.5, -gh * 0.5], [gw * 0.5, -gh * 0.5], [gw * 0.5, gh * 0.5], [-gw * 0.5, gh * 0.5]], dtype=np.float32)
    rot = np.array([[ca, -sa], [sa, ca]], dtype=np.float32)
    return (local @ rot.T) + np.array([[cx, cy]], dtype=np.float32)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--image', type=Path, default=DEFAULT_SOURCE)
    parser.add_argument('--style', default='01', help='Catalog eyewear ID (01-20), default 01 (Classic Wayfarer)')
    args = parser.parse_args()

    src = args.image
    if not src.exists():
        print(f'Source image not found: {src}', file=sys.stderr)
        return 1

    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    design = next((d for d in catalog if d['id'] == args.style or d['slug'] == args.style), catalog[0])

    SHOWCASE_DIR.mkdir(parents=True, exist_ok=True)
    before_path = SHOWCASE_DIR / 'demo-before.jpg'
    after_path = SHOWCASE_DIR / 'demo-after.png'
    shutil.copy2(src, before_path)

    image_bgr = cv2.imread(str(before_path))
    if image_bgr is None:
        print(f'Failed to decode {before_path}', file=sys.stderr)
        return 1

    frame_bgra, lens_bgra = rasterize_design_layers(design)
    quad = _detect_eyes(image_bgr, design)
    result = composite_layered_eyewear(image_bgr, frame_bgra, lens_bgra, quad, lens_opacity=0.86, frame_opacity=1.0)
    if not cv2.imwrite(str(after_path), result):
        print(f'Failed to write {after_path}', file=sys.stderr)
        return 1

    print(f'Generated README showcase:\n  Before: {before_path}\n  After:  {after_path} ({design["name"]})')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
