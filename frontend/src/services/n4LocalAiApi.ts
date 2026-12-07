/** N4 FULL V3 - N1/N2 handoff. Browser -> Spring Boot ONLY; never talk to Python Runner. */
import { apiClient } from './apiClient';

export type FaceRegion =
  | 'SKIN' | 'FACE' | 'HAIR' | 'NOSE' | 'EARS' | 'NECK'
  | 'LIPS' | 'UPPER_LIP' | 'LOWER_LIP'
  | 'LEFT_EYE' | 'RIGHT_EYE' | 'EYELIDS'
  | 'EYEBROWS' | 'LEFT_EYEBROW' | 'RIGHT_EYEBROW' | 'TEETH'
  | 'CHEEKS' | 'LEFT_CHEEK' | 'RIGHT_CHEEK'
  | 'IRIS' | 'LEFT_IRIS' | 'RIGHT_IRIS';
export type MakeupEffect =
  | 'LIPSTICK' | 'LIP_GLOSS' | 'EYESHADOW' | 'EYELINER'
  | 'EYEBROW_COLOR' | 'BLUSH' | 'FOUNDATION' | 'SKIN_SMOOTH'
  | 'HAIR_COLOR' | 'TEETH_WHITEN' | 'EYE_COLOR' | 'FACE_RELIGHT'
  | 'LIP_MATTE' | 'CONTOUR' | 'HIGHLIGHT' | 'UNDER_EYE_BRIGHTEN';
export type BlendMode = 'NORMAL' | 'MULTIPLY' | 'OVERLAY' | 'SOFT_LIGHT' | 'SCREEN';
export type AiJobStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface AssetRef { projectId: number; assetId: number }
export interface FaceBox { x: number; y: number; width: number; height: number }
export interface FaceData {
  faceIndex: number;
  boundingBox: FaceBox;
  landmarks?: Array<{ x: number; y: number; z?: number }>;
}
export interface FaceDetection extends AssetRef {
  imageWidth: number; imageHeight: number; faces: FaceData[];
}
export interface FaceRegionRequest extends AssetRef {
  faceIndex: number;
  regions: FaceRegion[];
  baseRevisionId?: number | null;
  outputMode?: 'REGION_MASK' | 'LABEL_MAP';
}
export interface FaceMaskAsset {
  region: FaceRegion; maskAssetId: number;
  width: number; height: number; url: string;
}
export interface FaceRegionResponse extends AssetRef {
  faceIndex: number;
  masks: FaceMaskAsset[];
  baseRevisionId: number | null;
}
export interface MakeupSetting {
  effect: MakeupEffect;
  intensity: number; // 0..1
  color?: string; // #RRGGBB
  feather?: number; // 0..1
  blendMode?: BlendMode;
  region?: FaceRegion; // must belong to the effect's compatible region family
  params?: Record<string, unknown>;
}
export interface MakeupRequest extends AssetRef {
  faceIndex: number;
  baseRevisionId?: number | null;
  effects: MakeupSetting[]; // 1..24
  outputMode?: 'PREVIEW' | 'FINAL';
  // Do NOT send sourceFaceMaskAssetIds: custom mask override is not supported yet.
}
export interface JobReceipt { jobId: number; status: AiJobStatus }
export interface LocalJob {
  jobId: number; projectId: number; type: string; provider: 'LOCAL';
  status: AiJobStatus; progress: number | null; stage: string | null;
  inputAssetId: number | null; resultAssetId: number | null;
  resultUrl: string | null; errorCode: string | null; error: string | null;
  createdAt: string | null; startedAt: string | null; finishedAt: string | null;
}
export interface N4ApiError {
  status?: number; code?: string; message?: string;
}
export type NormalizedPoint = { x: number; y: number; label?: 0 | 1 };
export type BrushStroke = Array<{ x: number; y: number }>;
export interface SamSelectionParams {
  points?: NormalizedPoint[];
  positiveBrushStrokes?: BrushStroke[];
  negativeBrushStrokes?: BrushStroke[];
  lassoPolygon?: Array<{ x: number; y: number }>;
  box?: [number, number, number, number];
  outputMode?: 'MASK_ONLY' | 'CUT_OUT';
}
export interface LocalCapabilities {
  modelReadiness?: Record<string, { filesPresent: boolean; ready: boolean; status: string }>;
  makeupEffects?: MakeupEffect[];
  makeupEngine?: string;
  readyPolicy?: string;
}

const BASE = '/ai/local'; // apiClient has baseURL: '/api'
const JOB_TIMEOUT_MS = 180_000;

export const n4LocalAiApi = {
  detectFaces: async (asset: AssetRef, baseRevisionId?: number | null): Promise<FaceDetection> =>
    (await apiClient.post<FaceDetection>(`${BASE}/face-detect`,
      { ...asset, baseRevisionId }, { timeout: JOB_TIMEOUT_MS })).data,

  faceLandmarks: async (asset: AssetRef): Promise<FaceDetection> =>
    (await apiClient.post<FaceDetection>(`${BASE}/face-landmarks`, asset,
      { timeout: JOB_TIMEOUT_MS })).data,

  faceRegions: async (request: FaceRegionRequest): Promise<FaceRegionResponse> =>
    (await apiClient.post<FaceRegionResponse>(`${BASE}/face-regions`, request,
      { timeout: JOB_TIMEOUT_MS })).data,

  renderMakeup: async (request: MakeupRequest): Promise<JobReceipt> =>
    (await apiClient.post<JobReceipt>(`${BASE}/makeup`, request)).data,

  capabilities: async (): Promise<LocalCapabilities> =>
    (await apiClient.get<LocalCapabilities>(`${BASE}/capabilities`)).data,

  smartSelection: async (asset: AssetRef, params: SamSelectionParams): Promise<JobReceipt> =>
    (await apiClient.post<JobReceipt>(`${BASE}/operations/smart-selection`,
      { ...asset, params })).data,

  removeObject: async (asset: AssetRef, maskAssetId: number): Promise<JobReceipt> =>
    (await apiClient.post<JobReceipt>(`${BASE}/operations/remove-object`,
      { ...asset, params: { maskAssetId, method: 'LAMA' } })).data,

  upscale: async (asset: AssetRef, scale: 2, tileSize = 128): Promise<JobReceipt> =>
    {
      if (scale !== 2) throw new Error('Chỉ hỗ trợ nâng cấp ảnh 2×.');
      return (await apiClient.post<JobReceipt>('/ai/upscale', { ...asset, scale: 2, tileSize })).data;
    },

  removeBackground: async (asset: AssetRef): Promise<JobReceipt> =>
    (await apiClient.post<JobReceipt>('/ai/remove-background',
      { ...asset, outputMode: 'TRANSPARENT' })).data,

  faceRestore: async (asset: AssetRef, fidelity = 0.7): Promise<JobReceipt> =>
    (await apiClient.post<JobReceipt>('/ai/face-restore', { ...asset, fidelity })).data,

  getJob: async (jobId: number): Promise<LocalJob> =>
    (await apiClient.get<LocalJob>(`${BASE}/jobs/${jobId}`)).data,

  cancelJob: async (jobId: number): Promise<LocalJob> =>
    (await apiClient.post<LocalJob>(`${BASE}/jobs/${jobId}/cancel`)).data,

  retryJob: async (jobId: number): Promise<JobReceipt> =>
    (await apiClient.post<JobReceipt>(`${BASE}/jobs/${jobId}/retry`)).data,

  /** Caller controls polling. No websocket or N5 SSE needed. */
  waitForJob: async (
    jobId: number,
    opts: { intervalMs?: number; timeoutMs?: number; signal?: AbortSignal } = {}
  ): Promise<LocalJob> => {
    const interval = Math.max(300, opts.intervalMs ?? 1500);
    const timeout = opts.timeoutMs ?? 300_000;
    const deadline = Date.now() + timeout;
    while (true) {
      if (opts.signal?.aborted) throw new Error('N4_WAIT_ABORTED');
      const job = await n4LocalAiApi.getJob(jobId);
      if (job.provider !== 'LOCAL') throw new Error('N4_PROVIDER_MISMATCH');
      if (job.status === 'COMPLETED') {
        if (!job.resultAssetId || !job.resultUrl) throw new Error('N4_RESULT_MISSING');
        return job;
      }
      if (job.status === 'FAILED' || job.status === 'CANCELLED') {
        throw new Error(job.errorCode ?? `N4_JOB_${job.status}`);
      }
      if (Date.now() >= deadline) throw new Error('N4_WAIT_TIMEOUT');
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => {
          opts.signal?.removeEventListener('abort', abort);
          resolve();
        }, Math.min(interval, Math.max(100, deadline - Date.now())));
        const abort = () => {
          clearTimeout(t);
          opts.signal?.removeEventListener('abort', abort);
          reject(new Error('N4_WAIT_ABORTED'));
        };
        opts.signal?.addEventListener('abort', abort, { once: true });
      });
    }
  },
};

/** Normalized image-space coordinates, NOT CSS viewport coordinates. */
export function normalizedImagePoint(
  imageX: number, imageY: number, naturalWidth: number, naturalHeight: number
): { x: number; y: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0) throw new Error('Invalid image dimensions');
  return {
    x: Math.max(0, Math.min(1, imageX / naturalWidth)),
    y: Math.max(0, Math.min(1, imageY / naturalHeight)),
  };
}
// LUMINA_V53_X2_ONLY
