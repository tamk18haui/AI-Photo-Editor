export type SelectionMode = 'rectangle' | 'ellipse' | 'lasso';

export type SelectionPoint = {
  x: number;
  y: number;
};

export type SelectionRegion = {
  mode: SelectionMode;
  points: SelectionPoint[];
  inverted: boolean;
};

export function clampPoint(point: SelectionPoint): SelectionPoint {
  return {
    x: Math.max(0, Math.min(1, point.x)),
    y: Math.max(0, Math.min(1, point.y))
  };
}

export function selectionBounds(points: SelectionPoint[]) {
  if (!points.length) return null;

  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);

  const x = Math.min(...xs);
  const y = Math.min(...ys);

  return {
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y
  };
}

export function createSelection(
  mode: SelectionMode,
  points: SelectionPoint[]
): SelectionRegion | null {
  if (points.length < 2) return null;

  if (points.some(point =>
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  )) {
    return null;
  }

  const normalized = points.map(clampPoint);

  const bounds = selectionBounds(normalized);

  if (!bounds || bounds.width < 0.002 || bounds.height < 0.002) {
    return null;
  }

  if (mode === 'lasso' && normalized.length < 3) {
    return null;
  }

  return {
    mode,
    points: mode === 'lasso'
      ? normalized
      : [
        {
          x: bounds.x,
          y: bounds.y
        },
        {
          x: bounds.x + bounds.width,
          y: bounds.y + bounds.height
        }
      ],
    inverted: false
  };
}

export function selectionPath(
  region: SelectionRegion,
  width = 100,
  height = 100
): string {
  const bounds = selectionBounds(region.points);

  if (!bounds) return '';

  const x = bounds.x * width;
  const y = bounds.y * height;
  const w = bounds.width * width;
  const h = bounds.height * height;

  if (region.mode === 'rectangle') {
    return `M ${x} ${y}
      H ${x + w}
      V ${y + h}
      H ${x}
      Z`;
  }

  if (region.mode === 'ellipse') {
    const rx = w / 2;
    const ry = h / 2;
    const cx = x + rx;
    const cy = y + ry;

    return `M ${cx - rx} ${cy}
      A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy}
      A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy}
      Z`;
  }

  return region.points.map((point, index) =>
    `${index === 0 ? 'M' : 'L'}
     ${point.x * width}
     ${point.y * height}`
  ).join(' ') + ' Z';
}

export function invertSelection(
  region: SelectionRegion
): SelectionRegion {
  return {
    ...region,
    inverted: !region.inverted
  };
}

export function createSelectionMask(
  region: SelectionRegion,
  width: number,
  height: number
): HTMLCanvasElement {
  const w = Math.round(width);
  const h = Math.round(height);

  if (
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    w <= 0 ||
    h <= 0 ||
    w * h > 80000000
  ) {
    throw new Error('Kích thước mặt nạ không hợp lệ');
  }

  const canvas = document.createElement('canvas');

  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Không thể tạo mặt nạ');
  }

  ctx.fillStyle = region.inverted ? '#ffffff' : '#000000';

  ctx.fillRect(0, 0, w, h);

  const path = new Path2D(
    selectionPath(region, w, h)
  );

  ctx.fillStyle = region.inverted ? '#000000' : '#ffffff';

  ctx.fill(path, 'evenodd');

  return canvas;
}