import { createBeautyCanvas } from '../beauty/SkinSmoothing';

import type { FaceLandmarks } from '../beauty/SkinSmoothing';

export interface LipstickSettings {
  color: string;
  intensity: number;
}

export const defaultLipstickSettings: LipstickSettings = {
  color: '#c0395a',
  intensity: 0,
};

const outerLips = [
  61, 185, 40, 39, 37, 0, 267, 269, 270,
  409, 291, 375, 321, 405, 314, 17,
  84, 181, 91, 146,
];

const innerLips = [
  78, 191, 80, 81, 82, 13, 312, 311, 310,
  415, 308, 324, 318, 402, 317, 14,
  87, 178, 88, 95,
];

function addLipContour(
  path: Path2D,
  landmarks: FaceLandmarks,
  indices: number[],
  width: number,
  height: number,
): boolean {
  const points = indices.map(
    (index) => landmarks[index]
  );

  if (
    points.some(
      (point) =>
        !point ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
    )
  ) {
    return false;
  }

  points.forEach((point, index) => {
    const x = point.x * width;
    const y = point.y * height;

    if (index === 0) {
      path.moveTo(x, y);
    } else {
      path.lineTo(x, y);
    }
  });

  path.closePath();

  return true;
}

export function applyLipstick(
  source: HTMLCanvasElement,
  faces: readonly FaceLandmarks[],
  settings: LipstickSettings,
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

  for (const landmarks of faces) {
    const lipPath = new Path2D();

    const outerValid = addLipContour(
      lipPath,
      landmarks,
      outerLips,
      width,
      height,
    );

    const innerValid = addLipContour(
      lipPath,
      landmarks,
      innerLips,
      width,
      height,
    );

    if (!outerValid || !innerValid) continue;

    context.save();

    context.clip(lipPath, 'evenodd');

    context.globalCompositeOperation = 'color';

    context.globalAlpha = intensity * 0.7;

    context.fillStyle = settings.color;

    context.fillRect(0, 0, width, height);

    context.restore();
  }

  return canvas;
}