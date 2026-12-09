import {
  Activity,
  Camera,
  Columns2,
  FolderHeart,
  Glasses,
  Home,
  Image as ImageIcon,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { findEyewearById } from '../data/eyewearCatalog';
import { useStudioStore } from '../stores/studioStore';
import type { StudioScreenId } from '../types/eyewear';

export const NAV_ITEMS: Array<{
  id: StudioScreenId;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home Dashboard', icon: Home },
  { id: 'live', label: 'Live AR Studio', icon: Camera },
  { id: 'photo', label: 'Photo Studio', icon: ImageIcon },
  { id: 'collection', label: 'Eyewear Collection', icon: Glasses },
  { id: 'customize', label: 'Customization', icon: Sliders },
  { id: 'recommend', label: 'Smart Fit', icon: Sparkles },
  { id: 'compare', label: 'Compare Studio', icon: Columns2 },
  { id: 'gallery', label: 'Capture Gallery', icon: FolderHeart },
  { id: 'monitor', label: 'Performance', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function SidebarNav({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { screen, setScreen, captures } = useStudioStore();

  const content = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-white shadow-lg shadow-violet-500/25">
              <Glasses className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">OCTO VISION</div>
              <div className="text-[11px] font-medium text-[var(--text-secondary)]">AR Studio V3.0</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-[var(--text-secondary)] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setScreen(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-violet-600/20 to-cyan-500/10 text-[var(--text-primary)] ring-1 ring-violet-500/40'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? 'text-cyan-400' : ''}`} />
                  {item.label}
                </span>
                {item.id === 'gallery' && captures.length > 0 && (
                  <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-cyan-400">
                    {captures.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="elevated-card rounded-xl p-3 text-xs text-[var(--text-secondary)]">
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-400">
          <ShieldCheck className="h-4 w-4" />
          On-Device Privacy
        </div>
        Webcam frames and 478 facial landmarks remain locally in your browser by default.
      </div>
    </div>
  );

  return (
    <>
      <aside className="surface-card hidden w-64 shrink-0 border-r lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} />
          <aside className="surface-card relative z-10 w-72 border-r">{content}</aside>
        </div>
      )}
    </>
  );
}

export function TopBar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { selectedEyewearId, settings, updateSettings, telemetry, setScreen } = useStudioStore();
  const activeDesign = findEyewearById(selectedEyewearId);

  return (
    <header className="surface-card flex items-center justify-between border-b px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="elevated-card rounded-lg p-2 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
            Find Your Perfect Perspective
          </div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Active Frame: <span className="text-violet-400">{activeDesign.name}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setScreen('monitor')}
          className="elevated-card hidden items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium sm:inline-flex"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              telemetry.lifecycle === 'ACTIVE'
                ? 'bg-emerald-400 shadow-[0_0_8px_#22c55e]'
                : telemetry.lifecycle === 'DISCONNECTED'
                ? 'bg-rose-400'
                : 'bg-amber-400'
            }`}
          />
          <span>{telemetry.lifecycle}</span>
          {telemetry.displayFps > 0 && <span className="text-cyan-400">{telemetry.displayFps.toFixed(0)} FPS</span>}
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
          className="elevated-card rounded-xl p-2 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
          aria-label="Toggle color theme"
          title="Switch Light / Dark theme"
        >
          {settings.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-violet-500" />}
        </button>
      </div>
    </header>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useStudioStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="elevated-card flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm shadow-xl"
          role="status"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              t.kind === 'success'
                ? 'bg-emerald-400'
                : t.kind === 'error'
                ? 'bg-rose-400'
                : t.kind === 'warning'
                ? 'bg-amber-400'
                : 'bg-cyan-400'
            }`}
          />
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
