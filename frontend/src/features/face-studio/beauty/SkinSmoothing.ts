export interface FacePoint {
  x: number;
  y: number;
}

export type FaceLandmarks = readonly FacePoint[];

const faceOval = [
  10, 338, 297, 332, 284, 251, 389, 356, 454,
  323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132,
  93, 234, 127, 162, 21, 54, 103, 67, 109,
];

const rightEye = [
  33, 246, 161, 160, 159, 158, 157, 173,
  133, 155, 154, 153, 145, 144, 163, 7,
];

const leftEye = [
  362, 398, 384, 385, 386, 387, 388, 466,
  263, 249, 390, 373, 374, 380, 381, 382,
];

const lips = [
  61, 185, 40, 39, 37, 0, 267, 269, 270,
  409, 291, 375, 321, 405, 314, 17,
  84, 181, 91, 146,
];

const rightEyebrow = [
  70, 63, 105, 66, 107,
  55, 65, 52, 53, 46,
];

const leftEyebrow = [
  336, 296, 334, 293, 300,
  276, 283, 282, 295, 285,
];

export function createBeautyCanvas(
  width: number,
  height: number,
) {
  const canvas = document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Không thể khởi tạo Canvas.');
  }

  return { canvas, context };
}

function createFacePath(
  landmarks: FaceLandmarks,
  indices: number[],
  width: number,
  height: number,
): Path2D {
  const path = new Path2D();

  let started = false;

  for (const index of indices) {
    const point = landmarks[index];

    if (!point) continue;

    const x = point.x * width;
    const y = point.y * height;

    if (!started) {
      path.moveTo(x, y);
      started = true;
    } else {
      path.lineTo(x, y);
    }
  }

  path.closePath();

  return path;
}

export function createSkinMask(
  width: number,
  height: number,
  faces: readonly FaceLandmarks[],
): HTMLCanvasElement {
  const { canvas, context } = createBeautyCanvas(width, height);

  for (const landmarks of faces) {
    context.fillStyle = '#ffffff';

    const facePath = createFacePath(
      landmarks,
      faceOval,
      width,
      height,
    );

    context.fill(facePath);
  }

  context.globalCompositeOperation = 'destination-out';
  context.strokeStyle = '#ffffff';
  context.lineWidth = Math.max(
    2,
    Math.min(width, height) * 0.003,
  );
  context.lineJoin = 'round';

  const excludedAreas = [
    leftEye,
    rightEye,
    lips,
    leftEyebrow,
    rightEyebrow,
  ];

  for (const landmarks of faces) {
    for (const area of excludedAreas) {
      const path = createFacePath(
        landmarks,
        area,
        width,
        height,
      );

      context.fill(path);
      context.stroke(path);
    }
  }

  context.globalCompositeOperation = 'source-over';

  return canvas;
}

export function applySkinSmoothing(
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

  const blurred = createBeautyCanvas(width, height);

  const radius = Math.max(
    1,
    Math.min(8, Math.min(width, height) * 0.004),
  );

  blurred.context.filter = `blur(${radius}px)`;
  blurred.context.drawImage(source, 0, 0);
  blurred.context.filter = 'none';

  blurred.context.globalCompositeOperation = 'destination-in';
  blurred.context.drawImage(mask, 0, 0);

  context.globalAlpha = amount * 0.65;
  context.drawImage(blurred.canvas, 0, 0);
  context.globalAlpha = 1;

  return canvas;
}