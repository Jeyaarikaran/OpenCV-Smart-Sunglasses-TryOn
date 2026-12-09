import { motion } from 'framer-motion';
import {
  Camera,
  Columns2,
  Heart,
  Image as ImageIcon,
  ShieldCheck,
  Sliders,
  Sparkles,
  ArrowRight,
  Cpu,
} from 'lucide-react';
import { EyewearArtwork } from '../components/EyewearArtwork';
import { EYEWEAR_CATALOG, findEyewearById } from '../data/eyewearCatalog';
import { useStudioStore } from '../stores/studioStore';

export function HomeScreen() {
  const { setScreen, selectEyewear, favorites, recentIds } = useStudioStore();
  const featured = EYEWEAR_CATALOG.slice(0, 4);
  const recentDesigns = recentIds.map((id) => findEyewearById(id));
  const favoriteDesigns = favorites.map((id) => findEyewearById(id));

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="surface-card relative overflow-hidden rounded-2xl p-6 sm:p-8"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
            <Cpu className="h-3.5 w-3.5" />
            478-Point MediaPipe Face Landmarker &bull; 2D &amp; 3D WebGL Rendering
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            OCTO VISION — Find Your Perfect Perspective
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Try on 20 distinct optical &amp; sunglass silhouettes in real time with 6-DoF head pose estimation,
            One Euro Filter stabilization, isolated frame &amp; lens customization, and explainable facial
            geometry recommendations — running locally in your browser.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => setScreen('live')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110"
            >
              <Camera className="h-4 w-4" />
              Start Live AR Studio
            </button>
            <button
              type="button"
              onClick={() => setScreen('photo')}
              className="elevated-card inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition hover:border-cyan-400/50"
            >
              <ImageIcon className="h-4 w-4 text-cyan-400" />
              Upload Photo
            </button>
          </div>
        </div>
      </motion.section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: 'Live AR Studio',
            desc: 'Continuous local webcam with 2D perspective & 3D WebGL occlusion.',
            icon: Camera,
            target: 'live' as const,
            accent: 'text-cyan-400',
          },
          {
            title: 'Customization Studio',
            desc: '8 frame materials, 10 colors, and 11 isolated lens tints.',
            icon: Sliders,
            target: 'customize' as const,
            accent: 'text-violet-400',
          },
          {
            title: 'Smart Fit Advisor',
            desc: 'Explainable landmark geometry ratios & shape recommendations.',
            icon: Sparkles,
            target: 'recommend' as const,
            accent: 'text-emerald-400',
          },
          {
            title: 'Compare A vs B',
            desc: 'Side-by-side comparison using the exact same snapshot.',
            icon: Columns2,
            target: 'compare' as const,
            accent: 'text-amber-400',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => setScreen(card.target)}
              className="surface-card group flex flex-col justify-between rounded-2xl p-4 text-left transition hover:border-violet-500/50"
            >
              <div>
                <Icon className={`mb-3 h-5 w-5 ${card.accent}`} />
                <h2 className="text-base font-bold">{card.title}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{card.desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 group-hover:translate-x-0.5 transition">
                Open workspace <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Featured Eyewear Collection</h2>
          <button
            type="button"
            onClick={() => setScreen('collection')}
            className="text-xs font-semibold text-cyan-400 hover:underline"
          >
            View all 20 designs &rarr;
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((item) => (
            <div key={item.id} className="surface-card flex flex-col justify-between rounded-2xl p-4">
              <div className="elevated-card mb-3 rounded-xl p-3">
                <EyewearArtwork design={item} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{item.name}</span>
                  <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300">
                    {item.category}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">{item.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  selectEyewear(item.id);
                  setScreen('live');
                }}
                className="mt-3 w-full rounded-xl bg-violet-600/90 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
              >
                Try in Live AR
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card rounded-2xl p-4">
          <h3 className="mb-3 text-sm font-bold">Recently Tried</h3>
          <div className="space-y-2">
            {recentDesigns.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  selectEyewear(item.id);
                  setScreen('live');
                }}
                className="elevated-card flex w-full items-center gap-3 rounded-xl p-2 text-left hover:border-cyan-400/50"
              >
                <div className="w-20 shrink-0">
                  <EyewearArtwork design={item} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{item.name}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{item.category}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold">
            <Heart className="h-4 w-4 text-rose-400" /> Favorite Designs
          </h3>
          {favoriteDesigns.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No favorites saved yet. Heart any design inside the Eyewear Collection.
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteDesigns.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    selectEyewear(item.id);
                    setScreen('live');
                  }}
                  className="elevated-card flex w-full items-center gap-3 rounded-xl p-2 text-left hover:border-rose-400/40"
                >
                  <div className="w-20 shrink-0">
                    <EyewearArtwork design={item} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{item.name}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">{item.materialType}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card flex flex-col justify-between rounded-2xl p-4">
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-emerald-400">
              <ShieldCheck className="h-4 w-4" /> Privacy &amp; Local Processing
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Live camera tracking and rendering happen strictly inside your browser. No facial recognition,
              identity inference, or automatic biometric uploads are performed. Saved captures live in local
              IndexedDB and can be cleared anytime in Settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScreen('settings')}
            className="mt-4 self-start text-xs font-semibold text-cyan-400 hover:underline"
          >
            Manage privacy &amp; settings &rarr;
          </button>
        </div>
      </section>
    </div>
  );
}
