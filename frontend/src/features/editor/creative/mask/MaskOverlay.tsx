import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';

import type { MaskSettings } from './MaskTool';

import {
  addMaskStroke,
  drawMask
} from './mask-geometry';

import type {
  MaskData,
  MaskStroke
} from './mask-geometry';

import { clampPoint } from '../selection/selection-geometry';

interface MaskOverlayProps {
  settings: MaskSettings;
  mask: MaskData | null;
  disabled?: boolean;
  onStroke: (stroke: MaskStroke) => void;
}

export default function MaskOverlay({
  settings,
  mask,
  disabled = false,
  onStroke
}: MaskOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const active = useRef<{
    id: number;
    stroke: MaskStroke;
  } | null>(null);

  const [draft, setDraft] = useState<MaskStroke | null>(null);

  const [size, setSize] = useState({
    width: 1,
    height: 1
  });

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      if (!width || !height) return;

      const scale = Math.min(
        window.devicePixelRatio || 1,
        2048 / Math.max(width, height)
      );

      setSize({
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale))
      });
    };

    resize();

    const observer = new ResizeObserver(resize);

    observer.observe(canvas);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const displayedMask = draft
      ? addMaskStroke(mask, draft)
      : mask;

    if (displayedMask) {
      drawMask(canvas, displayedMask, '#ef4444');
    } else {
      const ctx = canvas.getContext('2d');

      ctx?.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );
    }
  }, [mask, draft, size]);

  const getPoint = (
    e: PointerEvent<HTMLCanvasElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();

    if (!rect.width || !rect.height) return null;

    return clampPoint({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    });
  };

  const startStroke = (
    e: PointerEvent<HTMLCanvasElement>
  ) => {
    if (disabled || e.button !== 0 || active.current) return;

    const point = getPoint(e);

    if (!point) return;

    const rect = e.currentTarget.getBoundingClientRect();

    e.preventDefault();
    e.stopPropagation();

    e.currentTarget.setPointerCapture(e.pointerId);

    const stroke: MaskStroke = {
      tool: settings.tool,
      width: Math.max(1, settings.width) / rect.width,
      points: [point]
    };

    active.current = {
      id: e.pointerId,
      stroke
    };

    setDraft(stroke);
  };

  const moveStroke = (
    e: PointerEvent<HTMLCanvasElement>
  ) => {
    const current = active.current;

    if (
      disabled ||
      !current ||
      current.id !== e.pointerId
    ) return;

    const point = getPoint(e);

    if (!point) return;

    const points = current.stroke.points;
    const last = points[points.length - 1];

    if (
      Math.hypot(
        point.x - last.x,
        point.y - last.y
      ) < 0.001
    ) return;

    const nextPoints = points.length >= 1024
      ? points.filter((_, index) => index % 2 === 0)
      : points;

    current.stroke = {
      ...current.stroke,
      points: [...nextPoints, point]
    };

    setDraft(current.stroke);
  };

  const finishStroke = (
    e: PointerEvent<HTMLCanvasElement>
  ) => {
    const current = active.current;

    if (!current || current.id !== e.pointerId) return;

    const point = getPoint(e);

    if (point) {
      const points = current.stroke.points;
      const last = points[points.length - 1];

      if (
        Math.hypot(
          point.x - last.x,
          point.y - last.y
        ) > 0.000001
      ) {
        current.stroke = {
          ...current.stroke,
          points: [...points, point]
        };
      }
    }

    active.current = null;
    setDraft(null);

    if (!disabled) {
      onStroke(current.stroke);
    }
  };

  const cancelStroke = (
    e: PointerEvent<HTMLCanvasElement>
  ) => {
    if (active.current?.id !== e.pointerId) return;

    active.current = null;
    setDraft(null);
  };

  return (
    <canvas
      ref={canvasRef}
      className="n2-mask-overlay"
      width={size.width}
      height={size.height}
      aria-label="Vẽ mặt nạ trên ảnh"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 100000,
        opacity: settings.overlayOpacity / 100,
        touchAction: 'none',
        userSelect: 'none',
        cursor: disabled ? 'not-allowed' : 'crosshair'
      }}
      onPointerDown={startStroke}
      onPointerMove={moveStroke}
      onPointerUp={finishStroke}
      onPointerCancel={cancelStroke}
      onLostPointerCapture={cancelStroke}
    />
  );
}