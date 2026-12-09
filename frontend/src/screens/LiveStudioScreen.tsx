import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Columns2,
  Eye,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  Sliders,
  Box,
  Layers,
  Sparkles,
} from 'lucide-react';
import { CustomizerControls } from '../components/CustomizerControls';
import { EyewearArtwork } from '../components/EyewearArtwork';
import { EYEWEAR_CATALOG, findEyewearById } from '../data/eyewearCatalog';
import { computeEyewearPlacement, type EyewearPlacement } from '../geometry/eyewearAlignment';
import {
  computeContainRect,
  computeFacialGeometry,
  normalizedToPixelLandmarks,
} from '../geometry/facialGeometry';
import { draw2DEyewear, drawLandmarkGuides, sampleFaceLightingMultiplier } from '../rendering/render2DEyewear';
import { ThreeEyewearOverlay } from '../rendering/ThreeEyewearScene';
import { useStudioStore, type ResolutionPreset } from '../stores/studioStore';
import { sharedFaceLandmarker } from '../tracking/faceLandmarkerService';
import { decomposeTransformationMatrix, estimateHeadPoseFromGeometry } from '../tracking/headPose';
import { EyewearPoseStabilizer, TrackingLifecycleController } from '../tracking/oneEuroFilter';

const RESOLUTION_CONSTRAINTS: Record<ResolutionPreset, { width: number; height: number }> = {
  '480p': { width: 640, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
};

export function LiveStudioScreen() {
  const {
    selectedEyewearId,
    selectEyewear,
    renderMode,
    setRenderMode,
    showLandmarks,
    setShowLandmarks,
    beforeAfterMode,
    setBeforeAfterMode,
    customization,
    settings,
    updateSettings,
    telemetry,
    updateTelemetry,
    addCapture,
    setSharedPhotoDataUrl,
    pushToast,
  } = useStudioStore();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const stabilizerRef = useRef<EyewearPoseStabilizer>(new EyewearPoseStabilizer());
  const lifecycleRef = useRef<TrackingLifecycleController>(new TrackingLifecycleController(6));
  const lastVideoTimeRef = useRef<number>(-1);
  const lastFrameTickRef = useRef<number>(performance.now());
  const fpsEmaRef = useRef<number>(0);
  const lastInferenceMsRef = useRef<number>(0);

  const [cameraActive, setCameraActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [initializingModel, setInitializingModel] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [showDrawer, setShowDrawer] = useState(false);
  const [livePlacement3D, setLivePlacement3D] = useState<EyewearPlacement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 720 });

  const activeDesign = findEyewearById(selectedEyewearId);

  // Sync stabilizer tuning whenever Settings responsiveness changes.
  useEffect(() => {
    stabilizerRef.current.setResponsiveness(settings.smoothingResponsiveness);
  }, [settings.smoothingResponsiveness]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    lifecycleRef.current.setDisconnected();
    stabilizerRef.current.reset();
    setCameraActive(false);
    setPaused(false);
    setLivePlacement3D(null);
    updateTelemetry({
      displayFps: 0,
      trackingFps: 0,
      faceDetected: false,
      faceCount: 0,
      lifecycle: 'DISCONNECTED',
      cameraResolution: 'Stopped',
    });
  }, [updateTelemetry]);

  const enumerateCameras = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices(list.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore enumeration limitations before permission grant.
    }
  }, []);

  const startCamera = useCallback(
    async (deviceOverride?: string, resOverride?: ResolutionPreset) => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Browser MediaDevices API is unavailable in this context (requires HTTPS or localhost).');
        return;
      }

      stopCamera();
      setInitializingModel(true);
      try {
        await sharedFaceLandmarker.ensureInitialized('VIDEO', 2);
      } catch (err) {
        setInitializingModel(false);
        setCameraError(
          `Failed to load MediaPipe Face Landmarker: ${err instanceof Error ? err.message : 'Unknown error'}. Check network or run scripts/download_models.py.`,
        );
        return;
      }

      const targetRes = resOverride ?? settings.resolution;
      const dims = RESOLUTION_CONSTRAINTS[targetRes];
      const devId = deviceOverride ?? selectedDeviceId;

      try {
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: {
            ...(devId ? { deviceId: { exact: devId } } : { facingMode: 'user' }),
            width: { ideal: dims.width },
            height: { ideal: dims.height },
          },
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            setCameraError('Camera device disconnected.');
            stopCamera();
          };
        }

        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play();
        await enumerateCameras();

        lifecycleRef.current.setSearching();
        setCameraActive(true);
        setPaused(false);
        setInitializingModel(false);
        updateTelemetry({
          cameraResolution: `${video.videoWidth}x${video.videoHeight}`,
          lifecycle: 'SEARCHING',
        });
      } catch (err) {
        setInitializingModel(false);
        stopCamera();
        const message =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow webcam access in browser settings or use Photo Studio.'
            : err instanceof DOMException && err.name === 'NotFoundError'
            ? 'No webcam device detected on this machine.'
            : `Could not start camera: ${err instanceof Error ? err.message : 'Unknown error'}`;
        setCameraError(message);
      }
    },
    [enumerateCameras, selectedDeviceId, settings.resolution, stopCamera, updateTelemetry],
  );

  // Release camera tracks when navigating away from Live Studio.
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Real-time tracking & rendering loop.
  useEffect(() => {
    if (!cameraActive) return;
    let active = true;

    const tick = () => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2 && !paused) {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        if (canvas.width !== vw || canvas.height !== vh) {
          canvas.width = vw;
          canvas.height = vh;
          setViewportSize({ width: vw, height: vh });
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const frameStart = performance.now();
          ctx.save();
          if (settings.mirrorPreview) {
            ctx.translate(vw, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(video, 0, 0, vw, vh);
          ctx.restore();

          let inferenceMs = lastInferenceMsRef.current;
          let renderMs = 0;

          if (video.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = video.currentTime;
            const tInf0 = performance.now();
            const res = sharedFaceLandmarker.detectVideo(video, tInf0);
            inferenceMs = performance.now() - tInf0;
            lastInferenceMsRef.current = inferenceMs;

            const hasFace = Boolean(res?.faceLandmarks && res.faceLandmarks.length > 0);
            const { lifecycle, visibilityAlpha } = lifecycleRef.current.step(hasFace);

            if (hasFace && res) {
              const rect = computeContainRect(vw, vh, vw, vh);
              const tRend0 = performance.now();
              let primaryPlacement: EyewearPlacement | null = null;

              res.faceLandmarks.forEach((rawLm, idx) => {
                const pxLm = normalizedToPixelLandmarks(rawLm, rect, settings.mirrorPreview);
                const geo = computeFacialGeometry(pxLm);
                const matrix = res.facialTransformationMatrixes?.[idx]?.data;
                const pose = matrix
                  ? decomposeTransformationMatrix(Array.from(matrix), settings.mirrorPreview)
                  : estimateHeadPoseFromGeometry(geo, vw);

                let placement: EyewearPlacement;
                if (idx === 0) {
                  const rawAnchorX = geo.eyeCenter[0] * 0.72 + geo.noseBridge[0] * 0.28;
                  const rawAnchorY = geo.eyeCenter[1] * 0.76 + geo.noseBridge[1] * 0.24;
                  const { stabilized, stabilityScore } = stabilizerRef.current.update(
                    {
                      centerX: rawAnchorX,
                      centerY: rawAnchorY,
                      interocularPx: geo.interocularPx,
                      templeDistPx: geo.templeDistancePx,
                      rollDeg: geo.eyeRollDeg,
                      pitchDeg: pose.pitchDeg,
                      yawDeg: pose.yawDeg,
                      relDistance: pose.relativeDistance,
                    },
                    frameStart,
                  );
                  placement = computeEyewearPlacement(activeDesign, geo, pose, customization, stabilized);
                  placement = { ...placement, visibilityAlpha: placement.visibilityAlpha * visibilityAlpha };
                  primaryPlacement = placement;

                  updateTelemetry({
                    faceDetected: true,
                    faceCount: res.faceLandmarks.length,
                    lifecycle,
                    pose,
                    geometry: geo,
                    landmarkStability: stabilityScore,
                    confidenceLabel: `${sharedFaceLandmarker.getInfo().delegate} • 478 pts`,
                  });
                } else {
                  placement = computeEyewearPlacement(activeDesign, geo, pose, customization);
                  placement = { ...placement, visibilityAlpha: placement.visibilityAlpha * visibilityAlpha };
                }

                if (!beforeAfterMode && renderMode === '2d') {
                  const lightGain = sampleFaceLightingMultiplier(ctx, geo);
                  draw2DEyewear(ctx, activeDesign, placement, customization, lightGain);
                }
                if (showLandmarks) {
                  drawLandmarkGuides(ctx, geo, pxLm);
                }
              });

              if (renderMode === '3d' && !beforeAfterMode) {
                setLivePlacement3D(primaryPlacement);
              } else {
                setLivePlacement3D(null);
              }
              renderMs = performance.now() - tRend0;
            } else {
              if (visibilityAlpha <= 0.01) {
                stabilizerRef.current.reset();
                setLivePlacement3D(null);
              }
              updateTelemetry({
                faceDetected: false,
                faceCount: 0,
                lifecycle,
                pose: null,
                landmarkStability: 0,
              });
            }
          }

          const now = performance.now();
          const dt = Math.max(1, now - lastFrameTickRef.current);
          lastFrameTickRef.current = now;
          const instFps = 1000 / dt;
          fpsEmaRef.current = fpsEmaRef.current === 0 ? instFps : fpsEmaRef.current * 0.85 + instFps * 0.15;

          updateTelemetry({
            displayFps: fpsEmaRef.current,
            trackingFps: inferenceMs > 0 ? Math.min(fpsEmaRef.current, 1000 / Math.max(4, inferenceMs)) : fpsEmaRef.current,
            inferenceMs,
            renderMs,
            totalLatencyMs: now - frameStart,
            cameraResolution: `${vw}x${vh}`,
            renderMode,
          });
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [
    activeDesign,
    beforeAfterMode,
    cameraActive,
    customization,
    paused,
    renderMode,
    settings.mirrorPreview,
    showLandmarks,
    updateTelemetry,
  ]);

  const handleCapture = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setSharedPhotoDataUrl(dataUrl);
    await addCapture({
      id: `cap-${Date.now()}`,
      createdAt: new Date().toISOString(),
      eyewearId: activeDesign.id,
      eyewearName: activeDesign.name,
      frameColor: customization.frameColor,
      lensStyle: customization.lensStyle,
      renderMode,
      dataUrl,
      favorite: false,
      width: canvas.width,
      height: canvas.height,
    });
    pushToast('success', `Saved ${activeDesign.name} capture to Gallery`);
  };

  const handleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  return (
    <div className="space-y-4">
      {/* Studio Toolbar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              disabled={initializingModel}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
              {initializingModel ? 'Loading Face Landmarker...' : 'Start Camera'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
            >
              <CameraOff className="h-4 w-4" />
              Stop Camera
            </button>
          )}

          {cameraActive && (
            <>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium"
              >
                {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-400" />}
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={() => void handleCapture()}
                className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-cyan-400 hover:border-cyan-400/60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Capture Photo
              </button>
            </>
          )}

          {devices.length > 1 && (
            <button
              type="button"
              onClick={() => {
                const idx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
                const next = devices[(idx + 1) % devices.length];
                setSelectedDeviceId(next.deviceId);
                if (cameraActive) void startCamera(next.deviceId);
              }}
              className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Switch Camera
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="elevated-card inline-flex rounded-xl p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setRenderMode('2d')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                renderMode === '2d' ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              2D AR
            </button>
            <button
              type="button"
              onClick={() => setRenderMode('3d')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                renderMode === '3d' ? 'bg-cyan-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D WebGL
            </button>
          </div>

          <select
            aria-label="Camera Resolution"
            value={settings.resolution}
            onChange={(e) => {
              const res = e.target.value as ResolutionPreset;
              updateSettings({ resolution: res });
              if (cameraActive) void startCamera(undefined, res);
            }}
            className="elevated-card rounded-xl px-2.5 py-1.5 text-xs"
          >
            <option value="480p">480p</option>
            <option value="720p">720p</option>
            <option value="1080p">1080p</option>
          </select>

          <button
            type="button"
            onClick={() => setBeforeAfterMode(!beforeAfterMode)}
            className={`elevated-card inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium ${
              beforeAfterMode ? 'border-cyan-400 text-cyan-300' : ''
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Original
          </button>

          <button
            type="button"
            onClick={() => setShowLandmarks(!showLandmarks)}
            className={`elevated-card inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium ${
              showLandmarks ? 'border-emerald-400 text-emerald-300' : ''
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            478 Mesh
          </button>

          <button
            type="button"
            onClick={() => setShowDrawer((d) => !d)}
            className={`elevated-card inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium ${
              showDrawer ? 'border-violet-400 text-violet-300' : ''
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Customize
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            className="elevated-card rounded-xl p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Toggle Fullscreen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200" role="alert">
          {cameraError}
        </div>
      )}

      {/* Main Viewport + Side Eyewear Rail */}
      <div className="grid gap-4 lg:grid-cols-[1fr_290px]">
        <div className="space-y-3">
          <div
            ref={stageRef}
            className="surface-card relative flex min-h-[420px] items-center justify-center overflow-hidden rounded-2xl bg-black"
          >
            <video ref={videoRef} playsInline muted className="hidden" />
            <canvas ref={canvasRef} className={`max-h-[70vh] w-full object-contain ${cameraActive ? 'block' : 'hidden'}`} />

            {cameraActive && renderMode === '3d' && !beforeAfterMode && (
              <ThreeEyewearOverlay
                design={activeDesign}
                placement={livePlacement3D}
                custom={customization}
                viewportWidth={viewportSize.width}
                viewportHeight={viewportSize.height}
              />
            )}

            {!cameraActive && (
              <div className="max-w-md space-y-3 p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/20 text-cyan-400">
                  <Camera className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-white">Live AR Viewport Ready</h2>
                <p className="text-xs leading-relaxed text-slate-400">
                  Click <strong>Start Camera</strong> to run local MediaPipe 478-landmark tracking at up to
                  30+ FPS. Switch any of the 20 eyewear designs instantaneously without restarting your camera.
                </p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Enable Webcam &amp; Try {activeDesign.name}
                </button>
              </div>
            )}

            {cameraActive && (
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                  {telemetry.lifecycle}
                </span>
                <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 backdrop-blur">
                  {telemetry.displayFps.toFixed(1)} FPS &bull; {telemetry.cameraResolution}
                </span>
                {telemetry.pose && (
                  <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
                    Yaw {telemetry.pose.yawDeg.toFixed(0)}° &bull; Pitch {telemetry.pose.pitchDeg.toFixed(0)}°
                  </span>
                )}
              </div>
            )}
          </div>

          {showDrawer && (
            <div className="surface-card rounded-2xl p-4">
              <CustomizerControls />
            </div>
          )}
        </div>

        {/* Instant Eyewear Switcher Rail */}
        <div className="surface-card flex max-h-[70vh] flex-col rounded-2xl p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Instant Try-On ({EYEWEAR_CATALOG.length})
            </span>
            <span className="text-[11px] text-cyan-400">{activeDesign.category}</span>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {EYEWEAR_CATALOG.map((item) => {
              const selected = item.id === selectedEyewearId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectEyewear(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition ${
                    selected
                      ? 'bg-gradient-to-r from-violet-600/25 to-cyan-500/15 ring-1 ring-cyan-400'
                      : 'elevated-card hover:border-violet-500/40'
                  }`}
                >
                  <div className="w-20 shrink-0 rounded-lg bg-[#0B1120] p-1">
                    <EyewearArtwork design={item} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{item.name}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{item.category}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
