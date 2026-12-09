# OCTO VISION V3.0 — Intelligent AR Eyewear Studio

**Find Your Perfect Perspective**

*Upgraded from **Sturdy Octo Disco** (V1/V2 Digital Image Processing Workshop) into a privacy-first, browser-powered Augmented Reality eyewear try-on platform.*

---

## Table of Contents

1. [Overview](#overview)
2. [Visual Showcase (Before & After)](#visual-showcase-before--after)
3. [V2.0 vs V3.0 Comparison](#v20-vs-v30-comparison)
4. [System Architecture & Pipeline](#system-architecture--pipeline)
5. [Technology Stack](#technology-stack)
6. [Repository Structure](#repository-structure)
7. [Application Screens (10 Studios)](#application-screens-10-studios)
8. [Eyewear Catalog (20 Distinct Designs) & Customization](#eyewear-catalog-20-distinct-designs--customization)
9. [Computer Vision & AR Rendering Engine](#computer-vision--ar-rendering-engine)
10. [Windows Setup & Startup Guide](#windows-setup--startup-guide)
11. [FastAPI Backend API Reference](#fastapi-backend-api-reference)
12. [Testing & Automated Validation](#testing--automated-validation)
13. [Privacy, Security & Known Limitations](#privacy-security--known-limitations)
14. [Running the Preserved V2.0 Legacy Baseline](#running-the-preserved-v20-legacy-baseline)
15. [Troubleshooting (Windows)](#troubleshooting-windows)
16. [Documentation Index](#documentation-index)

---

## Overview

**OCTO VISION V3.0** transforms portrait photography and live webcam video into an interactive Augmented Reality eyewear studio. Instead of running coarse server-side Haar cascades on single snapshots or flat 2D stickers, V3.0 runs **Google MediaPipe Face Landmarker** (`478` landmarks + `4×4` facial transformation matrices) directly inside the browser alongside **One Euro Filter** motion stabilization, **6-DoF head pose estimation**, and dual **2D Perspective Canvas** and **3D Three.js WebGL** rendering modes.

An optional **FastAPI** backend exposes catalog queries, explainable facial-geometry recommendations, system diagnostics, and safe OpenCV/Pillow image processing fallbacks.

---

## Visual Showcase (Before & After)

| Before (Original Portrait) | After (Sunglasses Applied — Classic Wayfarer) |
| :---: | :---: |
| ![Original Portrait Before Sunglasses](docs/showcase/demo-before.jpg) | ![Processed Portrait After Sunglasses](docs/showcase/demo-after.png) |

> **Regenerate showcase images locally:** Run `.\.venv\Scripts\python.exe scripts\generate_readme_showcase.py --style 01` (supports `--style 01` through `20`, or pass a custom `--image path\to\portrait.jpg`).

---

## V2.0 vs V3.0 Comparison

| Capability | Sturdy Octo Disco (V2.0 Legacy) | OCTO VISION (V3.0) |
|---|---|---|
| **Face & Eye Detection** | OpenCV Haar Cascades (bounding boxes) | MediaPipe Face Landmarker (478 landmarks + iris centers `468`/`473`) |
| **Head Pose Awareness** | 2D in-plane roll & scale only | 6-DoF Pitch, Yaw, Roll, Translation & Distance (4×4 Matrix + `solvePnP`) |
| **Motion Stabilization** | Basic EMA tracker (`SunglassesTracker`) | Adaptive **One Euro Filter** + 7-state tracking lifecycle |
| **Eyewear Catalog** | 4 styles (`Classic`, `Aviator`, `Round`, `Neon`) | **20 distinct designs** with asset-specific calibration anchors |
| **Material & Lens Control** | Coupled single `opacity` scalar | **Isolated frame & lens layers** (8 materials, 10 colors, 11 lens styles) |
| **Rendering Modes** | 2D `cv2.warpAffine` overlay | **Mode A (2D Perspective Canvas)** + **Mode B (3D Three.js PBR + Face Occluder)** |
| **Live Webcam Transport** | Server `cv2.VideoCapture` → Streamlit JPEG | Local browser `getUserMedia` + `requestAnimationFrame` (`480p`/`720p`/`1080p`) |
| **Application UI** | Single-page Streamlit studio | 10-screen React + Tailwind v4 studio with Dark & Light themes |
| **Persistence** | In-memory session state | Local browser **IndexedDB** capture gallery + **LocalStorage** preferences |

---

## System Architecture & Pipeline

```mermaid
flowchart LR
    Cam["Browser getUserMedia / Photo Upload"] --> Norm["Aspect, Resolution & Mirror Normalization"]
    Norm --> MP["MediaPipe Face Landmarker (478 pts + 4x4 Matrix)"]
    MP --> Geo["Facial Geometry Engine (IO, Width/Height, Ratios)"]
    MP --> Pose["6-DoF Head Pose (Pitch / Yaw / Roll / Distance)"]
    Geo --> Stab["One Euro Filter + 7-State Lifecycle"]
    Pose --> Stab
    Stab --> Fit["Asset-Calibrated Alignment + Manual Offsets"]
    Fit --> Mode{Render Mode}
    Mode -->|Mode A| R2D["2D AR Canvas: Shadow + Lens Mask + Frame Mask + Lighting"]
    Mode -->|Mode B| R3D["3D WebGL Three.js: Extruded PBR Mesh + Face Occluder"]
    R2D --> View["Live Viewport / PNG & JPEG Export -> IndexedDB"]
    R3D --> View
    Geo -.->|Optional JSON ratios only| API["FastAPI Backend (:8000)"]
```

### Core Processing Pipeline
1. **Frame Acquisition & Normalization**: Captures live video locally via `navigator.mediaDevices.getUserMedia` (`480p`, `720p`, `1080p`) or decodes uploaded portraits (`JPG`, `PNG`, `WEBP` up to 12 MB).
2. **478-Point Facial Landmark Inference**: `@mediapipe/tasks-vision` runs locally using copied WASM binaries (`/wasm`) and `face_landmarker.task` (`/models/face_landmarker.task`), with GPU-to-CPU delegate fallback.
3. **Geometry & Head Pose Estimation**: Computes iris centers, inner/outer eye corners, nose bridge, temples, cheekbones, jaw width, facial symmetry, and decomposes the 4×4 transformation matrix into Euler angles (`pitch`, `yaw`, `roll`).
4. **Temporal Stabilization & Lifecycle**: Independent `OneEuroFilter` instances remove micro-jitter during stillness while minimizing lag during quick turns; `TrackingLifecycleController` transitions cleanly (`INITIALIZING` → `SEARCHING` → `DETECTED` → `ACTIVE` ↔ `TEMPORARILY_LOST` → `REACQUIRING` / `DISCONNECTED`) and fades overlays smoothly when tracking drops.
5. **Dual AR Compositing**: Renders either perspective-scaled 2D Canvas layers with contact shadows and lighting adaptation, or 3D Three.js PBR meshes with a depth-only head occluder.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend UI** | React 19, TypeScript 5.9, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion, Lucide React, Zustand 5 |
| **Browser CV & Tracking** | `@mediapipe/tasks-vision` (Face Landmarker 478 pts + transformation matrices), custom One Euro Filter |
| **2D / 3D Rendering** | HTML5 2D Canvas (`Path2D`, procedural patterns), Three.js, `@react-three/fiber` v9 |
| **Backend API (Optional)** | Python 3.14, FastAPI, Pydantic v2, Uvicorn, Pillow, OpenCV (`4.14`), NumPy (`2.5`) |
| **Local Persistence** | IndexedDB (`octo-vision-db` for captures), LocalStorage (`octo-vision-prefs-v3` for preferences) |
| **Testing & Quality** | Pytest, FastAPI `TestClient` (`httpx`), Vitest + jsdom, ESLint 10 (`typescript-eslint`), Playwright |

---

## Repository Structure

```text
Workshop DIP/
├── frontend/
│   ├── public/
│   │   ├── assets/
│   │   │   ├── eyewear/              # 20 SVG front-view eyewear assets
│   │   │   └── thumbnails/           # 20 SVG collection thumbnails
│   │   ├── models/                   # Downloaded MediaPipe face_landmarker.task
│   │   └── wasm/                     # Copied MediaPipe WASM runtime files
│   ├── src/
│   │   ├── components/               # EyewearArtwork, NavigationChrome, CustomizerControls
│   │   ├── data/                     # eyewear_catalog.json, eyewearCatalog.ts, materials.ts
│   │   ├── geometry/                 # facialGeometry.ts, eyewearAlignment.ts
│   │   ├── rendering/                # render2DEyewear.ts, ThreeEyewearScene.tsx
│   │   ├── screens/                  # All 10 Studio Screens
│   │   ├── services/                 # storageService.ts (IndexedDB), apiClient.ts
│   │   ├── stores/                   # studioStore.ts (Zustand state + LocalStorage)
│   │   ├── styles/                   # index.css (Dark & Light CSS variables + Tailwind v4)
│   │   ├── tracking/                 # faceLandmarkerService.ts, headPose.ts, oneEuroFilter.ts
│   │   ├── types/                    # eyewear.ts TypeScript definitions
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tests/
│   │   ├── catalog.test.ts           # Vitest catalog integrity suite
│   │   ├── geometry.test.ts          # Vitest landmarks, pose, One Euro & recommendation tests
│   │   └── e2e/studio.spec.ts        # Playwright E2E navigation, theme & denied camera test
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── vitest.config.ts
│   ├── eslint.config.js
│   └── playwright.config.ts
│
├── backend/
│   ├── app/
│   │   ├── api/routes.py             # /api/health & /api/v1/* endpoints
│   │   ├── core/config.py            # CORS, upload bounds & path resolution
│   │   ├── data/eyewear_catalog.json # Canonical 20-design eyewear manifest
│   │   ├── schemas/eyewear.py        # Pydantic v2 request/response schemas
│   │   ├── services/                 # catalog_service.py, recommendation_service.py, image_service.py
│   │   └── main.py                   # FastAPI application entrypoint
│   ├── tests/test_api.py             # FastAPI endpoint integration tests
│   ├── requirements.txt              # Core backend dependencies
│   └── requirements-mediapipe.txt    # Optional server-side MediaPipe package
│
├── engine/
│   ├── face_geometry.py              # Python 478-landmark geometry & shape classifier
│   ├── head_pose.py                  # 4x4 matrix decomposition & OpenCV solvePnP
│   ├── eyewear_alignment.py          # Asset-calibrated perspective quad alignment
│   ├── motion_smoothing.py           # OneEuroFilter, PoseAndFitStabilizer & TrackingStateMachine
│   ├── alpha_blending.py             # Premultiplied perspective & separated frame/lens blending
│   └── image_processing.py           # Safe Pillow/OpenCV decode, validation & EXIF orientation
│
├── scripts/
│   ├── setup.ps1                     # Windows automated setup (venv, pip, npm, assets, models)
│   ├── start.ps1                     # Launches FastAPI (:8000) + Vite (:5173)
│   ├── validate.ps1                  # Runs asset validation, pytest, ESLint, Vitest, build (+ optional E2E)
│   ├── generate_assets.py            # Generates 20 SVG front assets & 20 thumbnails
│   ├── download_models.py            # Downloads face_landmarker.task & copies local WASM
│   └── validate_assets.py            # Validates JSON manifests, anchors & asset files
│
├── docs/
│   ├── CURRENT_PROJECT_AUDIT.md
│   ├── V3_IMPLEMENTATION_PLAN.md
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── ASSET_LICENSES.md
│   ├── USER_GUIDE.md
│   └── VALIDATION_REPORT.md
│
├── tests/
│   └── test_engine.py                # Python CV engine unit tests
│
├── legacy/v2/                        # Preserved V2.0 Streamlit + OpenCV baseline
├── sunglasses.py, app.py, main.py, test_sunglasses.py
├── .env.example
├── .gitignore
└── README.md
```

---

## Application Screens (10 Studios)

1. **Home Dashboard** ([HomeScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/HomeScreen.tsx)): Hero launcher, quick-access studio cards, featured frames, recently tried list, favorites, and privacy overview.
2. **Live AR Studio** ([LiveStudioScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/LiveStudioScreen.tsx)): Continuous webcam preview, instant 20-style rail (no camera restart), camera device switch, `480p`/`720p`/`1080p` resolution selector, mirror toggle, pause/resume, fullscreen, **2D AR / 3D WebGL** toggle, **478 Mesh** visualization, Before/After toggle, inline customizer, and snapshot capture.
3. **Photo Try-On Studio** ([PhotoStudioScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/PhotoStudioScreen.tsx)): Drag-and-drop JPG/PNG/WEBP uploader (12 MB limit), automatic landmark fitting, interactive Before/After reveal slider, manual fit overrides, and PNG/JPEG export.
4. **Eyewear Collection** ([CollectionScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/CollectionScreen.tsx)): Browse all 20 designs with search, category/material/color filters, favorite toggles, specification modal, and one-click *Try Now*.
5. **Customization Studio** ([CustomizationScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/CustomizationScreen.tsx)): Live isolated frame & lens preview with 8 materials, 10 frame colors, 11 lens styles, opacity, tint intensity, reflection sheen, scale, X/Y offset, and reset controls.
6. **Smart Fit Recommendations** ([RecommendationScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/RecommendationScreen.tsx)): Measures landmark proportions (`Width/Height`, `Jaw/Forehead`, `Cheek/Jaw`, `Interocular`), classifies approximate proportions (`Round`, `Oval`, `Square`, `Heart`, `Diamond`, `Oblong`), and displays top 4 recommendations, 4 alternatives, geometric reasoning, and limitations.
7. **Comparison Studio** ([ComparisonScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/ComparisonScreen.tsx)): Side-by-side Option A vs Option B comparison on a shared snapshot or uploaded portrait, independent color/lens selectors, preferred pick marking, and merged comparison PNG export.
8. **Capture Gallery** ([GalleryScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/GalleryScreen.tsx)): Persistent browser **IndexedDB** photo vault with favorite filtering, lightbox preview, PNG download, delete, and clear gallery.
9. **Performance & Tracking Monitor** ([MonitorScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/MonitorScreen.tsx)): Real measured Display FPS, Tracking FPS, Inference Latency (ms), Render Latency (ms), Total Frame Time, Camera Resolution, Lifecycle State, Yaw/Pitch/Roll pose, Landmark Stability, and live FastAPI `/api/health` + `/api/v1/system/info` status.
10. **Settings** ([SettingsScreen.tsx](file:///c:/Users/admin/Downloads/Workshop%20DIP/frontend/src/screens/SettingsScreen.tsx)): Dark (`#080B12`) / Light theme toggle, rendering quality (`standard`/`high`/`ultra`), default eyewear, preferred camera resolution, mirror preference, One Euro responsiveness slider, optional backend fallback toggle, reset defaults, and full local data wipe.

---

## Eyewear Catalog (20 Distinct Designs) & Customization

| ID | Design | Category | Rim Style | Default Material |
|---|---|---|---|---|
| `01` | Classic Wayfarer | Wayfarer | `full` | Glossy Acetate |
| `02` | Premium Aviator | Aviator | `wire` | Gold Metal |
| `03` | Vintage Round | Round | `full` | Tortoiseshell |
| `04` | Cat Eye | Fashion | `full` | Glossy Acetate |
| `05` | Modern Rectangle | Rectangle | `full` | Matte Plastic |
| `06` | Oversized Square | Square | `full` | Glossy Acetate |
| `07` | Clubmaster Browline | Browline | `browline` | Tortoiseshell |
| `08` | Sports Wraparound | Sports | `full` | Carbon Fiber |
| `09` | Retro Oval | Oval | `full` | Glossy Acetate |
| `10` | Rimless | Minimalist | `rimless` | Silver Metal |
| `11` | Futuristic Shield | Futuristic | `shield` | Brushed Titanium |
| `12` | Hexagonal | Geometric | `wire` | Gold Metal |
| `13` | Double Bridge | Aviator | `wire` | Silver Metal |
| `14` | Butterfly | Fashion | `full` | Glossy Acetate |
| `15` | Geometric Octagonal | Geometric | `wire` | Brushed Titanium |
| `16` | Transparent Acetate | Wayfarer | `full` | Transparent Acetate |
| `17` | Polarized Sports | Sports | `full` | Matte Plastic |
| `18` | Luxury Metal Frame | Luxury | `wire` | Gold Metal |
| `19` | Gradient Fashion | Fashion | `full` | Glossy Acetate |
| `20` | Minimalist Titanium | Minimalist | `wire` | Brushed Titanium |

### Customization Options
- **8 Frame Materials**: Matte Plastic, Glossy Acetate, Gold Metal, Silver Metal, Brushed Titanium, Transparent Acetate, Tortoiseshell (procedural pattern), Carbon Fiber (procedural weave).
- **10 Frame Colors**: Obsidian Black, Champagne Gold, Brushed Silver, Havana Brown, Ivory White, Cobalt Blue, Forest Green, Deep Burgundy, Rose Gold, Crystal Clear.
- **11 Lens Styles**: Classic Black, Smoke Gray, Warm Brown, G-15 Green, Ocean Blue, Night Yellow, Sunset Amber, Violet Dusk, Runway Gradient, Iridium Mirror (visual simulation), Clear Blue-Filter.

---

## Computer Vision & AR Rendering Engine

- **478-Point Landmark Geometry**: Uses MediaPipe's iris centers (`468`, `473`) with outer/inner eye corners (`33`, `133`, `362`, `263`), nose bridge (`168`), nose tip (`1`), forehead (`10`), chin (`152`), temples (`127`, `356`), cheekbones (`234`, `454`), and jaw (`172`, `397`).
- **Head Pose Estimation**: Decomposes MediaPipe's column-major 4×4 `facialTransformationMatrixes` into `(pitch, yaw, roll)` and translation; falls back cleanly to geometric landmark estimation or OpenCV `cv2.solvePnP()` (`engine/head_pose.py`).
- **Temporal Stabilization**: Adaptive `OneEuroFilter` smooths center coordinates, interocular span, temple distance, roll, pitch, yaw, and relative distance independently.
- **Mode A (2D Perspective Canvas)**: Uses `Path2D` contours in canonical `1000×440` space with yaw-foreshortening (`cos(yaw)`), pitch shifting, contact shadow, bridge luminance sampling, isolated lens/frame alpha layers, and smooth opacity fade outside `maxSafeYawDeg` / `maxSafePitchDeg`.
- **Mode B (3D Three.js WebGL)**: Extrudes separated 3D frames, lenses, bridges, and temple arms via `THREE.ExtrudeGeometry` with PBR `MeshPhysicalMaterial`, paired with a depth-writing (`colorWrite: false`) head occluder mesh behind the bridge.

---

## Windows Setup & Startup Guide

### Prerequisites
- **Python 3.10+** (verified with **Python 3.14.5** in `.venv`)
- **Node.js 22+ & npm** (verified with **Node v24.16.0 / npm 11.13.0**)
- Modern browser (Chrome, Edge, or Firefox) for MediaDevices webcam & WebGL

### 1. Automated Setup (Recommended)
Run from the project root in Windows PowerShell:

```powershell
.\scripts\setup.ps1
```

This script:
1. Verifies/creates `.venv` using `.venv\Scripts\python.exe` (avoiding the Windows Store `python.exe` alias).
2. Upgrades `pip` and installs `backend\requirements.txt`.
3. Installs Node packages inside `frontend\`.
4. Runs `scripts\generate_assets.py`, `scripts\download_models.py` (downloads `face_landmarker.task` and copies MediaPipe WASM files to `frontend\public\wasm\`), and `scripts\validate_assets.py`.

### 2. Start the Application
Launch both the FastAPI backend (`http://127.0.0.1:8000`) and the Vite frontend (`http://localhost:5173`):

```powershell
.\scripts\start.ps1
```

Then open **`http://localhost:5173`** in your browser.

### 3. Manual Startup (Separate Terminals)
```powershell
# Terminal 1 — Optional FastAPI Backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000

# Terminal 2 — React + Vite Frontend
cd frontend
npm run dev
```

---

## FastAPI Backend API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health check (`status`, `version`) |
| `GET` | `/api/v1/eyewear` | List catalog with optional `category`, `material`, `color`, `search` filters |
| `GET` | `/api/v1/eyewear/{id}` | Retrieve single eyewear design by numeric ID (`01`–`20`) or slug |
| `POST` | `/api/v1/image/process` | Multipart upload fallback processing (`file`, `eyewear_id`, `scale`, `lens_opacity`, `frame_color`, `lens_style`) |
| `POST` | `/api/v1/recommendations` | Compute geometric fit score, top 4 matches, 4 alternatives & limitations from facial ratios |
| `GET` | `/api/v1/system/info` | Non-sensitive Python, OpenCV, NumPy, MediaPipe availability & catalog count |

Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/docs` when the backend is running.

---

## Testing & Automated Validation

Run the full automated suite (asset checks, Pytest, ESLint, Vitest, and production `tsc -b && vite build`):

```powershell
.\scripts\validate.ps1
```

Include Playwright end-to-end UI & camera-denial tests:

```powershell
.\scripts\validate.ps1 -RunE2E
```

### Individual Test Commands
```powershell
# Python unit & FastAPI integration tests
.\.venv\Scripts\python.exe -m pytest -q test_sunglasses.py tests/test_engine.py backend/tests/test_api.py

# Asset manifest & file validation
.\.venv\Scripts\python.exe scripts\validate_assets.py

# Frontend linting, Vitest unit tests & production build
cd frontend
npm run lint
npm run test
npm run build
npm run test:e2e
```

---

## Privacy, Security & Known Limitations

### Privacy & Security
- **Local-First Processing**: Live webcam frames and 478 facial landmarks remain inside browser memory by default; nothing is uploaded automatically.
- **No Biometric Profiling**: No facial recognition, identity inference, gender/ethnicity attributes, or attractiveness scoring is implemented.
- **Safe File Handling**: Backend uploads enforce strict Pillow image verification (`JPEG`/`PNG`/`WEBP`), 12 MB size limits, EXIF orientation normalization, and pixel-bound checks without leaving temp files on disk.
- **Restricted CORS**: Defaults to localhost Vite origins (`OCTO_CORS_ORIGINS` in [`.env.example`](file:///c:/Users/admin/Downloads/Workshop%20DIP/.env.example)).

### Known Limitations
- **Original Vector/Procedural Assets**: All 20 eyewear items are original vector and procedural 3D extruded prototypes (`model3dPath: null`) rather than commercial studio `.glb` scans.
- **Extreme Profile Angles**: Flat 2D rendering fades smoothly past `maxSafeYawDeg`/`maxSafePitchDeg` (`~36°–42°`) instead of producing distorted projections.
- **3D Face Occluder**: Mode B uses a positioned ellipsoid occluder mesh behind the bridge rather than a full 468-vertex dynamic skin mesh.
- **Visual Lens Effects**: Mirrored and polarized presets simulate visual surface sheen only and do not provide physical optical polarization.

---

## Running the Preserved V2.0 Legacy Baseline

The original V2.0 Streamlit + OpenCV Haar Cascade application remains preserved under [legacy/v2/](file:///c:/Users/admin/Downloads/Workshop%20DIP/legacy/v2/README.md):

```powershell
# Legacy Streamlit AR Studio
.\.venv\Scripts\python.exe -m streamlit run legacy\v2\app.py

# Legacy CLI Photo Mode
.\.venv\Scripts\python.exe main.py --image images\photo.jpg --style Aviator --output output.png

# Legacy Desktop OpenCV Webcam Mode
.\.venv\Scripts\python.exe main.py --webcam --style Classic
```

---

## Troubleshooting (Windows)

- **`Program 'python.exe' failed to run: The file cannot be accessed by the system`**
  Always invoke Python via `.\.venv\Scripts\python.exe` (or `.\scripts\setup.ps1` / `.\scripts\start.ps1`), or disable the Windows Store `python.exe` / `python3.exe` stubs under **Settings → Apps → Advanced app settings → App execution aliases**.
- **`[WinError 5] Access is denied: '...\cv2\cv2.pyd'`**
  Stop any running Streamlit or Python processes holding `cv2.pyd` open before installing optional [backend/requirements-mediapipe.txt](file:///c:/Users/admin/Downloads/Workshop%20DIP/backend/requirements-mediapipe.txt). Core `backend/requirements.txt` does not overwrite `cv2.pyd`.
- **Camera permission denied or black video**
  Ensure no other application (Zoom, Teams, Streamlit V2) is locking the webcam, allow camera access in browser site permissions, and verify `http://localhost:5173` (secure origin) is used.
- **Playwright browsers missing**
  Before first E2E run, install Playwright Chromium inside `frontend\`:
  ```powershell
  cd frontend
  npx playwright install chromium
  ```

---

## Documentation Index

- [Current Project Audit](file:///c:/Users/admin/Downloads/Workshop%20DIP/docs/CURRENT_PROJECT_AUDIT.md)
- [V3.0 Implementation Plan](file:///c:/Users/admin/Downloads/Workshop%20DIP/docs/V3_IMPLEMENTATION_PLAN.md)
- [Technical Architecture](file:///c:/Users/admin/Downloads/Workshop%20DIP/docs/TECHNICAL_ARCHITECTURE.md)
- [Asset Licenses & Provenance](file:///c:/Users/admin/Downloads/Workshop%20DIP/docs/ASSET_LICENSES.md)
- [User Guide](file:///c:/Users/admin/Downloads/Workshop%20DIP/docs/USER_GUIDE.md)
- [Validation Report](file:///c:/Users/admin/Downloads/Workshop%20DIP/docs/VALIDATION_REPORT.md)
