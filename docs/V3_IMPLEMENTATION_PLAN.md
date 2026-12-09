# OCTO VISION V3.0 — Implementation Plan

## Goals

Upgrade **Sturdy Octo Disco** into **OCTO VISION V3.0**, a local-first, privacy-preserving AR eyewear try-on studio powered by browser-side Google MediaPipe Face Landmarker (478 landmarks + transformation matrix), perspective-aware 2D Canvas compositing, real-time Three.js 3D PBR rendering with face occlusion, and an optional FastAPI + OpenCV/MediaPipe backend.

---

## Phase Breakdown

### Phase 0 — Repository Audit & Baseline Preservation
- Audit workspace Python/Node environment, existing OpenCV pipeline, and visual/alignment root causes.
- Preserve V2.0 baseline inside `legacy/v2/`.
- Document audit, implementation plan, and technical architecture in `docs/`.

### Phase 1 — 20-Design Eyewear Asset Pipeline
- Author a rich 20-design eyewear catalog covering all 20 required silhouettes (`01` Classic Wayfarer through `20` Minimalist Titanium).
- Define independent frame, left-lens, right-lens, bridge, temple, hinge, and nose-pad geometry in a canonical `1000x440` design coordinate space with explicit anchors (`leftLensCenter`, `rightLensCenter`, `noseBridgeAnchor`, `leftTempleAnchor`, `rightTempleAnchor`).
- Implement SVG asset export (`frontend/public/assets/eyewear/` & `thumbnails/`), Python raster PNG + mask generator (`scripts/generate_assets.py`), asset integrity validator (`scripts/validate_assets.py`), and transparent licensing documentation (`docs/ASSET_LICENSES.md`).

### Phase 2 — Computer Vision & Alignment Engine
- **Browser primary (`frontend/src/tracking/`, `geometry/`)**:
  - `@mediapipe/tasks-vision` `FaceLandmarker` configured for 478 landmarks (`468..477` iris refinement) + `outputFacialTransformationMatrixes: true`.
  - Pure TypeScript geometry engine extracting interocular distance, iris/eye centers, nose bridge, temples, face dimensions, symmetry index, and facial proportion classification.
  - Head pose extractor decomposing the 4x4 facial transformation matrix (with landmark geometric fallback) into `pitch`, `yaw`, `roll`, translation, and relative camera distance.
  - Multi-point calibrated alignment engine supporting asset-specific anchors and user fine-tuning offsets.
- **Python shared engine (`engine/`)**:
  - Mirror geometry, `cv2.solvePnP` head pose estimation, alignment, One Euro Filter + EMA stabilization, premultiplied alpha blending, and safe image decoding for backend processing and unit verification.

### Phase 3 — Motion Stabilization & Rendering Engine
- Implement **One Euro Filter** (Casiez et al.) + adaptive EMA filtering independently across eye centers, scale, rotation, and 6-DoF head pose, plus a 7-state tracking lifecycle (`INITIALIZING`, `SEARCHING`, `DETECTED`, `ACTIVE`, `TEMPORARILY_LOST`, `REACQUIRING`, `DISCONNECTED`).
- Implement **Mode A (2D Realistic AR)** on HTML5 Canvas: independent frame & lens layering, 8 frame materials (matte, glossy acetate, gold, silver, titanium, crystal clear, procedural tortoiseshell, procedural carbon fiber), 10 frame colors, 11 lens styles, contact shadows, specular glass reflections, yaw-compensated scaling/foreshortening, and graceful fade beyond reliable 2D viewing angles.
- Implement **Mode B (3D AR)** using Three.js + `@react-three/fiber`: extruded 3D PBR eyewear geometry from each design's contours + real-time 3D face occluder mesh driven by canonical/observed 3D face landmarks so temples tuck behind the head naturally.

### Phase 4 — Frontend Design System & 10 Application Screens
- Build React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand + Framer Motion + Lucide application with Dark (`#080B12`) and Light themes, reduced-motion support, IndexedDB capture store, and LocalStorage preferences.
- Implement all 10 functional screens:
  1. Home Dashboard
  2. Live AR Studio (continuous `getUserMedia`, camera switch, resolution selector, pause/resume, fullscreen, live capture, Mode 2D/3D toggle)
  3. Photo Try-On Studio (drag/drop upload, validation, before/after comparison slider, manual overrides, PNG/JPEG export)
  4. Eyewear Collection (20 styles, search, category/material/color filters, favorites, inspection modal)
  5. Customization Studio (real-time preview + independent frame/lens material/color/reflection/offset controls)
  6. Smart Eyewear Recommendation (explainable geometric ratios + limitations + top matches & alternatives)
  7. Comparison Studio (shared snapshot/photo A-vs-B split comparison + side-by-side export)
  8. Capture Gallery (IndexedDB persistence, search/favorites, lightbox, download, delete, clear)
  9. Performance & Tracking Monitor (real measured FPS, inference ms, render ms, pose angles, lifecycle state, backend health check)
  10. Settings (theme, camera defaults, smoothing presets, rendering quality, privacy controls, data wipe)

### Phase 5 — FastAPI Backend & Windows Automation
- Implement FastAPI service (`backend/app/`) with `/api/health`, `/api/v1/eyewear`, `/api/v1/eyewear/{id}`, `/api/v1/image/process`, `/api/v1/recommendations`, `/api/v1/system/info`.
- Author PowerShell scripts (`setup.ps1`, `start.ps1`, `validate.ps1`) and Python helpers (`download_models.py`, `generate_assets.py`, `validate_assets.py`).

### Phase 6 — Testing, Validation & Documentation
- Python Pytest suite (`tests/test_engine.py`, `backend/tests/test_api.py`, `test_sunglasses.py`).
- Frontend Vitest unit suite (`frontend/tests/geometry.test.ts`, `frontend/tests/catalog.test.ts`).
- Playwright E2E test suite (`frontend/tests/e2e/studio.spec.ts`).
- Documentation: `ASSET_LICENSES.md`, `USER_GUIDE.md`, `VALIDATION_REPORT.md`, and root `README.md`.
