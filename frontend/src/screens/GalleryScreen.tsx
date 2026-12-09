import { useState } from 'react';
import { Download, Heart, Trash2, X } from 'lucide-react';
import { useStudioStore } from '../stores/studioStore';
import type { CaptureRecord } from '../types/eyewear';

export function GalleryScreen() {
  const { captures, toggleCaptureFav, removeCapture, clearCaptures, pushToast } = useStudioStore();
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [previewItem, setPreviewItem] = useState<CaptureRecord | null>(null);

  const visible = onlyFavs ? captures.filter((c) => c.favorite) : captures;

  const downloadCapture = (rec: CaptureRecord) => {
    const a = document.createElement('a');
    a.href = rec.dataUrl;
    a.download = `octo-vision-${rec.eyewearId}-${rec.id}.png`;
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Capture Gallery ({captures.length})</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Stored locally inside browser IndexedDB. Never uploaded without your explicit action.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOnlyFavs((v) => !v)}
            className={`elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${
              onlyFavs ? 'border-rose-400 text-rose-300' : ''
            }`}
          >
            <Heart className="h-3.5 w-3.5" /> Favorites
          </button>
          {captures.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void clearCaptures();
                pushToast('info', 'Cleared local capture gallery');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/20 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Gallery
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
          No captured photographs yet. Use <strong>Capture Photo</strong> in Live Studio or export from Photo Studio.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((rec) => (
            <div key={rec.id} className="surface-card overflow-hidden rounded-2xl">
              <button type="button" onClick={() => setPreviewItem(rec)} className="block w-full bg-black">
                <img src={rec.dataUrl} alt={rec.eyewearName} className="h-56 w-full object-cover" />
              </button>
              <div className="space-y-2 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{rec.eyewearName}</span>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-cyan-300">
                    {rec.renderMode}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {new Date(rec.createdAt).toLocaleString()} &bull; {rec.frameColor} / {rec.lensStyle}
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => downloadCapture(rec)}
                    className="elevated-card inline-flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleCaptureFav(rec.id)}
                    aria-label="Toggle favorite capture"
                    className="elevated-card rounded-lg px-2.5 py-1.5"
                  >
                    <Heart className={`h-3.5 w-3.5 ${rec.favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeCapture(rec.id)}
                    aria-label="Delete capture"
                    className="elevated-card rounded-lg px-2.5 py-1.5 text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-3xl rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-bold">
                {previewItem.eyewearName} &bull; {new Date(previewItem.createdAt).toLocaleString()}
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="elevated-card rounded-lg p-1.5"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img src={previewItem.dataUrl} alt={previewItem.eyewearName} className="max-h-[70vh] w-full rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
