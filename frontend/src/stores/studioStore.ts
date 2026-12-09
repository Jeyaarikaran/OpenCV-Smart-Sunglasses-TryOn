import { create } from 'zustand';
import { findEyewearById } from '../data/eyewearCatalog';
import { listCaptureRecords, saveCaptureRecord, deleteCaptureRecord, clearAllCaptures, toggleFavoriteCapture } from '../services/storageService';
import type {
  CaptureRecord,
  CustomizationState,
  PerformanceTelemetry,
  StudioScreenId,
} from '../types/eyewear';

const PREFS_KEY = 'octo-vision-prefs-v3';

export type ResolutionPreset = '480p' | '720p' | '1080p';
export type ThemeMode = 'dark' | 'light';

export interface StudioSettings {
  theme: ThemeMode;
  resolution: ResolutionPreset;
  mirrorPreview: boolean;
  smoothingResponsiveness: number;
  trackingConfidenceThreshold: number;
  defaultEyewearId: string;
  renderQuality: 'standard' | 'high' | 'ultra';
  allowBackendFallback: boolean;
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

interface PersistedPrefs {
  favorites: string[];
  recentIds: string[];
  settings: StudioSettings;
}

const DEFAULT_SETTINGS: StudioSettings = {
  theme: 'dark',
  resolution: '720p',
  mirrorPreview: true,
  smoothingResponsiveness: 0.45,
  trackingConfidenceThreshold: 0.45,
  defaultEyewearId: '01',
  renderQuality: 'high',
  allowBackendFallback: false,
};

function loadPrefs(): PersistedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { favorites: ['01', '02', '04'], recentIds: ['01', '02', '07'], settings: DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : ['01', '02'],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : ['01'],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return { favorites: ['01', '02'], recentIds: ['01'], settings: DEFAULT_SETTINGS };
  }
}

function savePrefs(prefs: PersistedPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors gracefully.
  }
}

function buildCustomizationForDesign(eyewearId: string, quality: 'standard' | 'high' | 'ultra'): CustomizationState {
  const design = findEyewearById(eyewearId);
  return {
    frameMaterial: design.materialType,
    frameColor: design.defaultColor,
    lensStyle: design.defaultLensTint,
    lensOpacity: design.lensTransparency,
    tintIntensity: 1.0,
    reflectionIntensity: 0.72,
    frameScale: 1.0,
    offsetX: 0.0,
    offsetY: 0.0,
    rotationDeg: 0.0,
    renderQuality: quality,
  };
}

const initialPrefs = loadPrefs();

const INITIAL_TELEMETRY: PerformanceTelemetry = {
  displayFps: 0,
  trackingFps: 0,
  inferenceMs: 0,
  renderMs: 0,
  totalLatencyMs: 0,
  cameraResolution: 'Not started',
  renderMode: '2d',
  faceDetected: false,
  faceCount: 0,
  lifecycle: 'INITIALIZING',
  pose: null,
  geometry: null,
  landmarkStability: 0,
  confidenceLabel: 'Idle',
};

interface StudioStore {
  screen: StudioScreenId;
  selectedEyewearId: string;
  renderMode: '2d' | '3d';
  showLandmarks: boolean;
  beforeAfterMode: boolean;
  customization: CustomizationState;
  favorites: string[];
  recentIds: string[];
  settings: StudioSettings;
  telemetry: PerformanceTelemetry;
  captures: CaptureRecord[];
  toasts: ToastMessage[];
  sharedPhotoDataUrl: string | null;

  setScreen: (screen: StudioScreenId) => void;
  selectEyewear: (id: string, preserveFitOffsets?: boolean) => void;
  setRenderMode: (mode: '2d' | '3d') => void;
  setShowLandmarks: (show: boolean) => void;
  setBeforeAfterMode: (enabled: boolean) => void;
  updateCustomization: (patch: Partial<CustomizationState>) => void;
  resetFitOffsets: () => void;
  resetCustomization: () => void;
  toggleFavorite: (id: string) => void;
  updateSettings: (patch: Partial<StudioSettings>) => void;
  resetSettings: () => void;
  updateTelemetry: (patch: Partial<PerformanceTelemetry>) => void;
  setSharedPhotoDataUrl: (url: string | null) => void;
  pushToast: (kind: ToastMessage['kind'], text: string) => void;
  dismissToast: (id: string) => void;

  loadCaptures: () => Promise<void>;
  addCapture: (record: CaptureRecord) => Promise<void>;
  toggleCaptureFav: (id: string) => Promise<void>;
  removeCapture: (id: string) => Promise<void>;
  clearCaptures: () => Promise<void>;
  wipeLocalData: () => Promise<void>;
}

export const useStudioStore = create<StudioStore>((set, get) => ({
  screen: 'home',
  selectedEyewearId: initialPrefs.settings.defaultEyewearId,
  renderMode: '2d',
  showLandmarks: false,
  beforeAfterMode: false,
  customization: buildCustomizationForDesign(
    initialPrefs.settings.defaultEyewearId,
    initialPrefs.settings.renderQuality,
  ),
  favorites: initialPrefs.favorites,
  recentIds: initialPrefs.recentIds,
  settings: initialPrefs.settings,
  telemetry: INITIAL_TELEMETRY,
  captures: [],
  toasts: [],
  sharedPhotoDataUrl: null,

  setScreen: (screen) => set({ screen }),

  selectEyewear: (id, preserveFitOffsets = true) => {
    const { customization, recentIds, favorites, settings } = get();
    const fresh = buildCustomizationForDesign(id, settings.renderQuality);
    const nextRecents = [id, ...recentIds.filter((r) => r !== id)].slice(0, 6);
    savePrefs({ favorites, recentIds: nextRecents, settings });
    set({
      selectedEyewearId: id,
      recentIds: nextRecents,
      customization: preserveFitOffsets
        ? {
            ...fresh,
            frameScale: customization.frameScale,
            offsetX: customization.offsetX,
            offsetY: customization.offsetY,
            rotationDeg: customization.rotationDeg,
          }
        : fresh,
    });
  },

  setRenderMode: (renderMode) =>
    set((s) => ({
      renderMode,
      telemetry: { ...s.telemetry, renderMode },
    })),

  setShowLandmarks: (showLandmarks) => set({ showLandmarks }),
  setBeforeAfterMode: (beforeAfterMode) => set({ beforeAfterMode }),

  updateCustomization: (patch) =>
    set((s) => ({
      customization: { ...s.customization, ...patch },
    })),

  resetFitOffsets: () =>
    set((s) => ({
      customization: {
        ...s.customization,
        frameScale: 1.0,
        offsetX: 0.0,
        offsetY: 0.0,
        rotationDeg: 0.0,
      },
    })),

  resetCustomization: () => {
    const { selectedEyewearId, settings } = get();
    set({ customization: buildCustomizationForDesign(selectedEyewearId, settings.renderQuality) });
  },

  toggleFavorite: (id) => {
    const { favorites, recentIds, settings } = get();
    const next = favorites.includes(id) ? favorites.filter((f) => f !== id) : [id, ...favorites];
    savePrefs({ favorites: next, recentIds, settings });
    set({ favorites: next });
  },

  updateSettings: (patch) => {
    const { favorites, recentIds, settings } = get();
    const nextSettings = { ...settings, ...patch };
    savePrefs({ favorites, recentIds, settings: nextSettings });
    set((s) => ({
      settings: nextSettings,
      customization: patch.renderQuality
        ? { ...s.customization, renderQuality: patch.renderQuality }
        : s.customization,
    }));
  },

  resetSettings: () => {
    const { favorites, recentIds } = get();
    savePrefs({ favorites, recentIds, settings: DEFAULT_SETTINGS });
    set({
      settings: DEFAULT_SETTINGS,
      selectedEyewearId: DEFAULT_SETTINGS.defaultEyewearId,
      customization: buildCustomizationForDesign(DEFAULT_SETTINGS.defaultEyewearId, DEFAULT_SETTINGS.renderQuality),
    });
  },

  updateTelemetry: (patch) =>
    set((s) => ({
      telemetry: { ...s.telemetry, ...patch },
    })),

  setSharedPhotoDataUrl: (sharedPhotoDataUrl) => set({ sharedPhotoDataUrl }),

  pushToast: (kind, text) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, text }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  loadCaptures: async () => {
    const captures = await listCaptureRecords();
    set({ captures });
  },

  addCapture: async (record) => {
    await saveCaptureRecord(record);
    const captures = await listCaptureRecords();
    set({ captures });
  },

  toggleCaptureFav: async (id) => {
    await toggleFavoriteCapture(id);
    const captures = await listCaptureRecords();
    set({ captures });
  },

  removeCapture: async (id) => {
    await deleteCaptureRecord(id);
    const captures = await listCaptureRecords();
    set({ captures });
  },

  clearCaptures: async () => {
    await clearAllCaptures();
    set({ captures: [] });
  },

  wipeLocalData: async () => {
    try {
      localStorage.removeItem(PREFS_KEY);
    } catch {
      // Ignore.
    }
    await clearAllCaptures();
    set({
      favorites: [],
      recentIds: [],
      captures: [],
      settings: DEFAULT_SETTINGS,
      selectedEyewearId: DEFAULT_SETTINGS.defaultEyewearId,
      customization: buildCustomizationForDesign(DEFAULT_SETTINGS.defaultEyewearId, DEFAULT_SETTINGS.renderQuality),
    });
  },
}));
