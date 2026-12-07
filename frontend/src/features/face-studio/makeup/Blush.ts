import {
  createBeautyCanvas,
  createSkinMask,
} from '../beauty/SkinSmoothing';

import type { FaceLandmarks } from '../beauty/SkinSmoothing';

export interface BlushSettings {
  color: string;
  intensity: number;
}

export const defaultBlushSettings: BlushSettings = {
  color: '#e88b9b',
  intensity: 0,
};

interface CheekRegion {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  rotation: number;
}

function getCheekRegions(
  landmarks: FaceLandmarks,
  width: number,
  height: number,
): CheekRegion[] {
  const rightEye = landmarks[33];
  const leftEye = landmarks[263];

  const rightMouth = landmarks[61];
  const leftMouth = landmarks[291];

  const points = [
    rightEye,
    leftEye,
    rightMouth,
    leftMouth,
  ];

  if (
    points.some(
      (point) =>
        !point ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
    )
  ) {
    return [];
  }

  const eyeDistance = Math.hypot(
    (leftEye.x - rightEye.x) * width,
    (leftEye.y - rightEye.y) * height,
  );

  if (eyeDistance <= 0) return [];

  const rotation = Math.atan2(
    (leftEye.y - rightEye.y) * height,
    (leftEye.x - rightEye.x) * width,
  );

  return [
    {
      x: (rightEye.x * 0.55 + rightMouth.x * 0.45) * width,
      y: (rightEye.y * 0.45 + rightMouth.y * 0.55) * height,
      radiusX: eyeDistance * 0.18,
      radiusY: eyeDistance * 0.12,
      rotation: rotation - 0.15,
    },
    {
      x: (leftEye.x * 0.55 + leftMouth.x * 0.45) * width,
      y: (leftEye.y * 0.45 + leftMouth.y * 0.55) * height,
      radiusX: eyeDistance * 0.18,
      radiusY: eyeDistance * 0.12,
      rotation: rotation + 0.15,
    },
  ];
}

function drawCheek(
  context: CanvasRenderingContext2D,
  region: CheekRegion,
  color: string,
) {
  context.save();

  context.translate(region.x, region.y);
  context.rotate(region.rotation);
  context.scale(region.radiusX, region.radiusY);

  const gradient = context.createRadialGradient(
    0, 0, 0,
    0, 0, 1,
  );

  gradient.addColorStop(0, color);
  gradient.addColorStop(0.35, color);
  gradient.addColorStop(1, 'transparent');

  context.fillStyle = gradient;

  context.beginPath();
  context.arc(0, 0, 1, 0, Math.PI * 2);
  context.fill();

  context.restore();
}

export function applyBlush(
  source: HTMLCanvasElement,
  faces: readonly FaceLandmarks[],
  settings: BlushSettings,
): HTMLCanvasElement {
  const width = source.width;
  const height = source.height;

  const { canvas, context } = createBeautyCanvas(
    width,
    height,
  );

  context.drawImage(source, 0, 0);

  const intensity = Math.min(
    100,
    Math.max(0, settings.intensity),
  ) / 100;

  if (intensity === 0 || faces.length === 0) {
    return canvas;
  }

  const overlay = createBeautyCanvas(width, height);

  for (const landmarks of faces) {
    const regions = getCheekRegions(
      landmarks,
      width,
      height,
    );

    for (const region of regions) {
      drawCheek(
        overlay.context,
        region,
        settings.color,
      );
    }
  }

  const mask = createSkinMask(
    width,
    height,
    faces,
  );

  overlay.context.globalCompositeOperation =
    'destination-in';

  overlay.context.drawImage(mask, 0, 0);

  context.save();

  context.globalCompositeOperation = 'soft-light';

  context.globalAlpha = intensity * 0.8;

  context.drawImage(overlay.canvas, 0, 0);

  context.restore();

  return canvas;
}