import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import { getCreativePoint } from '../creativeCoordinates';

import type {
  DrawingSettings,
  DrawingToolType,
} from './DrawingTool';

export interface DrawingPoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  id: string;
  tool: DrawingToolType;
  color: string;
  width: number;
  opacity: number;
  points: DrawingPoint[];
}

interface DrawingCanvasProps {
  settings: DrawingSettings;
  strokes: DrawingStroke[];
  locked?: boolean;
  onChange: (strokes: DrawingStroke[]) => void;
}

interface DrawingInteraction {
  pointerId: number;
  stroke: DrawingStroke;
}

function createDrawingCursor(settings: DrawingSettings) {
  const diameter = Math.max(1, Math.min(50, settings.width));
  const radius = diameter / 2;
  const center = Math.max(28, Math.ceil(radius) + 4);
  const size = Math.ceil(center + Math.max(radius + 4, 28));
  const toolIcon = settings.tool === 'eraser'
    ? `<g transform="translate(8 -10) rotate(-42)">
        <rect x="-5" y="-9" width="10" height="18" rx="2" fill="#fb718b" stroke="white" stroke-width="3"/>
        <rect x="-5" y="-9" width="10" height="18" rx="2" fill="#fb718b" stroke="#222" stroke-width="1.2"/>
        <path d="M-5 3H5" stroke="white" stroke-width="1.5"/>
      </g>`
    : `<g>
        <path d="M0 0L3 -8L18 -23Q20 -25 22 -23L25 -20Q27 -18 25 -16L10 -1Z" fill="white" stroke="white" stroke-width="3" stroke-linejoin="round"/>
        <path d="M0 0L3 -8L18 -23Q20 -25 22 -23L25 -20Q27 -18 25 -16L10 -1Z" fill="#ffffff" stroke="#25252b" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M3 -8L10 -1L0 0Z" fill="#25252b"/>
        <path d="M6 -10L19 -23L25 -17L12 -4Z" fill="#7850eb"/>
        <path d="M6 -10L12 -4M17 -21L23 -15" stroke="#25252b" stroke-width="1"/>
      </g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <g transform="translate(${center} ${center})">
      <circle r="${radius}" fill="none" stroke="white" stroke-width="2.8"/>
      <circle r="${radius}" fill="none" stroke="#25252b" stroke-width="1"/>
      ${toolIcon}
    </g>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${center} ${center}, crosshair`;
}

export function renderDrawingStrokes(
  canvas: HTMLCanvasElement,
  strokes: readonly DrawingStroke[],
) {
  const context = canvas.getContext('2d');

  if (!context) return;

  const width = canvas.width;
  const height = canvas.height;

  context.clearRect(0, 0, width, height);

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;

    context.save();

    context.globalCompositeOperation =
      stroke.tool === 'eraser' ? 'destination-out' : 'source-over';

    context.globalAlpha =
      stroke.tool === 'eraser' ? 1 : stroke.opacity;

    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.lineWidth = stroke.width * Math.min(width, height);
    context.lineCap = 'round';
    context.lineJoin = 'round';

    const firstPoint = stroke.points[0];

    context.beginPath();

    if (stroke.points.length === 1) {
      context.arc(
        firstPoint.x * width,
        firstPoint.y * height,
        context.lineWidth / 2,
        0,
        Math.PI * 2,
      );
      context.fill();
    } else {
      context.moveTo(firstPoint.x * width, firstPoint.y * height);

      for (const point of stroke.points.slice(1)) {
        context.lineTo(point.x * width, point.y * height);
      }

      context.stroke();
    }

    context.restore();
  }
}

export default function DrawingCanvas({
  settings,
  strokes,
  locked = false,
  onChange,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<DrawingInteraction | null>(null);
  const enabled = settings.enabled && !locked;

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    if (!enabled) {
      interactionRef.current = null;
    }

    const render = () => {
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);

      if (!width || !height) return;

      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      const activeStroke = interactionRef.current?.stroke;

      renderDrawingStrokes(
        canvas,
        activeStroke ? [...strokes, activeStroke] : strokes,
      );
    };

    render();

    const observer = new ResizeObserver(render);
    observer.observe(canvas);

    return () => observer.disconnect();
  }, [strokes, enabled]);

  const getPoint = (
    event: PointerEvent<HTMLCanvasElement>,
  ): DrawingPoint => {
    const point = getCreativePoint(
      event.currentTarget,
      event.clientX,
      event.clientY,
    );

    return {
      x: Math.min(1, Math.max(0, point.x)),
      y: Math.min(1, Math.max(0, point.y)),
    };
  };

  const renderPreview = () => {
    const canvas = canvasRef.current;
    const activeStroke = interactionRef.current?.stroke;

    if (!canvas) return;

    renderDrawingStrokes(
      canvas,
      activeStroke ? [...strokes, activeStroke] : strokes,
    );
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!enabled || event.button !== 0 || interactionRef.current) return;

    event.preventDefault();
    event.stopPropagation();

    const bounds = event.currentTarget.getBoundingClientRect();
    const baseSize = Math.min(bounds.width, bounds.height);

    if (baseSize <= 0) return;

    const stroke: DrawingStroke = {
      id: crypto.randomUUID(),
      tool: settings.tool,
      color: settings.color,
      width: settings.width / baseSize,
      opacity: settings.opacity / 100,
      points: [getPoint(event)],
    };

    interactionRef.current = {
      pointerId: event.pointerId,
      stroke,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
    renderPreview();
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const interaction = interactionRef.current;

    if (!enabled || !interaction || interaction.pointerId !== event.pointerId) return;

    event.preventDefault();
    event.stopPropagation();

    const point = getPoint(event);
    const last = interaction.stroke.points[interaction.stroke.points.length - 1];

    if (point.x === last.x && point.y === last.y) return;

    interaction.stroke.points.push(point);
    renderPreview();
  };

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const interaction = interactionRef.current;

    if (!interaction || interaction.pointerId !== event.pointerId) return;

    event.stopPropagation();

    const point = getPoint(event);
    const lastPoint = interaction.stroke.points[interaction.stroke.points.length - 1];

    if (point.x !== lastPoint.x || point.y !== lastPoint.y) {
      interaction.stroke.points.push(point);
    }

    const nextStrokes = [...strokes, interaction.stroke];
    interactionRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    renderDrawingStrokes(event.currentTarget, nextStrokes);
    onChange(nextStrokes);
  };

  const cancelDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    if (interactionRef.current?.pointerId !== event.pointerId) return;

    interactionRef.current = null;
    renderPreview();
  };

  return (
    <canvas
      ref={canvasRef}
      data-creative-drawing-surface="true"
      aria-label="Lớp vẽ trên ảnh"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={cancelDrawing}
      onLostPointerCapture={cancelDrawing}
      onClick={(event) => event.stopPropagation()}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: enabled ? 'auto' : 'none',
        touchAction: enabled ? 'none' : 'auto',
        cursor: enabled ? createDrawingCursor(settings) : 'default',
      }}
    />
  );
}
