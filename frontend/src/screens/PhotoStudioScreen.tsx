import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, Sparkles } from 'lucide-react';
import { CustomizerControls } from '../components/CustomizerControls';
import { EyewearArtwork } from '../components/EyewearArtwork';
import { EYEWEAR_CATALOG, findEyewearById } from '../data/eyewearCatalog';
import { computeEyewearPlacement } from '../geometry/eyewearAlignment';
import { computeFacialGeometry, normalizedToPixelLandmarks } from '../geometry/facialGeometry';
import { draw2DEyewear, drawLandmarkGuides, sampleFaceLightingMultiplier } from '../rendering/render2DEyewear';
import { processImageOnBackend } from '../services/apiClient';
import { useStudioStore } from '../stores/studioStore';
import { sharedFaceLandmarker } from '../tracking/faceLandmarkerService';
import { decomposeTransformationMatrix, estimateHeadPoseFromGeometry } from '../tracking/headPose';

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function PhotoStudioScreen() {
  const {
    selectedEyewearId,
    selectEyewear,
    customization,
    showLandmarks,
    setShowLandmarks,
    settings,
    resetFitOffsets,
    addCapture,
    setSharedPhotoDataUrl,
    pushToast,
  } = useStudioStore();

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [facesFound, setFacesFound] = useState<number | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const activeDesign = findEyewearById(selectedEyewearId);

  const handleFile = (file: File | undefined) => {
    setStatusError(null);
    if (!file) return;
    if (!ALLOWED_MIME.has(file.type)) {
      setStatusError('Unsupported image format. Please upload a JPG, PNG, or WEBP portrait.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setStatusError('File exceeds 12 MB size limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : null;
      setSourceFile(file);
      setSourceUrl(url);
      if (url) setSharedPhotoDataUrl(url);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!sourceUrl) return;
    let cancelled = false;

    const run = async () => {
      setProcessing(true);
      setStatusError(null);
      try {
        const img = new Image();
        img.src = sourceUrl;
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Could not decode image file.'));
        });
        if (cancelled) return;
        imgRef.current = img;

        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);

        let detected = 0;
        try {
          const res = await sharedFaceLandmarker.detectImage(img);
          if (cancelled) return;
          const rect = { x: 0, y: 0, width: w, height: h };
          detected = res.faceLandmarks?.length ?? 0;

          res.faceLandmarks?.forEach((rawLm, idx) => {
            const px = normalizedToPixelLandmarks(rawLm, rect, false);
            const geo = computeFacialGeometry(px);
            const matrix = res.facialTransformationMatrixes?.[idx]?.data;
            const pose = matrix
              ? decomposeTransformationMatrix(Array.from(matrix), false)
              : estimateHeadPoseFromGeometry(geo, w);
            const placement = computeEyewearPlacement(activeDesign, geo, pose, customization);
            const light = sampleFaceLightingMultiplier(ctx, geo);
            draw2DEyewear(ctx, activeDesign, placement, customization, light);
            if (showLandmarks) drawLandmarkGuides(ctx, geo, px);
          });
        } catch (mpErr) {
          if (settings.allowBackendFallback && sourceFile) {
            const apiRes = await processImageOnBackend(
              sourceFile,
              activeDesign.id,
              customization.frameScale,
              customization.lensOpacity,
              customization.frameColor,
              customization.lensStyle,
            );
            if (apiRes && !cancelled) {
              setFacesFound(apiRes.facesDetected);
              setProcessedUrl(`data:image/png;base64,${apiRes.imageBase64Png}`);
              setProcessing(false);
              return;
            }
          }
          throw mpErr;
        }

        if (!cancelled) {
          setFacesFound(detected);
          setProcessedUrl(canvas.toDataURL('image/png'));
        }
      } catch (err) {
        if (!cancelled) {
          setStatusError(err instanceof Error ? err.message : 'Unable to process image.');
        }
      } finally {
        if (!cancelled) setProcessing(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [activeDesign, customization, settings.allowBackendFallback, showLandmarks, sourceFile, sourceUrl]);

  const handleSaveAndDownload = async (format: 'png' | 'jpeg') => {
    if (!processedUrl) return;
    let exportUrl = processedUrl;
    if (format === 'jpeg' && imgRef.current) {
      const img = new Image();
      img.src = processedUrl;
      await new Promise<void>((r) => {
        img.onload = () => r();
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      exportUrl = c.toDataURL('image/jpeg', 0.94);
    }

    const link = document.createElement('a');
    link.href = exportUrl;
    link.download = `octo-vision-${activeDesign.slug}.${format}`;
    link.click();

    await addCapture({
      id: `photo-${Date.now()}`,
      createdAt: new Date().toISOString(),
      eyewearId: activeDesign.id,
      eyewearName: activeDesign.name,
      frameColor: customization.frameColor,
      lensStyle: customization.lensStyle,
      renderMode: '2d',
      dataUrl: processedUrl,
      favorite: false,
      width: imgRef.current?.naturalWidth ?? 0,
      height: imgRef.current?.naturalHeight ?? 0,
    });
    pushToast('success', 'Exported portrait and saved to Capture Gallery');
  };

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Photo Try-On Studio</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Upload a high-resolution portrait for automatic 478-landmark fitting and before/after comparison.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white shadow">
          <Upload className="h-4 w-4" />
          Upload Portrait
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>
      </div>

      {statusError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200" role="alert">
          {statusError}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="surface-card space-y-4 rounded-2xl p-4">
          {!sourceUrl ? (
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className="flex min-h-[380px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-8 text-center transition hover:border-cyan-400/60"
            >
              <Upload className="mb-3 h-9 w-9 text-cyan-400" />
              <div className="text-base font-bold">Drag &amp; drop a portrait here</div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Supports JPG, PNG, and WEBP up to 12 MB</p>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {processing
                    ? 'Detecting facial landmarks...'
                    : facesFound === 0
                    ? 'No face detected — try a clearer frontal portrait.'
                    : `Detected ${facesFound ?? 0} face(s)`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLandmarks(!showLandmarks)}
                    className="elevated-card rounded-lg px-2.5 py-1 text-xs"
                  >
                    {showLandmarks ? 'Hide Landmarks' : 'Show Landmarks'}
                  </button>
                  <button
                    type="button"
                    onClick={resetFitOffsets}
                    className="elevated-card inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset Fit
                  </button>
                </div>
              </div>

              {/* Interactive Before / After Comparison Slider */}
              <div className="relative overflow-hidden rounded-xl bg-black">
                <img src={processedUrl ?? sourceUrl} alt="Processed portrait" className="block max-h-[540px] w-full object-contain" />
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img src={sourceUrl} alt="Original portrait" className="block max-h-[540px] w-full object-contain" />
                </div>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
                  style={{ left: `${splitPct}%` }}
                />
                <span className="absolute top-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                  BEFORE
                </span>
                <span className="absolute top-2 right-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                  AFTER ({activeDesign.name})
                </span>
              </div>

              <label className="block text-xs">
                <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
                  <span>Before / After Reveal</span>
                  <span>{splitPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={splitPct}
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveAndDownload('png')}
                  disabled={!processedUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> Export PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveAndDownload('jpeg')}
                  disabled={!processedUrl}
                  className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5 text-cyan-400" /> Export JPEG
                </button>
              </div>
            </>
          )}
        </div>

        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-4">
            <h2 className="mb-2 text-sm font-bold">Select Design</h2>
            <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {EYEWEAR_CATALOG.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectEyewear(item.id)}
                  className={`rounded-xl p-2 text-left text-xs ${
                    item.id === selectedEyewearId
                      ? 'bg-violet-600/20 ring-1 ring-cyan-400'
                      : 'elevated-card'
                  }`}
                >
                  <div className="mb-1 rounded bg-[#0B1120] p-1">
                    <EyewearArtwork design={item} />
                  </div>
                  <div className="truncate font-semibold">{item.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="surface-card rounded-2xl p-4">
            <h2 className="mb-3 text-sm font-bold">Fit &amp; Appearance</h2>
            <CustomizerControls compact />
          </div>
        </div>
      </div>
    </div>
  );
}
