import { FaceLandmarker, FilesetResolver, type FaceLandmarkerResult } from '@mediapipe/tasks-vision';

const LOCAL_WASM_URL = '/wasm';
const CDN_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const LOCAL_MODEL_URL = '/models/face_landmarker.task';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export type LandmarkerRunningMode = 'VIDEO' | 'IMAGE';

async function resolveWasmPath(): Promise<string> {
  try {
    const res = await fetch(`${LOCAL_WASM_URL}/vision_wasm_internal.js`, { method: 'HEAD' });
    if (res.ok) return LOCAL_WASM_URL;
  } catch {
    // Fall back to official CDN WASM files when local WASM folder isn't populated.
  }
  return CDN_WASM_URL;
}

async function resolveModelPath(): Promise<string> {
  try {
    const res = await fetch(LOCAL_MODEL_URL, { method: 'HEAD' });
    if (res.ok) return LOCAL_MODEL_URL;
  } catch {
    // Fall back to official Google MediaPipe Cloud Storage model URL.
  }
  return CDN_MODEL_URL;
}

export class FaceLandmarkerService {
  private landmarker: FaceLandmarker | null = null;
  private mode: LandmarkerRunningMode = 'VIDEO';
  private initPromise: Promise<FaceLandmarker> | null = null;
  private lastDelegate: 'GPU' | 'CPU' = 'GPU';
  private modelSource = 'uninitialized';

  async ensureInitialized(mode: LandmarkerRunningMode = 'VIDEO', numFaces = 2): Promise<FaceLandmarker> {
    if (this.landmarker) {
      if (this.mode !== mode) {
        await this.landmarker.setOptions({ runningMode: mode, numFaces });
        this.mode = mode;
      }
      return this.landmarker;
    }
    if (this.initPromise) {
      const lm = await this.initPromise;
      if (this.mode !== mode) {
        await lm.setOptions({ runningMode: mode, numFaces });
        this.mode = mode;
      }
      return lm;
    }

    this.initPromise = this.createInstance(mode, numFaces);
    try {
      this.landmarker = await this.initPromise;
      this.mode = mode;
      return this.landmarker;
    } finally {
      this.initPromise = null;
    }
  }

  private async createInstance(mode: LandmarkerRunningMode, numFaces: number): Promise<FaceLandmarker> {
    const wasmPath = await resolveWasmPath();
    const modelPath = await resolveModelPath();
    this.modelSource = modelPath === LOCAL_MODEL_URL ? 'local' : 'cdn';
    const vision = await FilesetResolver.forVisionTasks(wasmPath);

    const createWithDelegate = async (delegate: 'GPU' | 'CPU') =>
      FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: modelPath,
          delegate,
        },
        runningMode: mode,
        numFaces,
        minFaceDetectionConfidence: 0.45,
        minFacePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true,
      });

    try {
      this.lastDelegate = 'GPU';
      return await createWithDelegate('GPU');
    } catch {
      this.lastDelegate = 'CPU';
      return await createWithDelegate('CPU');
    }
  }

  detectVideo(video: HTMLVideoElement, timestampMs: number): FaceLandmarkerResult | null {
    if (!this.landmarker || this.mode !== 'VIDEO') return null;
    return this.landmarker.detectForVideo(video, timestampMs);
  }

  async detectImage(source: HTMLImageElement | HTMLCanvasElement | ImageBitmap): Promise<FaceLandmarkerResult> {
    const lm = await this.ensureInitialized('IMAGE', 3);
    return lm.detect(source);
  }

  getInfo(): { delegate: 'GPU' | 'CPU'; modelSource: string; ready: boolean } {
    return {
      delegate: this.lastDelegate,
      modelSource: this.modelSource,
      ready: this.landmarker !== null,
    };
  }

  dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}

export const sharedFaceLandmarker = new FaceLandmarkerService();
