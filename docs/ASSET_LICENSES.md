# Asset Licenses & Provenance — OCTO VISION V3.0

## 1. Eyewear Design Assets (20 Designs)

All 20 eyewear designs (`01` Classic Wayfarer through `20` Minimalist Titanium) in `backend/app/data/eyewear_catalog.json` and `frontend/src/data/eyewear_catalog.json` are **original project vector and procedural 3D prototypes** authored specifically for OCTO VISION V3.0.

- **Asset Source**: `OCTO VISION Original Vector Prototype`
- **License**: Project Original (MIT)
- **Format & Pipeline**:
  - Canonical `1000x440` Bézier path contours with separated frame, lens, bridge, brow bar, temple arm, and nose pad layers.
  - Exportable to static SVG front assets (`frontend/public/assets/eyewear/`) and thumbnails (`frontend/public/assets/thumbnails/`) via `scripts/generate_assets.py`.
  - Dynamically extruded into 3D meshes (`THREE.ExtrudeGeometry`) with PBR materials in Mode B (`ThreeEyewearScene.tsx`).
- **Transparency Note**: These assets are original vector/3D-extruded prototypes rather than scraped commercial photographs or studio-scanned `.glb` meshes. External `.glb`/`.gltf` models can be attached per entry via `model3dPath`.

---

## 2. AI Facial Tracking Model & Runtime

| Asset / Runtime | Source | License |
|---|---|---|
| Google MediaPipe `face_landmarker.task` (float16) | Official Google Cloud Storage (`storage.googleapis.com/mediapipe-models/...`) | Apache-2.0 |
| `@mediapipe/tasks-vision` WASM runtime | Official npm / jsDelivr (`@mediapipe/tasks-vision`) | Apache-2.0 |
| OpenCV Haar Cascades (V2.0 legacy & backend fallback) | Bundled with `opencv-python` (`cv2.data.haarcascades`) | Apache-2.0 |
| Inter & Manrope Fonts | Google Fonts (with local system sans-serif fallbacks) | SIL Open Font License 1.1 |
