import { RotateCcw } from 'lucide-react';
import { FRAME_COLORS, FRAME_MATERIALS, LENS_STYLES } from '../data/materials';
import { useStudioStore } from '../stores/studioStore';

export function CustomizerControls({ compact = false }: { compact?: boolean }) {
  const { customization, updateCustomization, resetCustomization, resetFitOffsets } = useStudioStore();

  return (
    <div className="space-y-4 text-sm">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Frame Material
          </span>
        </div>
        <div className={`grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {FRAME_MATERIALS.map((mat) => {
            const active = customization.frameMaterial === mat.id;
            return (
              <button
                key={mat.id}
                type="button"
                onClick={() => updateCustomization({ frameMaterial: mat.id })}
                className={`rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'elevated-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {mat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Frame Color
        </span>
        <div className="flex flex-wrap gap-2">
          {FRAME_COLORS.map((col) => {
            const active = customization.frameColor === col.id;
            return (
              <button
                key={col.id}
                type="button"
                title={col.label}
                aria-label={`Frame color ${col.label}`}
                onClick={() => updateCustomization({ frameColor: col.id })}
                className={`h-7 w-7 rounded-full border-2 transition ${
                  active ? 'scale-110 border-cyan-400 ring-2 ring-cyan-400/40' : 'border-white/20 hover:scale-105'
                }`}
                style={{
                  background:
                    col.id === 'transparent'
                      ? 'linear-gradient(135deg, rgba(255,255,255,0.85), rgba(148,163,184,0.25))'
                      : col.hex,
                }}
              />
            );
          })}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Lens Style
        </span>
        <div className="flex flex-wrap gap-1.5">
          {LENS_STYLES.map((lens) => {
            const active = customization.lensStyle === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                onClick={() =>
                  updateCustomization({ lensStyle: lens.id, lensOpacity: lens.defaultAlpha })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400'
                    : 'elevated-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border border-white/20"
                  style={{ backgroundColor: lens.swatchHex }}
                />
                {lens.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs">
          <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
            <span>Lens Opacity</span>
            <span>{Math.round(customization.lensOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.0}
            step={0.02}
            value={customization.lensOpacity}
            onChange={(e) => updateCustomization({ lensOpacity: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </label>

        <label className="block text-xs">
          <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
            <span>Reflection Sheen</span>
            <span>{Math.round(customization.reflectionIntensity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1.4}
            step={0.05}
            value={customization.reflectionIntensity}
            onChange={(e) => updateCustomization({ reflectionIntensity: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </label>

        <label className="block text-xs">
          <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
            <span>Frame Scale</span>
            <span>{customization.frameScale.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.7}
            max={1.35}
            step={0.01}
            value={customization.frameScale}
            onChange={(e) => updateCustomization({ frameScale: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </label>

        <label className="block text-xs">
          <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
            <span>Tint Intensity</span>
            <span>{Math.round(customization.tintIntensity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={1.25}
            step={0.05}
            value={customization.tintIntensity}
            onChange={(e) => updateCustomization({ tintIntensity: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </label>

        <label className="block text-xs">
          <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
            <span>Horizontal Offset</span>
            <span>{customization.offsetX.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-0.35}
            max={0.35}
            step={0.01}
            value={customization.offsetX}
            onChange={(e) => updateCustomization({ offsetX: Number(e.target.value) })}
            className="w-full accent-violet-500"
          />
        </label>

        <label className="block text-xs">
          <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
            <span>Vertical Offset</span>
            <span>{customization.offsetY.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-0.35}
            max={0.35}
            step={0.01}
            value={customization.offsetY}
            onChange={(e) => updateCustomization({ offsetY: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={resetFitOffsets}
          className="elevated-card inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:text-cyan-400"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Auto-Fit Reset
        </button>
        <button
          type="button"
          onClick={resetCustomization}
          className="elevated-card inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:text-violet-400"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Material &amp; Tint
        </button>
      </div>
    </div>
  );
}
