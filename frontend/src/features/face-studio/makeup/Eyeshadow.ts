import {
  createBeautyCanvas,
  createSkinMask,
} from '../beauty/SkinSmoothing';

import type { FaceLandmarks } from '../beauty/SkinSmoothing';

export interface EyeshadowSettings {
  color: string;
  intensity: number;
}

export const defaultEyeshadowSettings: EyeshadowSettings = {
  color: '#9966aa',
  intensity: 0,
};

const rightUpperEye = [
  33, 246, 161, 160, 159, 158, 157, 173, 133,
];

const leftUpperEye = [
  362, 398, 384, 385, 386, 387, 388, 466, 263,
];

const rightEyebrow = [
  46, 53, 52, 65, 55,
];

const leftEyebrow = [
  285, 295, 282, 283, 276,
];

function drawEyeshadow(
  context: CanvasRenderingContext2D,
  landmarks: FaceLandmarks,
  eyeIndices: number[],
  eyebrowIndices: number[],
  width: number,
  height: number,
  color: string,
) {
  const eyePoints = eyeIndices.map(
    (index) => landmarks[index]
  );

  const eyebrowPoints = eyebrowIndices.map(
    (index) => landmarks[index]
  );

  const points = [...eyePoints, ...eyebrowPoints];

  if (
    points.some(
      (point) =>
        !point ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
    )
  ) {
    return;
  }

  const eyebrowCenter = eyebrowPoints.reduce(
    (center, point) => ({
      x: center.x + point.x / eyebrowPoints.length,
      y: center.y + point.y / eyebrowPoints.length,
    }),
    { x: 0, y: 0 },
  );

  const path = new Path2D();

  eyePoints.forEach((point, index) => {
    const x = point.x * width;
    const y = point.y * height;

    if (index === 0) {
      path.moveTo(x, y);
    } else {
      path.lineTo(x, y);
    }
  });

  [...eyePoints].reverse().forEach((point) => {
    const x =
      (point.x * 0.55 + eyebrowCenter.x * 0.45) * width;

    const y =
      (point.y * 0.55 + eyebrowCenter.y * 0.45) * height;

    path.lineTo(x, y);
  });

  path.closePath();

  const eyeWidth = Math.hypot(
    (eyePoints[0].x - eyePoints[eyePoints.length - 1].x) * width,
    (eyePoints[0].y - eyePoints[eyePoints.length - 1].y) * height,
  );

  const blurRadius = Math.max(
    0.5,
    Math.min(6, eyeWidth * 0.025),
  );

  context.save();

  context.fillStyle = color;
  context.filter = `blur(${blurRadius}px)`;

  context.fill(path);

  context.restore();
}

export function applyEyeshadow(
  source: HTMLCanvasElement,
  faces: readonly FaceLandmarks[],
  settings: EyeshadowSettings,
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
    drawEyeshadow(
      overlay.context,
      landmarks,
      rightUpperEye,
      rightEyebrow,
      width,
      height,
      settings.color,
    );

    drawEyeshadow(
      overlay.context,
      landmarks,
      leftUpperEye,
      leftEyebrow,
      width,
      height,
      settings.color,
    );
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

  context.globalCompositeOperation = 'color';
  context.globalAlpha = intensity * 0.65;

  context.drawImage(overlay.canvas, 0, 0);

  context.restore();

  return canvas;
}