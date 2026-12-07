import {
  createBeautyCanvas,
  createSkinMask,
} from './SkinSmoothing';

import type { FaceLandmarks } from './SkinSmoothing';

export function applySkinBrightness(
  source: HTMLCanvasElement,
  faces: readonly FaceLandmarks[],
  strength: number,
): HTMLCanvasElement {
  const width = source.width;
  const height = source.height;

  const { canvas, context } = createBeautyCanvas(
    width,
    height,
  );

  context.drawImage(source, 0, 0);

  const amount = Math.min(100, Math.max(0, strength)) / 100;

  if (amount === 0 || faces.length === 0) {
    return canvas;
  }

  const mask = createSkinMask(width, height, faces);

  const brightened = createBeautyCanvas(width, height);

  const brightness = 100 + amount * 25;

  brightened.context.filter = `brightness(${brightness}%)`;

  brightened.context.drawImage(source, 0, 0);

  brightened.context.filter = 'none';

  brightened.context.globalCompositeOperation =
    'destination-in';

  brightened.context.drawImage(mask, 0, 0);

  context.drawImage(brightened.canvas, 0, 0);

  return canvas;
}