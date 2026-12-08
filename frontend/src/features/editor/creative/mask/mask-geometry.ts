import { selectionPath } from '../selection/selection-geometry';

import type {
  SelectionPoint,
  SelectionRegion
} from '../selection/selection-geometry';

import type { MaskToolType } from './MaskTool';

export type MaskStroke = {
  tool: MaskToolType;
  width: number;
  points: SelectionPoint[];
};

export type MaskData = {
  region: SelectionRegion | null;
  inverted: boolean;
  strokes: MaskStroke[];
};

export function createEmptyMask(): MaskData {
  return {
    region: null,
    inverted: false,
    strokes: []
  };
}

export function maskFromSelection(
  region: SelectionRegion
): MaskData {
  return {
    region,
    inverted: false,
    strokes: []
  };
}

export function addMaskStroke(
  mask: MaskData | null,
  stroke: MaskStroke
): MaskData {
  const current = mask ?? createEmptyMask();
  if (
    !Number.isFinite(stroke.width) ||
    stroke.width <= 0 ||
    !stroke.points.length ||
    stroke.points.some(point =>
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    )
  ) {
    return current;
  }

  return {
    ...current,
    strokes: [...current.strokes, stroke]
  };
}

export function invertMask(mask: MaskData): MaskData {
  return {
    ...mask,
    inverted: !mask.inverted,
    strokes: mask.strokes.map(stroke => ({
      ...stroke,
      tool: stroke.tool === 'brush' ? 'eraser' : 'brush'
    }))
  };
}

export function drawMask(
  canvas: HTMLCanvasElement,
  mask: MaskData,
  color = '#ffffff'
): void {
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Không thể vẽ mặt nạ');
  }

  const width = canvas.width;
  const height = canvas.height;

  ctx.save();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (mask.region) {
    const path = selectionPath(
      mask.region,
      width,
      height
    );

    const inverted =
      mask.region.inverted !== mask.inverted;

    const maskPath = new Path2D(
      inverted
        ? `M 0 0 H ${width} V ${height} H 0 Z ${path}`
        : path
    );

    ctx.fill(maskPath, 'evenodd');
  } else if (mask.inverted) {
    ctx.fillRect(0, 0, width, height);
  }

  for (const stroke of mask.strokes) {
    if (
      !stroke.points.length ||
      !Number.isFinite(stroke.width) ||
      stroke.width <= 0 ||
      stroke.points.some(point =>
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
      )
    ) {
      continue;
    }

    ctx.globalCompositeOperation =
      stroke.tool === 'eraser'
        ? 'destination-out'
        : 'source-over';

    const lineWidth = Math.max(1, stroke.width * width);

    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const first = stroke.points[0];

    ctx.beginPath();

    if (stroke.points.length === 1) {
      ctx.arc(
        first.x * width,
        first.y * height,
        lineWidth / 2,
        0,
        Math.PI * 2
      );

      ctx.fill();
    } else {
      ctx.moveTo(
        first.x * width,
        first.y * height
      );

      for (const point of stroke.points.slice(1)) {
        ctx.lineTo(
          point.x * width,
          point.y * height
        );
      }

      ctx.stroke();
    }
  }

  ctx.restore();
}

export function exportMaskPng(
  mask: MaskData,
  width: number,
  height: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const w = Math.round(width);
    const h = Math.round(height);

    if (
      !Number.isFinite(w) ||
      !Number.isFinite(h) ||
      w <= 0 ||
      h <= 0 ||
      w * h > 80000000
    ) {
      reject(new Error('Kích thước mặt nạ không hợp lệ'));
      return;
    }

    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    drawMask(canvas, mask);

    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Không thể xuất mặt nạ'));
      return;
    }

    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    canvas.toBlob(blob => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Không thể tạo Mask PNG'));
      }
    }, 'image/png');
  });
}