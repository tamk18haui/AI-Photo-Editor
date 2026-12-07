import {
  FaceLandmarker,
  FilesetResolver,
} from '@mediapipe/tasks-vision';

let detectorPromise: Promise<FaceLandmarker> | null = null;

export function initializeFaceDetector(): Promise<FaceLandmarker> {
  if (!detectorPromise) {
    detectorPromise = createFaceDetector().catch((error) => {
      detectorPromise = null;
      throw error;
    });
  }

  return detectorPromise;
}

async function createFaceDetector(): Promise<FaceLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
  );

  return FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      delegate: 'CPU',
    },
    runningMode: 'IMAGE',
    numFaces: 5,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
  });
}

export async function detectFaces(
  image: HTMLImageElement | HTMLCanvasElement
) {
  const detector = await initializeFaceDetector();

  const result = detector.detect(image);

  return result.faceLandmarks;
}