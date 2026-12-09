import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Upload } from 'lucide-react';
import { EYEWEAR_CATALOG, findEyewearById } from '../data/eyewearCatalog';
import { FRAME_COLORS, LENS_STYLES } from '../data/materials';
import { computeEyewearPlacement } from '../geometry/eyewearAlignment';
import { computeFacialGeometry, normalizedToPixelLandmarks } from '../geometry/facialGeometry';
import { draw2DEyewear, sampleFaceLightingMultiplier } from '../rendering/render2DEyewear';
import { useStudioStore } from '../stores/studioStore';
import { sharedFaceLandmarker } from '../tracking/faceLandmarkerService';
import { decomposeTransformationMatrix, estimateHeadPoseFromGeometry } from '../tracking/headPose';
import type { FrameColorId, LensStyleId } from '../types/eyewear';

export function ComparisonScreen() {
  const { sharedPhotoDataUrl, setSharedPhotoDataUrl, selectEyewear, setScreen, pushToast } = useStudioStore();
  const [leftId, setLeftId] = useState('01');
  const [rightId, setRightId] = useState('02');
  const [leftColor, setLeftColor] = useState<FrameColorId>('black');
  const [rightColor, setRightColor] = useState<FrameColorId>('gold');
  const [leftLens, setLeftLens] = useState<LensStyleId>('classic-black');
  const [rightLens, setRightLens] = useState<LensStyleId>('green');
  const [leftOut, setLeftOut] = useState<string | null>(null);
  const [rightOut, setRightOut] = useState<string | null>(null);
  const [preferred, setPreferred] = useState<'A' | 'B' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSharedPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!sharedPhotoDataUrl) return;
    let cancelled = false;

    const renderBoth = async () => {
      setErrorMsg(null);
      try {
        const img = new Image();
        img.src = sharedPhotoDataUrl;
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Could not load comparison image.'));
        });
        if (cancelled) return;

        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const lmRes = await sharedFaceLandmarker.detectImage(img);
        if (cancelled) return;
        if (!lmRes.faceLandmarks || lmRes.faceLandmarks.length === 0) {
          setErrorMsg('No face detected in the shared snapshot.');
          setLeftOut(sharedPhotoDataUrl);
          setRightOut(sharedPhotoDataUrl);
          return;
        }

        const renderSide = (id: string, color: FrameColorId, lens: LensStyleId) => {
          const design = findEyewearById(id);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return sharedPhotoDataUrl;
          ctx.drawImage(img, 0, 0, w, h);

          lmRes.faceLandmarks.forEach((rawLm, idx) => {
            const px = normalizedToPixelLandmarks(rawLm, { x: 0, y: 0, width: w, height: h });
            const geo = computeFacialGeometry(px);
            const mat = lmRes.facialTransformationMatrixes?.[idx]?.data;
            const pose = mat ? decomposeTransformationMatrix(Array.from(mat)) : estimateHeadPoseFromGeometry(geo, w);
            const placement = computeEyewearPlacement(design, geo, pose, {
              frameScale: 1,
              offsetX: 0,
              offsetY: 0,
              rotationDeg: 0,
            });
            const gain = sampleFaceLightingMultiplier(ctx, geo);
            draw2DEyewear(
              ctx,
              design,
              placement,
              {
                frameMaterial: design.materialType,
                frameColor: color,
                lensStyle: lens,
                lensOpacity: design.lensTransparency,
                tintIntensity: 1,
                reflectionIntensity: 0.72,
                frameScale: 1,
                offsetX: 0,
                offsetY: 0,
                rotationDeg: 0,
                renderQuality: 'high',
              },
              gain,
            );
          });
          return canvas.toDataURL('image/png');
        };

        setLeftOut(renderSide(leftId, leftColor, leftLens));
        setRightOut(renderSide(rightId, rightColor, rightLens));
      } catch (err) {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : 'Comparison render failed');
      }
    };

    void renderBoth();
    return () => {
      cancelled = true;
    };
  }, [leftColor, leftId, leftLens, rightColor, rightId, rightLens, sharedPhotoDataUrl]);

  const exportMergedComparison = async () => {
    if (!leftOut || !rightOut) return;
    const [imgA, imgB] = await Promise.all([
      new Promise<HTMLImageElement>((res) => {
        const i = new Image();
        i.onload = () => res(i);
        i.src = leftOut;
      }),
      new Promise<HTMLImageElement>((res) => {
        const i = new Image();
        i.onload = () => res(i);
        i.src = rightOut;
      }),
    ]);

    const c = document.createElement('canvas');
    c.width = imgA.naturalWidth * 2 + 24;
    c.height = imgA.naturalHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#080B12';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(imgA, 0, 0);
    ctx.drawImage(imgB, imgA.naturalWidth + 24, 0);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `octo-vision-compare-${leftId}-vs-${rightId}.png`;
    a.click();
    pushToast('success', 'Exported side-by-side comparison PNG');
  };

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Comparison Studio (A vs B)</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Evaluate two frames, colors, and lens tints side-by-side on the exact same shared portrait.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white">
            <Upload className="h-3.5 w-3.5" />
            Load Shared Portrait
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            onClick={() => void exportMergedComparison()}
            disabled={!leftOut || !rightOut}
            className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" />
            Export Comparison
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      {!sharedPhotoDataUrl ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <h2 className="text-base font-bold">No Shared Snapshot Loaded</h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-secondary)]">
            Upload a portrait above or capture a frame inside Live AR Studio to automatically populate Comparison Studio.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {[
            {
              label: 'Option A',
              tag: 'A' as const,
              id: leftId,
              setId: setLeftId,
              color: leftColor,
              setColor: setLeftColor,
              lens: leftLens,
              setLens: setLeftLens,
              img: leftOut,
            },
            {
              label: 'Option B',
              tag: 'B' as const,
              id: rightId,
              setId: setRightId,
              color: rightColor,
              setColor: setRightColor,
              lens: rightLens,
              setLens: setRightLens,
              img: rightOut,
            },
          ].map((side) => (
            <div
              key={side.tag}
              className={`surface-card space-y-3 rounded-2xl p-4 ${
                preferred === side.tag ? 'ring-2 ring-emerald-400' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{side.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPreferred(side.tag);
                    selectEyewear(side.id);
                    pushToast('success', `Selected ${findEyewearById(side.id).name} as preferred`);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold ${
                    preferred === side.tag ? 'bg-emerald-600 text-white' : 'elevated-card'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {preferred === side.tag ? 'Preferred Choice' : 'Select Preferred'}
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  aria-label={`${side.label} Frame`}
                  value={side.id}
                  onChange={(e) => side.setId(e.target.value)}
                  className="elevated-card rounded-xl px-2.5 py-1.5 text-xs"
                >
                  {EYEWEAR_CATALOG.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`${side.label} Color`}
                  value={side.color}
                  onChange={(e) => side.setColor(e.target.value as FrameColorId)}
                  className="elevated-card rounded-xl px-2.5 py-1.5 text-xs"
                >
                  {FRAME_COLORS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`${side.label} Lens`}
                  value={side.lens}
                  onChange={(e) => side.setLens(e.target.value as LensStyleId)}
                  className="elevated-card rounded-xl px-2.5 py-1.5 text-xs"
                >
                  {LENS_STYLES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-hidden rounded-xl bg-black">
                {side.img && <img src={side.img} alt={side.label} className="max-h-[440px] w-full object-contain" />}
              </div>

              <button
                type="button"
                onClick={() => {
                  selectEyewear(side.id);
                  setScreen('live');
                }}
                className="elevated-card w-full rounded-xl py-2 text-xs font-semibold hover:text-cyan-400"
              >
                Open {findEyewearById(side.id).name} in Live Studio
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
