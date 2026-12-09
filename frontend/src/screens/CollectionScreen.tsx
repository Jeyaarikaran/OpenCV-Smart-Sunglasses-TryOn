import { useMemo, useState } from 'react';
import { Heart, Search, X, Camera } from 'lucide-react';
import { EyewearArtwork } from '../components/EyewearArtwork';
import { EYEWEAR_CATALOG, EYEWEAR_CATEGORIES } from '../data/eyewearCatalog';
import { FRAME_COLORS, FRAME_MATERIALS } from '../data/materials';
import { useStudioStore } from '../stores/studioStore';
import type { EyewearDesign } from '../types/eyewear';

export function CollectionScreen() {
  const { selectedEyewearId, selectEyewear, favorites, toggleFavorite, setScreen } = useStudioStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [material, setMaterial] = useState('All');
  const [color, setColor] = useState('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [inspectItem, setInspectItem] = useState<EyewearDesign | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EYEWEAR_CATALOG.filter((item) => {
      if (onlyFavorites && !favorites.includes(item.id)) return false;
      if (category !== 'All' && item.category !== category) return false;
      if (material !== 'All' && item.materialType !== material) return false;
      if (color !== 'All' && !item.availableColors.includes(color as never)) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, color, favorites, material, onlyFavorites, search]);

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Eyewear Collection ({EYEWEAR_CATALOG.length} Designs)</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Original high-resolution vector &amp; extruded 3D eyewear prototypes with calibrated face anchors.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOnlyFavorites((v) => !v)}
          className={`elevated-card inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${
            onlyFavorites ? 'border-rose-400 text-rose-300' : ''
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          Favorites ({favorites.length})
        </button>
      </div>

      {/* Filters */}
      <div className="surface-card grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="elevated-card flex items-center gap-2 rounded-xl px-3 py-2 text-xs">
          <Search className="h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search frames..."
            className="w-full bg-transparent outline-none"
          />
        </label>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="elevated-card rounded-xl px-3 py-2 text-xs"
        >
          <option value="All">All Categories</option>
          {EYEWEAR_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by material"
          value={material}
          onChange={(e) => setMaterial(e.target.value)}
          className="elevated-card rounded-xl px-3 py-2 text-xs"
        >
          <option value="All">All Materials</option>
          {FRAME_MATERIALS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="elevated-card rounded-xl px-3 py-2 text-xs"
        >
          <option value="All">All Colors</option>
          {FRAME_COLORS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
          No eyewear styles match your current filters.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const isFav = favorites.includes(item.id);
            const isSelected = selectedEyewearId === item.id;
            return (
              <div
                key={item.id}
                className={`surface-card flex flex-col justify-between rounded-2xl p-4 transition ${
                  isSelected ? 'ring-1 ring-cyan-400' : ''
                }`}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">#{item.id}</span>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id)}
                      aria-label={`Favorite ${item.name}`}
                      className="rounded-lg p-1 hover:bg-[var(--bg-elevated)]"
                    >
                      <Heart
                        className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-[var(--text-secondary)]'}`}
                      />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectItem(item)}
                    className="elevated-card mb-3 block w-full rounded-xl bg-[#0B1120] p-3 transition hover:brightness-110"
                  >
                    <EyewearArtwork design={item} />
                  </button>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold">{item.name}</h2>
                    <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">{item.description}</p>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      selectEyewear(item.id);
                      setScreen('live');
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Try Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectItem(item)}
                    className="elevated-card rounded-xl px-3 py-2 text-xs font-medium"
                  >
                    Specs
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {inspectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="surface-card w-full max-w-xl rounded-2xl p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-cyan-400">#{inspectItem.id} &bull; {inspectItem.category}</span>
                <h3 className="text-xl font-extrabold">{inspectItem.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="elevated-card rounded-lg p-1.5"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="elevated-card mb-4 rounded-xl bg-[#0B1120] p-4">
              <EyewearArtwork design={inspectItem} />
            </div>
            <p className="mb-4 text-xs leading-relaxed text-[var(--text-secondary)]">{inspectItem.description}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="elevated-card rounded-lg p-2.5">
                <span className="text-[var(--text-secondary)]">Material:</span>{' '}
                <strong>{inspectItem.materialType}</strong>
              </div>
              <div className="elevated-card rounded-lg p-2.5">
                <span className="text-[var(--text-secondary)]">Rim Architecture:</span>{' '}
                <strong>{inspectItem.rimStyle}</strong>
              </div>
              <div className="elevated-card rounded-lg p-2.5">
                <span className="text-[var(--text-secondary)]">Recommended Proportions:</span>{' '}
                <strong>{inspectItem.faceProportions.join(', ')}</strong>
              </div>
              <div className="elevated-card rounded-lg p-2.5">
                <span className="text-[var(--text-secondary)]">Asset Source:</span>{' '}
                <strong>{inspectItem.assetSource}</strong>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  selectEyewear(inspectItem.id);
                  setInspectItem(null);
                  setScreen('customize');
                }}
                className="elevated-card rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Customize Look
              </button>
              <button
                type="button"
                onClick={() => {
                  selectEyewear(inspectItem.id);
                  setInspectItem(null);
                  setScreen('live');
                }}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white"
              >
                Try in Live Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
