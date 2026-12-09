import { Camera } from 'lucide-react';
import { CustomizerControls } from '../components/CustomizerControls';
import { EyewearArtwork } from '../components/EyewearArtwork';
import { EYEWEAR_CATALOG, findEyewearById } from '../data/eyewearCatalog';
import { useStudioStore } from '../stores/studioStore';

export function CustomizationScreen() {
  const { selectedEyewearId, selectEyewear, customization, setScreen } = useStudioStore();
  const activeDesign = findEyewearById(selectedEyewearId);

  return (
    <div className="space-y-5">
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-extrabold">Bespoke Frame &amp; Lens Customization</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Independent frame material, color swatch, lens tint, reflection sheen, and anchor calibration controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScreen('live')}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white"
        >
          <Camera className="h-4 w-4" />
          Apply in Live AR
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1.4fr]">
        <div className="surface-card space-y-4 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{activeDesign.name}</h2>
            <span className="text-xs text-cyan-400">Isolated Frame / Lens Layers</span>
          </div>

          <div className="elevated-card flex min-h-[240px] items-center justify-center rounded-2xl bg-gradient-to-b from-[#131C31] to-[#080B12] p-6">
            <div style={{ transform: `scale(${customization.frameScale})` }} className="w-full transition-transform">
              <EyewearArtwork
                design={activeDesign}
                frameColor={customization.frameColor}
                frameMaterial={customization.frameMaterial}
                lensStyle={customization.lensStyle}
                lensOpacity={customization.lensOpacity}
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Switch Base Frame
            </span>
            <select
              aria-label="Select base eyewear frame"
              value={selectedEyewearId}
              onChange={(e) => selectEyewear(e.target.value)}
              className="elevated-card w-full rounded-xl px-3 py-2 text-xs"
            >
              {EYEWEAR_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} — {item.name} ({item.category})
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Note: Polarized/Iridescent lens presets simulate visual reflection sheen on screen and do not provide
            physical optical UV or glare polarization.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <CustomizerControls />
        </div>
      </div>
    </div>
  );
}
