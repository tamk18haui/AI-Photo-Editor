export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export type TransformBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  originX: number;
  originY: number;
};

export function rotateVector(
  x: number,
  y: number,
  rotation: number
) {
  const angle = rotation * Math.PI / 180;

  return {
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle)
  };
}

export function resizeFromCorner(
  box: TransformBox,
  corner: ResizeCorner,
  deltaX: number,
  deltaY: number,
  minScale: number,
  maxScale: number
) {
  const cornerX = corner.endsWith('e') ? 1 : 0;
  const cornerY = corner.startsWith('s') ? 1 : 0;

  const anchorX = 1 - cornerX;
  const anchorY = 1 - cornerY;

  const diagonal = rotateVector(
    (cornerX - anchorX) * box.width,
    (cornerY - anchorY) * box.height,
    box.rotation
  );

  const lengthSquared =
    diagonal.x ** 2 + diagonal.y ** 2;

  const rawScale = lengthSquared > 0
    ? 1 + (
        deltaX * diagonal.x +
        deltaY * diagonal.y
      ) / lengthSquared
    : 1;

  const scale = Math.max(
    minScale,
    Math.min(maxScale, rawScale)
  );

  const pivotX = box.width * box.originX;
  const pivotY = box.height * box.originY;

  const anchor = rotateVector(
    box.width * anchorX - pivotX,
    box.height * anchorY - pivotY,
    box.rotation
  );

  return {
    x: box.x + (1 - scale) * (pivotX + anchor.x),
    y: box.y + (1 - scale) * (pivotY + anchor.y),
    width: box.width * scale,
    height: box.height * scale,
    scale
  };
}