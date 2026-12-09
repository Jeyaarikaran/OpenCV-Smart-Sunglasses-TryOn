import { RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { EYEWEAR_CATALOG } from '../data/eyewearCatalog';
import { useStudioStore, type ResolutionPreset } from '../stores/studioStore';

export function SettingsScreen() {
  const { settings, updateSettings, resetSettings, wipeLocalData, pushToast } = useStudioStore();

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-2xl p-4">
        <h1 className="text-xl font-extrabold">Studio Settings &amp; Privacy</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Configure camera defaults, One Euro tracking responsiveness, theme, and local storage cleanup.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card space-y-4 rounded-2xl p-5 text-sm">
          <h2 className="font-bold">Appearance &amp; Rendering</h2>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">Color Theme</span>
            <div className="elevated-card inline-flex rounded-xl p-0.5 text-xs">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateSettings({ theme: t })}
                  className={`rounded-lg px-3 py-1 capitalize ${
                    settings.theme === t ? 'bg-violet-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">Rendering Quality</span>
            <select
              aria-label="Rendering Quality"
              value={settings.renderQuality}
              onChange={(e) => updateSettings({ renderQuality: e.target.value as 'standard' | 'high' | 'ultra' })}
              className="elevated-card rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="standard">Standard (Max FPS)</option>
              <option value="high">High (Contact Shadow + Blur)</option>
              <option value="ultra">Ultra (Full Specular Detail)</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">Default Eyewear Frame</span>
            <select
              aria-label="Default Eyewear Frame"
              value={settings.defaultEyewearId}
              onChange={(e) => updateSettings({ defaultEyewearId: e.target.value })}
              className="elevated-card rounded-xl px-3 py-1.5 text-xs"
            >
              {EYEWEAR_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} — {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="surface-card space-y-4 rounded-2xl p-5 text-sm">
          <h2 className="font-bold">Camera &amp; Tracking Filter</h2>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">Preferred Resolution</span>
            <select
              aria-label="Preferred Camera Resolution"
              value={settings.resolution}
              onChange={(e) => updateSettings({ resolution: e.target.value as ResolutionPreset })}
              className="elevated-card rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="480p">640 x 480 (480p)</option>
              <option value="720p">1280 x 720 (720p)</option>
              <option value="1080p">1920 x 1080 (1080p)</option>
            </select>
          </div>

          <label className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">Mirror Live Selfie Preview</span>
            <input
              type="checkbox"
              checked={settings.mirrorPreview}
              onChange={(e) => updateSettings({ mirrorPreview: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="block text-xs">
            <div className="mb-1 flex justify-between text-[var(--text-secondary)]">
              <span>One Euro Responsiveness</span>
              <span>{Math.round(settings.smoothingResponsiveness * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={settings.smoothingResponsiveness}
              onChange={(e) => updateSettings({ smoothingResponsiveness: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </label>

          <label className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">Enable Optional Backend Fallback</span>
            <input
              type="checkbox"
              checked={settings.allowBackendFallback}
              onChange={(e) => updateSettings({ allowBackendFallback: e.target.checked })}
              className="h-4 w-4 accent-violet-500"
            />
          </label>
        </div>
      </div>

      <div className="surface-card space-y-3 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-400">
          <ShieldCheck className="h-4 w-4" /> Privacy &amp; Data Control
        </h2>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          OCTO VISION V3.0 processes live webcam streams locally in browser memory using Google MediaPipe Face
          Landmarker. Preferences are saved in LocalStorage and captured snapshots are saved in browser IndexedDB.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              resetSettings();
              pushToast('info', 'Settings restored to defaults');
            }}
            className="elevated-card inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Settings
          </button>
          <button
            type="button"
            onClick={() => {
              void wipeLocalData();
              pushToast('warning', 'Deleted all local preferences and IndexedDB captures');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/20 px-4 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete All Local Data
          </button>
        </div>
      </div>
    </div>
  );
}
