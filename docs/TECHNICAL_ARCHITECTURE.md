# Technical Architecture — OCTO VISION V3.0

## 1. Architectural Overview

OCTO VISION V3.0 adopts a **browser-first, privacy-by-default AR architecture**. Real-time webcam acquisition, 478-point facial landmark inference, head pose estimation, temporal stabilization, and 2D/3D AR rendering execute locally inside the user's browser (`requestAnimationFrame` + WebAssembly/WebGL), eliminating server round-trip latency and keeping biometric facial frames on the user's device.

An optional local **FastAPI** backend exposes eyewear metadata, server-side OpenCV fallback processing, explainable geometric recommendations, and system diagnostics when explicitly invoked.

```mermaid
flowchart LR
    Cam["Browser getUserMedia / Photo Upload"] --> Pre["Aspect & Mirror Normalization"]
    Pre --> MP["MediaPipe Face Landmarker (478 pts + 4x4 Matrix)"]
    MP --> Geo["Facial Geometry & Proportions"]
    MP --> Pose["6-DoF Head Pose (Pitch / Yaw / Roll)"]
    Geo --> Filter["One Euro Filter + Lifecycle State Machine"]
    Pose --> Filter
    Filter --> Fit["Asset-Calibrated Alignment + Manual Offsets"]
    Fit --> Mode{Render Mode}
    Mode -->|Mode A| R2D["2D AR Canvas: Frame Mask + Lens Mask + Specular + Shadow"]
    Mode -->|Mode B| R3D["3D AR Three.js: PBR Extruded Mesh + Face Occluder"]
    R2D --> Out["Canvas Viewport / Snapshot Export -> IndexedDB"]
    R3D --> Out
    Geo -.->|Optional JSON metrics only| API["FastAPI Backend (/api/v1/recommendations)"]
```

---

## 2. Subsystem Responsibilities

### 2.1 Tracking & Geometry (`frontend/src/tracking/`, `frontend/src/geometry/`)
- **FaceLandmarkerService**: Initializes `@mediapipe/tasks-vision` `FaceLandmarker` with local-first WASM (`/wasm`) and model (`/models/face_landmarker.task`) resolution and CDN fallback, supporting `VIDEO` and `IMAGE` running modes plus `outputFacialTransformationMatrixes: true`.
- **FacialGeometryEngine**: Extracts canonical reference landmarks:
  - Iris centers (`468`, `473`), inner/outer canthi (`133/33`, `362/263`)
  - Nose bridge (`168`, `6`) and nose tip (`1`)
  - Forehead (`10`), chin (`152`), cheekbones (`234`, `454`), jaw (`172`, `397`), temples (`127`, `356`)
  - Computes interocular distance, face width/height, eye-axis roll angle, symmetry index, and normalized proportion categories (`Round`, `Oval`, `Square`, `Heart`, `Diamond`, `Oblong`).
- **HeadPoseEstimator**: Decomposes MediaPipe's column-major 4x4 facial transformation matrix into Euler angles (`pitch`, `yaw`, `roll` in degrees), translation vector `(tx, ty, tz)`, and relative camera distance, with a landmark-triangle geometric fallback when matrix output is unavailable.
- **OneEuroStabilizer & TrackingLifecycle**: Independent 1€ filters (`minCutoff`, `beta`, `dCutoff`) for eye midpoint, interocular span, roll angle, pitch, yaw, and scale; finite-state lifecycle transitions (`INITIALIZING` → `SEARCHING` → `DETECTED` → `ACTIVE` ↔ `TEMPORARILY_LOST` → `REACQUIRING` / `DISCONNECTED`) that gracefully fade overlays when tracking is lost rather than leaving frozen glasses on screen.

### 2.2 Eyewear Catalog & Calibration (`frontend/src/data/eyewearCatalog.ts`)
- 20 distinct eyewear designs authored in canonical `1000x440` studio space.
- Every design specifies independent `framePath`, `leftLensPath`, `rightLensPath`, `bridgePath`, `templeLeftPath`, `templeRightPath`, `hingePoints`, `nosePadPoints`, and calibration anchors (`leftLensCenter`, `rightLensCenter`, `noseBridgeAnchor`, `leftTempleAnchor`, `rightTempleAnchor`, `recommendedScale`, `verticalOffsetRatio`, `maxSafeYawDeg`, `maxSafePitchDeg`).
- Material and lens customization operates strictly via separated masks/meshes so frame materials and lens tints remain isolated.

### 2.3 Dual Rendering Pipeline (`frontend/src/rendering/`)
- **Mode A — Realistic 2D AR (`render2DEyewear.ts`)**:
  - Uses offscreen cached canvases and procedural pattern textures (Tortoiseshell, Carbon Fiber) to draw the eyewear onto the viewport.
  - Applies yaw-foreshortening horizontal scale (`cos(yaw)` clamping), pitch vertical offset, contact shadow under the bridge/lower rim, independent lens tint/gradient/mirror sheen clipped strictly to `leftLensPath` + `rightLensPath`, and frame bevel highlights clipped strictly to the frame layer.
  - Smoothly attenuates opacity when `|yaw| > maxSafeYawDeg` or `|pitch| > maxSafePitchDeg` so flat 2D renders never appear severely distorted.
- **Mode B — 3D AR (`ThreeEyewearScene.tsx`)**:
  - Built with `three` + `@react-three/fiber`, dynamically extruding each catalog design's front frame, separated lenses, bridge, and hinged temple arms into 3D PBR geometry (`MeshPhysicalMaterial` for metallic, acetate, clearcoat, and translucent lens transmission), or loading optional `.glb` models when configured.
  - Aligns a 3D face occluder mesh (`colorWrite: false, depthWrite: true`) to the head pose/landmarks so rear temple arms occlude properly behind the user's temples during side turns.

### 2.4 Backend & Python Engine (`engine/`, `backend/`)
- **`engine/`**: Reusable pure Python CV modules (`face_geometry.py`, `head_pose.py`, `eyewear_alignment.py`, `motion_smoothing.py`, `alpha_blending.py`, `image_processing.py`) matching the mathematical formulations of the frontend engine.
- **`backend/app/`**: FastAPI server exposing `/api/health`, `/api/v1/eyewear`, `/api/v1/eyewear/{id}`, `/api/v1/image/process`, `/api/v1/recommendations`, and `/api/v1/system/info`, protected by Pydantic validation, strict MIME/byte-size guards, safe image decoding, and configurable CORS origins.

### 2.5 Persistence & Privacy Boundary
- **IndexedDB (`octo-vision-db`)**: Stores user-captured studio photographs locally with timestamps and eyewear metadata.
- **LocalStorage (`octo-vision-prefs`)**: Stores theme, camera preferences, smoothing presets, favorite eyewear IDs, and recent style IDs.
- **Privacy**: Camera video frames and 478 facial landmarks remain inside browser memory during live try-on and are never transmitted automatically.
