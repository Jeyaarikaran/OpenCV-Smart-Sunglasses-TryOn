# User Guide — OCTO VISION V3.0

## 1. Getting Started (Windows)

Run the one-time setup from the project root in Windows PowerShell:

```powershell
.\scripts\setup.ps1
```

Then start both the FastAPI backend and the React frontend:

```powershell
.\scripts\start.ps1
```

Open `http://localhost:5173` in a modern desktop or mobile browser (Chrome, Edge, or Firefox).

---

## 2. Studio Screens Overview

1. **Home Dashboard**: Quick access to Live AR Studio, Photo Studio, Featured Eyewear, Recently Tried frames, Favorites, and Privacy controls.
2. **Live AR Studio**:
   - Click **Start Camera** to stream local webcam video through MediaPipe Face Landmarker (478 landmarks).
   - Switch between **2D AR** (perspective canvas with contact shadows, reflections, and procedural tortoiseshell/carbon textures) and **3D WebGL** (Three.js PBR mesh with face occlusion).
   - Select any of the **20 eyewear designs** in the right rail without stopping the camera.
   - Toggle **Original** (Before/After), **478 Mesh** (landmark overlay), **Customize** drawer, **Resolution** (`480p` / `720p` / `1080p`), or **Capture Photo** (saved to IndexedDB).
3. **Photo Studio**: Drag and drop JPG, PNG, or WEBP portraits up to 12 MB, inspect alignment with the interactive **Before / After Reveal** slider, adjust fit offsets, and export PNG or JPEG.
4. **Eyewear Collection**: Browse all 20 designs with search, category/material/color filters, favorites, and detailed specification modals.
5. **Customization**: Customize frame material (8 finishes), frame color (10 swatches), lens tint (11 styles including gradient, clear blue-filter, and visual mirror simulation), opacity, reflection sheen, scale, and X/Y offsets independently.
6. **Smart Fit (Recommendations)**: Measure geometric ratios from a portrait or live camera session (`Width/Height`, `Jaw/Forehead`, `Cheek/Jaw`), inspect explainable frame suggestions and limitations, and try recommended frames in one click.
7. **Compare Studio**: Load a shared snapshot or uploaded portrait to compare Option A vs Option B side-by-side and export a merged PNG.
8. **Capture Gallery**: View, favorite, download, or delete photographs stored locally in browser IndexedDB.
9. **Performance Monitor**: Inspect real measured Display FPS, Tracking FPS, Inference Latency, Render Latency, Head Pose (`Yaw/Pitch/Roll`), Tracking Lifecycle state, and FastAPI backend connectivity.
10. **Settings**: Switch between Dark and Light themes, set default camera resolution, adjust One Euro Filter responsiveness, toggle optional backend fallback, reset defaults, or wipe all local browser storage.

---

## 3. Running V2.0 Legacy Baseline

The preserved V2.0 Streamlit & OpenCV CLI baseline remains available inside `legacy/v2/`:

```powershell
.\.venv\Scripts\python.exe -m streamlit run legacy\v2\app.py
```
