<div align="center">

# OCTO VISION V3.0

### Intelligent AR Eyewear Studio

**Real-Time Computer Vision | Virtual Eyewear Try-On | Augmented Reality**

![Version](https://img.shields.io/badge/Version-3.0-blueviolet?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-27338e?style=for-the-badge&logo=opencv&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-0097A7?style=for-the-badge)
![Three.js](https://img.shields.io/badge/Three.js-black?style=for-the-badge&logo=threedotjs)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

An intelligent, browser-first augmented reality application that transforms
live webcam feeds and portrait photographs into interactive virtual eyewear
experiences using advanced facial landmark tracking, computer vision,
and real-time 2D and 3D rendering.

[Overview](#overview) •
[Features](#key-features) •
[Architecture](#system-architecture) •
[Installation](#installation-and-setup) •
[Documentation](#documentation)

---

| Facial Landmarks | Eyewear Designs | Studio Screens | Rendering Modes |
| :---: | :---: | :---: | :---: |
| **478** | **20** | **10** | **2D + 3D** |

</div>

---

## Overview

OCTO VISION V3.0 is an advanced Digital Image Processing and
Computer Vision project designed to provide an interactive virtual
eyewear try-on experience.

The application integrates MediaPipe facial landmark detection,
OpenCV image processing, adaptive motion stabilization, facial
geometry analysis, and augmented reality rendering to accurately
position virtual eyewear on a user's face.

Unlike conventional applications that rely on basic face detection
and static image overlays, OCTO VISION incorporates dense facial
landmarks, head pose estimation, perspective-aware alignment,
customizable eyewear materials, and real-time performance monitoring.

The primary image processing pipeline operates locally within
the browser, with an optional FastAPI backend for additional
processing and recommendation services.

---

## Project Objectives

- Implement real-time webcam image acquisition.
- Detect and analyze 478 facial landmarks.
- Estimate facial geometry and six degrees of freedom head pose.
- Achieve responsive virtual eyewear alignment.
- Reduce tracking jitter using adaptive temporal filtering.
- Support multiple eyewear shapes, materials, and lens styles.
- Implement both 2D and 3D augmented reality rendering.
- Provide explainable facial geometry-based recommendations.
- Monitor computational performance and processing latency.
- Maintain a privacy-conscious, local-first architecture.

---

## Visual Showcase

### Before and After Image Processing

| Original Image | Virtual Eyewear Applied |
| :---: | :---: |
| ![Original Portrait](docs/showcase/demo-before.jpg) | ![AR Eyewear Result](docs/showcase/demo-after.png) |

Generate showcase images using:

```powershell
.\.venv\Scripts\python.exe scripts\generate_readme_showcase.py --style 01
```

Supported eyewear style IDs: `01` to `20`.

---

## Key Features

### 1. Real-Time Augmented Reality

- Live webcam image acquisition.
- Continuous facial landmark tracking.
- Automatic eyewear positioning.
- Real-time head movement adaptation.
- Camera switching and mirror mode.
- Pause, resume, and fullscreen support.
- 480p, 720p, and 1080p camera options.

### 2. Intelligent Facial Tracking

- MediaPipe Face Landmarker.
- 478-point facial landmark detection.
- Iris center identification.
- Facial transformation matrices.
- Facial geometry analysis.
- Six degrees of freedom head pose estimation.
- GPU-to-CPU inference fallback.

### 3. Dual Rendering Engine

**Mode A — 2D Perspective Rendering**

- HTML5 Canvas rendering.
- Perspective-aware alignment.
- Independent frame and lens layers.
- Alpha blending.
- Contact shadows.
- Lighting adaptation.

**Mode B — 3D WebGL Rendering**

- Three.js rendering engine.
- Procedural 3D eyewear geometry.
- Physically based rendering materials.
- Three-dimensional frames and temple arms.
- Depth-based facial occlusion approximation.
- Head orientation adaptation.

### 4. Advanced Motion Stabilization

The One Euro Filter adaptively smooths facial landmark movements
to reduce visual jitter while maintaining responsiveness during
rapid head movements.

The tracking lifecycle manages detection, temporary tracking loss,
reacquisition, and camera disconnection.

### 5. Eyewear Customization

- 20 distinct eyewear designs.
- 8 frame materials.
- 10 frame colors.
- 11 lens styles.
- Adjustable lens opacity.
- Tint intensity control.
- Reflection intensity.
- Eyewear scaling.
- Horizontal and vertical positioning.

### 6. Smart Fit Recommendations

- Facial proportion analysis.
- Interocular distance estimation.
- Jaw-to-forehead ratio analysis.
- Approximate face shape classification.
- Geometry-based eyewear recommendations.
- Top four recommendations and four alternatives.
- Explainable recommendation reasoning.

### 7. Image Export and Capture Gallery

- Real-time snapshot capture.
- PNG and JPEG image export.
- Before-and-after comparison.
- Side-by-side eyewear comparison.
- Persistent browser-based capture gallery.
- Favorite eyewear and image management.

---

## System Architecture

```mermaid
flowchart TD
    A[Webcam / Image Upload] --> B[Image Acquisition]
    B --> C[Image Normalization]
    C --> D[MediaPipe Face Landmarker]
    D --> E[478 Facial Landmarks]
    E --> F[Facial Geometry Analysis]
    E --> G[6-DoF Head Pose Estimation]
    F --> H[One Euro Filter]
    G --> H
    H --> I[Eyewear Alignment Engine]
    I --> J{Rendering Mode}
    J --> K[2D Canvas Rendering]
    J --> L[3D Three.js Rendering]
    K --> M[AR Visualization]
    L --> M
    M --> N[Image Capture and Export]
    N --> O[IndexedDB Gallery]
    F -.-> P[Optional FastAPI Backend]
    P -.-> Q[Smart Fit Recommendations]
```

---

## Digital Image Processing Techniques

| Technique | Application |
|---|---|
| Image Acquisition | Capturing webcam frames and uploaded images |
| Image Resizing | Normalizing frame resolution |
| Image Transformation | Aligning eyewear to facial geometry |
| Facial Landmark Detection | Identifying facial reference points |
| Geometric Analysis | Estimating facial proportions |
| Perspective Transformation | Adapting eyewear to head orientation |
| Alpha Blending | Combining eyewear with facial images |
| Temporal Filtering | Reducing tracking noise and jitter |
| Image Compositing | Combining frame, lens, and facial layers |
| Color Manipulation | Applying eyewear color and lens tint |
| Lighting Adaptation | Improving visual integration |
| Image Export | Generating processed PNG and JPEG images |

---

## Computer Vision Pipeline

### Stage 1 — Image Acquisition

Live video is captured using the browser MediaDevices API.

The system also accepts uploaded JPG, PNG, and WEBP images
with a maximum file size of 12 MB.

### Stage 2 — Facial Landmark Detection

MediaPipe Face Landmarker identifies 478 facial landmarks,
including iris centers, eye corners, nose bridge, forehead,
chin, cheekbones, temples, and jawline.

### Stage 3 — Head Pose Estimation

Facial transformation matrices and geometric estimation
are used to determine:

- Pitch
- Yaw
- Roll
- Translation
- Relative distance

The Python engine also supports OpenCV solvePnP-based
pose estimation.

### Stage 4 — Motion Stabilization

The One Euro Filter reduces temporal noise and improves
eyewear stability across consecutive frames.

### Stage 5 — Eyewear Alignment

Asset-specific calibration anchors and facial geometry
measurements are used to determine eyewear scale,
position, and orientation.

### Stage 6 — AR Rendering

The application renders virtual eyewear using either
2D Canvas or 3D Three.js WebGL rendering.

### Stage 7 — Output Generation

The processed image is displayed in the studio and can
be captured, exported, or stored locally in the gallery.

---

## Application Screens

| No. | Studio | Description |
| :---: |---|---|
| 01 | Home Dashboard | Central navigation and featured eyewear |
| 02 | Live AR Studio | Real-time webcam-based virtual try-on |
| 03 | Photo Try-On Studio | Uploaded portrait processing |
| 04 | Eyewear Collection | Browse and filter all eyewear designs |
| 05 | Customization Studio | Customize frames, lenses, and fitting |
| 06 | Smart Fit Recommendations | Facial geometry-based suggestions |
| 07 | Comparison Studio | Compare two eyewear styles |
| 08 | Capture Gallery | Manage locally stored images |
| 09 | Performance Monitor | Analyze FPS, latency, and tracking |
| 10 | Settings | Manage themes, camera, quality, and privacy |

The application supports dark and light themes,
persistent preferences, and interactive studio controls.

---

## Eyewear Catalog

| ID | Eyewear Design | Category |
| :---: |---|---|
| 01 | Classic Wayfarer | Wayfarer |
| 02 | Premium Aviator | Aviator |
| 03 | Vintage Round | Round |
| 04 | Cat Eye | Fashion |
| 05 | Modern Rectangle | Rectangle |
| 06 | Oversized Square | Square |
| 07 | Clubmaster Browline | Browline |
| 08 | Sports Wraparound | Sports |
| 09 | Retro Oval | Oval |
| 10 | Rimless | Minimalist |
| 11 | Futuristic Shield | Futuristic |
| 12 | Hexagonal | Geometric |
| 13 | Double Bridge | Aviator |
| 14 | Butterfly | Fashion |
| 15 | Geometric Octagonal | Geometric |
| 16 | Transparent Acetate | Wayfarer |
| 17 | Polarized Sports | Sports |
| 18 | Luxury Metal Frame | Luxury |
| 19 | Gradient Fashion | Fashion |
| 20 | Minimalist Titanium | Minimalist |

### Frame Materials

- Matte Plastic
- Glossy Acetate
- Gold Metal
- Silver Metal
- Brushed Titanium
- Transparent Acetate
- Tortoiseshell
- Carbon Fiber

### Frame Colors

- Obsidian Black
- Champagne Gold
- Brushed Silver
- Havana Brown
- Ivory White
- Cobalt Blue
- Forest Green
- Deep Burgundy
- Rose Gold
- Crystal Clear

### Lens Styles

- Classic Black
- Smoke Gray
- Warm Brown
- G-15 Green
- Ocean Blue
- Night Yellow
- Sunset Amber
- Violet Dusk
- Runway Gradient
- Iridium Mirror
- Clear Blue-Filter

Lens effects are visual simulations rather than
certified optical or polarization properties.

---

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| UI Framework | Tailwind CSS, Framer Motion |
| State Management | Zustand |
| Computer Vision | MediaPipe, OpenCV |
| Image Processing | NumPy, Pillow, OpenCV |
| 2D Rendering | HTML5 Canvas |
| 3D Rendering | Three.js, React Three Fiber |
| Backend | Python, FastAPI |
| API Validation | Pydantic |
| Server | Uvicorn |
| Local Storage | IndexedDB, LocalStorage |
| Unit Testing | Pytest, Vitest |
| End-to-End Testing | Playwright |
| Code Quality | ESLint, TypeScript |

---

## Version Comparison

| Feature | V2.0 | V3.0 |
|---|---|---|
| Face Detection | Haar Cascades | MediaPipe Face Landmarker |
| Facial Tracking | Bounding Boxes | 478 Landmarks |
| Eyewear Designs | 4 | 20 |
| Rendering | Basic 2D | Advanced 2D and 3D |
| Head Pose | Basic Roll and Scale | 6-DoF |
| Motion Smoothing | EMA | One Euro Filter |
| Frontend | Streamlit | React and TypeScript |
| Application Screens | 1 | 10 |
| Eyewear Customization | Limited | Advanced |
| Smart Recommendations | Not Available | Geometry-Based |
| Capture Persistence | Session-Based | IndexedDB |
| Webcam Processing | Server-Side | Browser-Side |
| Performance Monitoring | Limited | Dedicated Dashboard |

---

## Repository Structure

```text
Workshop DIP/
│
├── frontend/
│   ├── public/
│   │   ├── assets/
│   │   │   ├── eyewear/
│   │   │   └── thumbnails/
│   │   ├── models/
│   │   └── wasm/
│   ├── src/
│   │   ├── components/
│   │   ├── data/
│   │   ├── geometry/
│   │   ├── rendering/
│   │   ├── screens/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── styles/
│   │   ├── tracking/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tests/
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── data/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── requirements-mediapipe.txt
│
├── engine/
│   ├── face_geometry.py
│   ├── head_pose.py
│   ├── eyewear_alignment.py
│   ├── motion_smoothing.py
│   ├── alpha_blending.py
│   └── image_processing.py
│
├── scripts/
│   ├── setup.ps1
│   ├── start.ps1
│   ├── validate.ps1
│   ├── generate_assets.py
│   ├── download_models.py
│   └── validate_assets.py
│
├── docs/
│   ├── showcase/
│   ├── CURRENT_PROJECT_AUDIT.md
│   ├── V3_IMPLEMENTATION_PLAN.md
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── ASSET_LICENSES.md
│   ├── USER_GUIDE.md
│   └── VALIDATION_REPORT.md
│
├── tests/
│   └── test_engine.py
├── legacy/
│   └── v2/
├── sunglasses.py
├── app.py
├── main.py
├── test_sunglasses.py
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation and Setup

### Prerequisites

- Windows 10 or Windows 11
- Python 3.10+ compatible with project dependencies
- Node.js 22 or newer, subject to frontend requirements
- npm
- Modern web browser
- Webcam for live AR functionality
- Internet connection for initial dependency installation

### Step 1 — Open Project Directory

```powershell
cd "C:\Users\admin\Downloads\Workshop DIP"
```

### Step 2 — Automated Installation

```powershell
.\scripts\setup.ps1
```

The setup script handles:

- Python virtual environment creation.
- Backend dependency installation.
- Frontend dependency installation.
- Eyewear asset generation.
- MediaPipe model downloading.
- WASM runtime preparation.
- Asset validation.

### Step 3 — Start Application

```powershell
.\scripts\start.ps1
```

### Step 4 — Access Application

| Service | URL |
|---|---|
| Frontend Studio | http://localhost:5173 |
| FastAPI Backend | http://127.0.0.1:8000 |
| Swagger API Documentation | http://127.0.0.1:8000/docs |
| Backend Health Check | http://127.0.0.1:8000/api/health |

---

## Manual Startup

### Terminal 1 — Backend

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

### Terminal 2 — Frontend

```powershell
cd frontend
npm run dev
```

The backend is optional for the primary browser-based
tracking and rendering pipeline.

---

## How to Use

1. Launch the application.
2. Open the frontend in a supported browser.
3. Select Live AR Studio or Photo Try-On Studio.
4. Allow webcam access or upload a portrait.
5. Choose an eyewear design.
6. Select 2D AR or 3D WebGL rendering.
7. Customize frame material, color, and lens style.
8. Adjust eyewear position and scale if necessary.
9. Capture the processed image.
10. Export the result or access the Capture Gallery.

---

## Backend API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Backend health status |
| GET | `/api/v1/eyewear` | Retrieve eyewear catalog |
| GET | `/api/v1/eyewear/{id}` | Retrieve individual eyewear |
| POST | `/api/v1/image/process` | Process uploaded image |
| POST | `/api/v1/recommendations` | Generate fit recommendations |
| GET | `/api/v1/system/info` | Retrieve system diagnostics |

Interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

---

## Performance Monitoring

The Performance & Tracking Monitor provides measurements
for the following parameters:

| Metric | Description |
|---|---|
| Display FPS | Viewport refresh performance |
| Tracking FPS | Facial landmark tracking frequency |
| Inference Latency | Landmark model processing time |
| Render Latency | AR rendering execution time |
| Total Frame Time | Overall frame processing duration |
| Camera Resolution | Active image acquisition resolution |
| Head Pose | Pitch, yaw, and roll |
| Landmark Stability | Tracking consistency |
| Tracking State | Current lifecycle status |
| Backend Health | API service availability |

### Theoretical Frame-Time Targets

| Frame Rate | Frame-Time Budget |
| :---: | :---: |
| 24 FPS | 41.67 ms |
| 30 FPS | 33.33 ms |
| 60 FPS | 16.67 ms |
| 120 FPS | 8.33 ms |

These values represent theoretical frame-time budgets,
not measured application benchmark results.

Actual performance depends on hardware, camera resolution,
browser capabilities, lighting conditions, and rendering mode.

---

## Testing and Validation

### Complete Validation

```powershell
.\scripts\validate.ps1
```

### End-to-End Validation

```powershell
.\scripts\validate.ps1 -RunE2E
```

### Python Unit and API Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -q test_sunglasses.py tests/test_engine.py backend/tests/test_api.py
```

### Asset Validation

```powershell
.\.venv\Scripts\python.exe scripts\validate_assets.py
```

### Frontend Validation

```powershell
cd frontend
npm run lint
npm run test
npm run build
```

### Playwright Browser Setup

```powershell
npx playwright install chromium
npm run test:e2e
```

Refer to the validation report for recorded test results.

---

## Privacy and Security

OCTO VISION follows a local-first processing architecture
to minimize unnecessary transmission of facial data.

- Webcam frames are processed locally by default.
- Facial landmarks are not automatically uploaded.
- Camera access requires browser permission.
- Captured images are stored locally using IndexedDB.
- User preferences are stored using LocalStorage.
- Backend uploads enforce file type and size validation.
- Backend CORS defaults are restricted to local origins.
- Users can delete locally stored gallery data.
- No facial identity recognition or sensitive demographic
  classification is implemented.

---

## Known Limitations

- Tracking performance depends on lighting and camera quality.
- Extreme head orientations may reduce alignment accuracy.
- Eyewear assets use original vector and procedural geometry
  rather than calibrated commercial 3D models.
- The 3D occlusion system uses an ellipsoid approximation.
- Mirrored and polarized lens effects are visual simulations.
- Facial geometry-based recommendations are approximate.
- The application does not certify physical eyewear fit,
  prescription compatibility, or optical protection.

---

## Legacy V2.0 Application

The original Streamlit and OpenCV application is preserved
inside the `legacy/v2/` directory.

### Streamlit Mode

```powershell
.\.venv\Scripts\python.exe -m streamlit run legacy\v2\app.py
```

### Image Processing Mode

```powershell
.\.venv\Scripts\python.exe main.py --image images\photo.jpg --style Aviator --output output.png
```

### Webcam Mode

```powershell
.\.venv\Scripts\python.exe main.py --webcam --style Classic
```

---

## Troubleshooting

| Issue | Suggested Solution |
|---|---|
| Python executable unavailable | Use the virtual environment Python executable |
| Pip execution error | Use `python.exe -m pip` through the virtual environment |
| Webcam access denied | Enable browser camera permissions |
| Black camera preview | Close other applications using the camera |
| OpenCV access denied | Stop existing Python and Streamlit processes |
| Missing MediaPipe assets | Run the setup or model download script |
| Frontend dependencies missing | Run `npm install` inside frontend |
| Playwright browser missing | Run `npx playwright install chromium` |

---

## Future Roadmap

The following features are proposed for future development.

- [ ] Photorealistic GLB and glTF eyewear models.
- [ ] Dynamic facial mesh-based occlusion.
- [ ] Advanced physically based lighting.
- [ ] Mobile device performance optimization.
- [ ] Adaptive rendering quality.
- [ ] Improved facial alignment evaluation.
- [ ] Cross-browser performance benchmarking.
- [ ] Enhanced three-dimensional eyewear fitting.
- [ ] Expanded eyewear and material catalog.

---

## Real-World Applications

| Industry | Application |
|---|---|
| E-Commerce | Virtual eyewear product previews |
| Retail | Interactive digital fitting studios |
| Fashion | Personalized eyewear visualization |
| Computer Vision | Facial tracking and geometry research |
| Augmented Reality | Real-time digital object integration |
| Education | Digital Image Processing demonstrations |
| Human-Computer Interaction | Camera-based interactive interfaces |

---

## Documentation

- [Current Project Audit](docs/CURRENT_PROJECT_AUDIT.md)
- [V3.0 Implementation Plan](docs/V3_IMPLEMENTATION_PLAN.md)
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Asset Licenses](docs/ASSET_LICENSES.md)
- [User Guide](docs/USER_GUIDE.md)
- [Validation Report](docs/VALIDATION_REPORT.md)

---

## Academic Significance

OCTO VISION V3.0 demonstrates the practical integration of
Digital Image Processing, Artificial Intelligence, Computer Vision,
facial geometry, and Augmented Reality.

The project illustrates how theoretical image processing
techniques can be transformed into a real-time interactive
application through modern frontend technologies, pretrained
vision models, computational geometry, and rendering engines.

---

## Developer

**JEYAARIKARAN P**

Artificial Intelligence and Machine Learning

Saveetha Engineering College

**Project Domain:** Digital Image Processing, Computer Vision,
Artificial Intelligence and Augmented Reality.

---

## Acknowledgements

- Google MediaPipe
- OpenCV
- Three.js
- React
- FastAPI
- Python Open-Source Community
- Saveetha Engineering College

---

## Asset Licensing

Refer to [Asset Licenses and Provenance](docs/ASSET_LICENSES.md)
for information regarding third-party models and artwork.

Review the repository licensing terms before redistributing
the application or its assets.

---

<div align="center">

## OCTO VISION V3.0

### Where Computer Vision Meets Augmented Reality

**Intelligent Tracking • Precision Rendering • Personalized Eyewear**

If you find this project useful, consider giving the repository a star.

</div>
