# Current Project Audit — Sturdy Octo Disco (V1/V2 Baseline)

## 1. Executive Summary

An end-to-end audit of `c:\Users\admin\Downloads\Workshop DIP` was performed prior to designing and implementing **OCTO VISION V3.0**. The repository originated as a classical OpenCV workshop application (`sunglasses.py`, `app.py`, `main.py`, `test_sunglasses.py`) and was subsequently iterated into a V2.0 Streamlit AR Photo Studio baseline featuring Chaikin-smoothed procedural overlays, temporal EMA tracking (`SunglassesTracker`), and a non-blocking `CameraStream` fragment loop.

While functional as a classical demonstration, the V2.0 baseline remains constrained by Haar Cascade geometry, 2D similarity-transform warping without 3D head pose awareness, coupled frame/lens opacity, and a 4-style procedural catalog.

---

## 2. Repository Inventory Observed

| File / Path | Role | Observed Status |
|---|---|---|
| `sunglasses.py` | Haar cascade detection, Chaikin procedural overlays (`360x160` BGRA), affine compositing, `SunglassesTracker` | Functional V2.0 baseline (407 lines) |
| `app.py` | Streamlit AR studio (`Live Studio`, `Upload Photo`, `Camera Snapshot`), `CameraStream`, snapshot gallery | Functional V2.0 UI (670 lines) |
| `main.py` | CLI photo processor & desktop OpenCV webcam loop | Functional V2.0 CLI (84 lines) |
| `test_sunglasses.py` | Pytest unit tests for `make_style`, `composite_glasses`, `apply_sunglasses`, `SunglassesTracker` | 6 test definitions (not executed in sandbox due to `powershell` PATH error) |
| `requirements.txt` | Core dependencies (`numpy`, `opencv-python`, `streamlit`, `pytest`) | Validated on disk |
| `.streamlit/config.toml` | Dark studio theme configuration | Present |
| `images/.gitkeep` | Placeholder for local input photos | Empty (`images/` ignored via `.gitignore`) |
| `.gitignore` | Excludes `.venv/`, `venv/`, `__pycache__/`, `.pytest_cache/`, `*.pyc`, `output.png`, `images/*` | Present |
| `.git/` | Git repository metadata | **Absent** (folder is not initialized as a Git repository) |

---

## 3. Environment & Toolchain Audit

Inspected directly on disk:

- **Virtual Environment (`.venv/pyvenv.cfg`)**:
  - Base Python: `C:\Users\admin\AppData\Local\Python\pythoncore-3.14-64\python.exe`
  - Python Version: `3.14.5`
  - `include-system-site-packages = false`
- **Installed Python Packages Observed in `.venv/Lib/site-packages/`**:
  - `opencv-python`: `4.14.0.94` (`contrib = False`, `headless = False`)
  - `numpy`: `2.5.5`
  - `streamlit`: present (`st.fragment`, `st.segmented_control`, `output_format="JPEG"` verified)
  - `pytest`: present
  - `mediapipe`: **Not installed**
  - `fastapi`: **Not installed**
- **Node.js / npm Observed**:
  - `npm` `11.13.0` present at `C:\Program Files\nodejs\node_modules\npm\package.json`.
- **Windows Path Note**:
  - Bare `python` in interactive Windows PowerShell previously hit the inaccessible Windows App Execution Alias (`Program 'python.exe' failed to run: The file cannot be accessed by the system`). Running via `.\.venv\Scripts\python.exe` bypasses the alias.
  - Inside the assistant execution sandbox, `run_command` returned `exec: "c:\\Users\\admin\\Downloads\\Workshop DIP\\powershell": executable file not found in %PATH%`, preventing direct command execution from the assistant toolset.

---

## 4. Technical Root Causes of V1/V2 Visual & Alignment Limitations

### 4.1 Detection & Alignment Limitations
1. **No 3D Facial Landmarks**: `detect_faces` and `eye_positions` rely exclusively on `haarcascade_frontalface_default.xml` and `haarcascade_eye_tree_eyeglasses.xml`.
   - Haar cascades detect coarse axis-aligned bounding boxes rather than anatomical landmarks (inner/outer canthi, iris centers, nose bridge, temples, jawline).
   - When one eye detector misfires onto an eyebrow or shadow, the inferred eye line introduces unnatural roll tilt.
   - When the eye cascade fails completely, `eye_positions` falls back to fixed box heuristics (`x + 0.30*w`, `y + 0.40*h`), causing abrupt scale/position snaps.
2. **No Head Pose Estimation (Yaw / Pitch)**:
   - `composite_glasses` computes only a 2D similarity matrix `(scale, in-plane roll, translation)` from two points (`left`, `right`).
   - Turning the head left/right (yaw) foreshortens the projected interocular distance `hypot(dx, dy)`, causing the 2D sunglasses to **shrink unrealistically** instead of rotating in perspective!
   - Looking up or down (pitch) shifts the nose bridge vertically relative to the eyes without perspective tilt.

### 4.2 Rendering & Asset Limitations
1. **Low Canonical Asset Resolution**: `make_style()` outputs `360x160` BGRA rasters, which blur when upscaled onto 720p/1080p portraits.
2. **Coupled Frame & Lens Mask**: `composite_glasses(..., opacity=...)` multiplies the **entire** warped RGBA overlay (frame, bridge, temple arms, and lenses) by a single scalar `opacity`. Lowering lens tint makes the solid plastic/metal frame ghostly and semi-transparent.
3. **No 3D Occlusion or Perspective Depth**: Rear temple arms cannot tuck naturally behind the temples/ears during head yaw because there is no 3D face occluder mesh.
4. **Limited Catalog**: Only 4 styles (`Classic`, `Aviator`, `Round`, `Neon`) exist without per-style anchor calibration, material presets, or facial geometry compatibility metadata.

### 4.3 Application & UX Limitations
1. **Streamlit Server Coupling**: Live webcam processing in `app.py` depended on server-side `cv2.VideoCapture` + `@st.fragment` polling over WebSocket JPEG snapshots rather than native `requestAnimationFrame` + `getUserMedia` + WebGL.
2. **Missing Studio Workflows**: No persistent IndexedDB Capture Gallery, no A/B Comparison Studio, no Facial Geometry Recommendation Engine, no Performance Telemetry Monitor, and no Multi-Material / Multi-Lens Customizer.

---

## 5. Preservation Strategy

The working V2.0 files (`app.py`, `main.py`, `sunglasses.py`, `test_sunglasses.py`, `requirements.txt`, `.streamlit/config.toml`) are preserved inside `legacy/v2/` so existing workshop demos and tests remain reproducible while V3.0 (`OCTO VISION`) is built cleanly in `frontend/`, `backend/`, `engine/`, `scripts/`, `tests/`, and `docs/`.
