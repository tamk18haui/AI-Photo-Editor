import { useRef, useState, type PointerEvent } from 'react';
import {
  clampPoint,
  createSelection,
  selectionPath
} from './selection-geometry';

import type {
  SelectionMode,
  SelectionPoint,
  SelectionRegion
} from './selection-geometry';

interface SelectionOverlayProps {
  mode: SelectionMode;
  region: SelectionRegion | null;
  onChange: (region: SelectionRegion | null) => void;
  disabled?: boolean;
}

export default function SelectionOverlay({
  mode,
  region,
  onChange,
  disabled = false
}: SelectionOverlayProps) {
  const active = useRef<{
    id: number;
    mode: SelectionMode;
    points: SelectionPoint[];
  } | null>(null);

  const [draft, setDraft] = useState<SelectionPoint[] | null>(null);

  const getPoint = (
    e: PointerEvent<SVGSVGElement>
  ): SelectionPoint | null => {
    const rect = e.currentTarget.getBoundingClientRect();

    if (!rect.width || !rect.height) return null;

    return clampPoint({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    });
  };

  const startSelection = (
    e: PointerEvent<SVGSVGElement>
  ) => {
    if (disabled || e.button !== 0 || active.current) return;

    const point = getPoint(e);

    if (!point) return;

    e.preventDefault();
    e.stopPropagation();

    e.currentTarget.setPointerCapture(e.pointerId);

    active.current = {
      id: e.pointerId,
      mode,
      points: [point]
    };

    setDraft([point]);
  };

  const moveSelection = (
    e: PointerEvent<SVGSVGElement>
  ) => {
    const current = active.current;

    if (disabled || !current || current.id !== e.pointerId) return;

    const point = getPoint(e);

    if (!point) return;

    if (current.mode === 'lasso') {
      const last = current.points.at(-1)!;

      if (Math.hypot(point.x - last.x, point.y - last.y) < 0.002) {
        return;
      }

      if (current.points.length >= 1024) {
        current.points = current.points.filter(
          (_, index) => index % 2 === 0
        );
      }

      current.points.push(point);
    } else {
      current.points = [
        current.points[0],
        point
      ];
    }

    setDraft([...current.points]);
  };

  const finishSelection = (
    e: PointerEvent<SVGSVGElement>
  ) => {
    const current = active.current;

    if (!current || current.id !== e.pointerId) return;

    const point = getPoint(e);

    if (point) {
      if (current.mode === 'lasso') {
        current.points.push(point);
      } else {
        current.points = [
          current.points[0],
          point
        ];
      }
    }

    const next = createSelection(
      current.mode,
      current.points
    );

    active.current = null;
    setDraft(null);

    if (!disabled && next) {
  onChange(next);
}
  };

  const cancelSelection = (
  e: PointerEvent<SVGSVGElement>
) => {
  if (active.current?.id !== e.pointerId) return;

  active.current = null;
  setDraft(null);
};

  const displayedRegion = draft
    ? createSelection(active.current?.mode ?? mode, draft)
    : region;

  const path = displayedRegion
    ? selectionPath(displayedRegion)
    : '';

  return (
    <svg
      className="n2-selection-overlay"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-label="Chọn vùng trên ảnh"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 100000,
        touchAction: 'none',
        cursor: disabled ? 'not-allowed' : 'crosshair'
      }}
      onPointerDown={startSelection}
      onPointerMove={moveSelection}
      onPointerUp={finishSelection}
      onPointerCancel={cancelSelection}
      onLostPointerCapture={cancelSelection}
    >
      {path && displayedRegion && (
        <g pointerEvents="none">
          <path
            d={
              displayedRegion.inverted
                ? `M 0 0 H 100 V 100 H 0 Z ${path}`
                : path
            }
            fill="#ef233c"
            fillOpacity={0.43}
            fillRule="evenodd"
          />

          <path
            d={path}
            fill="none"
            stroke="#ffffff"
            strokeWidth={1.7}
            vectorEffect="non-scaling-stroke"
          />

          <path
            d={path}
            fill="none"
            stroke="#d91f38"
            strokeWidth={1.2}
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      )}
    </svg>
  );
}