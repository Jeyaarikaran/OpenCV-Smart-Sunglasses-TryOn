import { useState } from 'react';
import { Camera, Sparkles, Upload, Info } from 'lucide-react';
import { EyewearArtwork } from '../components/EyewearArtwork';
import { EYEWEAR_CATEGORIES } from '../data/eyewearCatalog';
import { FRAME_MATERIALS } from '../data/materials';
import {
  computeFacialGeometry,
  normalizedToPixelLandmarks,
  recommendEyewearLocal,
  type LocalRecommendationResult,
} from '../geometry/facialGeometry';
import { fetchBackendRecommendations } from '../services/apiClient';
import { useStudioStore } from '../stores/studioStore';
import { sharedFaceLandmarker } from '../tracking/faceLandmarkerService';
import type { FacialGeometry } from '../types/eyewear';

export function RecommendationScreen() {
  const { telemetry, selectEyewear, setScreen, settings } = useStudioStore();
  const [measuredGeometry, setMeasuredGeometry] = useState<FacialGeometry | null>(telemetry.geometry);
  const [prefCats, setPrefCats] = useState<string[]>([]);
  const [prefMats, setPrefMats] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [backendUsed, setBackendUsed] = useState(false);
  const [result, setResult] = useState<LocalRecommendationResult | null>(() =>
    telemetry.geometry ? recommendEyewearLocal(telemetry.geometry) : null,
  );

  const runRecommendation = async (geo: FacialGeometry, cats = prefCats, mats = prefMats) => {
    setMeasuredGeometry(geo);
    const localRes = recommendEyewearLocal(geo, cats, mats);
    setResult(localRes);
    setBackendUsed(false);

    if (settings.allowBackendFallback) {
      const apiRes = await fetchBackendRecommendations(geo, cats, mats);
      if (apiRes) {
        setResult({
          estimatedShape: apiRes.estimatedShape as LocalRecommendationResult['estimatedShape'],
          shapeSummary: apiRes.limitations[0] ?? localRes.shapeSummary,
          topRecommendations: apiRes.topRecommendations,
          alternatives: apiRes.alternatives,
          limitations: apiRes.limitations,
        });
        setBackendUsed(true);
      }
    }
  };

  const analyzePhoto = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Invalid image file'));
      });
      const lmRes = await sharedFaceLandmarker.detectImage(img);
      if (!lmRes.faceLandmarks || lmRes.faceLandmarks.length === 0) {
        setErrorMsg('No frontal face detected in this photo. Please upload a clearer front-facing portrait.');
        return;
      }
      const px = normalizedToPixelLandmarks(lmRes.faceLandmarks[0], {
        x: 0,
        y: 0,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
      const geo = computeFacialGeometry(px);
      await runRecommendation(geo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze portrait.');
    } finally {
      setAnalyzing(false);
    }
  };

  const togglePref = (kind: 'cat' | 'mat', value: string) => {
    const current = kind === 'cat' ? prefCats : prefMats;
    const next = current.includes(value) ? current.filter((x) => x !== value) : [...current, value];
    if (kind === 'cat') setPrefCats(next);
    else setPrefMats(next);

    if (measuredGeometry) {
      void runRecommendation(
        measuredGeometry,
        kind === 'cat' ? next : prefCats,
        kind === 'mat' ? next : prefMats,
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Smart Facial Geometry Advisor</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Explainable eyewear recommendations computed strictly from landmark proportions and optional style preferences.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {telemetry.geometry && (
            <button
              type="button"
              onClick={() => void runRecommendation(telemetry.geometry!)}
              className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-cyan-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Use Live Camera Geometry
            </button>
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white">
            <Upload className="h-3.5 w-3.5" />
            {analyzing ? 'Analyzing...' : 'Analyze Portrait'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void analyzePhoto(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Optional Style Preferences */}
      <div className="surface-card space-y-3 rounded-2xl p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          Style Preferences (Optional)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EYEWEAR_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => togglePref('cat', cat)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                prefCats.includes(cat) ? 'bg-violet-600 text-white' : 'elevated-card text-[var(--text-secondary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FRAME_MATERIALS.map((mat) => (
            <button
              key={mat.id}
              type="button"
              onClick={() => togglePref('mat', mat.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                prefMats.includes(mat.id) ? 'bg-cyan-600 text-white' : 'elevated-card text-[var(--text-secondary)]'
              }`}
            >
              {mat.label}
            </button>
          ))}
        </div>
      </div>

      {!result || !measuredGeometry ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-cyan-400" />
          <h2 className="text-base font-bold">No Facial Geometry Measured Yet</h2>
          <p className="mx-auto mt-1 max-w-lg text-xs text-[var(--text-secondary)]">
            Upload a front-facing portrait above or start the Live AR Studio briefly so landmarks can be measured locally.
          </p>
          <button
            type="button"
            onClick={() => setScreen('live')}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white"
          >
            <Camera className="h-3.5 w-3.5" /> Open Live AR Studio
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
            <div className="surface-card space-y-3 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  Estimated Proportions
                </span>
                <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                  {backendUsed ? 'API Scored' : 'On-Device'}
                </span>
              </div>
              <div className="text-2xl font-extrabold">{result.estimatedShape} Proportions</div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{result.shapeSummary}</p>

              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                <div className="elevated-card rounded-xl p-2.5">
                  <div className="text-[10px] text-[var(--text-secondary)]">Width / Height</div>
                  <div className="font-bold">{measuredGeometry.widthToLengthRatio.toFixed(2)}</div>
                </div>
                <div className="elevated-card rounded-xl p-2.5">
                  <div className="text-[10px] text-[var(--text-secondary)]">Jaw / Forehead</div>
                  <div className="font-bold">{measuredGeometry.jawToForeheadRatio.toFixed(2)}</div>
                </div>
                <div className="elevated-card rounded-xl p-2.5">
                  <div className="text-[10px] text-[var(--text-secondary)]">Cheek / Jaw</div>
                  <div className="font-bold">{measuredGeometry.cheekToJawRatio.toFixed(2)}</div>
                </div>
                <div className="elevated-card rounded-xl p-2.5">
                  <div className="text-[10px] text-[var(--text-secondary)]">Interocular (px)</div>
                  <div className="font-bold">{measuredGeometry.interocularPx.toFixed(0)} px</div>
                </div>
              </div>

              <div className="elevated-card rounded-xl p-3 text-[11px] text-[var(--text-secondary)]">
                <div className="mb-1 flex items-center gap-1 font-semibold text-amber-400">
                  <Info className="h-3.5 w-3.5" /> Measurement Limitations
                </div>
                {result.limitations.map((lim, idx) => (
                  <p key={idx} className="mt-1">
                    &bull; {lim}
                  </p>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="surface-card rounded-2xl p-4">
                <h2 className="mb-3 text-sm font-bold">Top Recommended Designs</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.topRecommendations.map((rec) => (
                    <div key={rec.design.id} className="elevated-card flex flex-col justify-between rounded-xl p-3">
                      <div>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold">{rec.design.name}</span>
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                            {rec.compatibilityScore.toFixed(0)}% Match
                          </span>
                        </div>
                        <div className="mb-2 rounded-lg bg-[#0B1120] p-2">
                          <EyewearArtwork design={rec.design} />
                        </div>
                        <ul className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                          {rec.reasons.map((r, i) => (
                            <li key={i}>&bull; {r}</li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          selectEyewear(rec.design.id);
                          setScreen('live');
                        }}
                        className="mt-3 w-full rounded-lg bg-violet-600 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                      >
                        Try Now
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="surface-card rounded-2xl p-4">
                <h2 className="mb-3 text-sm font-bold">Alternative Options</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {result.alternatives.map((rec) => (
                    <button
                      key={rec.design.id}
                      type="button"
                      onClick={() => {
                        selectEyewear(rec.design.id);
                        setScreen('live');
                      }}
                      className="elevated-card rounded-xl p-2.5 text-left hover:border-cyan-400/50"
                    >
                      <div className="mb-1.5 rounded bg-[#0B1120] p-1.5">
                        <EyewearArtwork design={rec.design} />
                      </div>
                      <div className="truncate text-xs font-semibold">{rec.design.name}</div>
                      <div className="text-[10px] text-cyan-400">{rec.compatibilityScore.toFixed(0)}% Match</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
