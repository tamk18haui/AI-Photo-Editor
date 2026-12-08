import { useRef, useState, type PointerEvent } from 'react';
import type { InkPoint, InkSettings } from './creative-geometry';
import { inkPath } from './creative-geometry';

type Props = {
  settings: InkSettings;
  aspect: number;
  onStroke: (points: InkPoint[], width: number) => void;
  onErase: (points: InkPoint[], width: number) => void;
};

type ActiveStroke = {
  id: number;
  points: InkPoint[];
  width: number;
};

export default function InkOverlay({
  settings,
  aspect,
  onStroke,
  onErase
}: Props) {
  const active = useRef<ActiveStroke | null>(null);

  const [draft, setDraft] = useState<InkPoint[]>([]);

  const [cursor, setCursor] = useState<{
    point: InkPoint;
    width: number;
  } | null>(null);

  const getPoint = (
    e: PointerEvent<SVGSVGElement>
  ): InkPoint | null => {
    const rect = e.currentTarget.getBoundingClientRect();

    if (rect.width <= 0) return null;

    return {
      x: Math.max(
        0,
        Math.min(100, (e.clientX - rect.left) / rect.width * 100)
      ),
      y: Math.max(
        0,
        Math.min(100 / aspect, (e.clientY - rect.top) / rect.width * 100)
      )
    };
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || active.current) return;

    const point = getPoint(e);

    if (!point) return;

    e.preventDefault();
    e.stopPropagation();

    e.currentTarget.setPointerCapture(e.pointerId);

    const width = e.currentTarget.getBoundingClientRect().width;

    active.current = {
      id: e.pointerId,
      points: [point],
      width
    };

    setDraft([point]);
    setCursor({ point, width });
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const point = getPoint(e);

    if (!point) return;

    const width = e.currentTarget.getBoundingClientRect().width;

    setCursor({ point, width });

    const stroke = active.current;

    if (!stroke || stroke.id !== e.pointerId) return;

    const last = stroke.points.at(-1)!;

    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.15) {
      return;
    }

    if (stroke.points.length >= 510) {
      stroke.points = stroke.points.filter((_, i) => i % 2 === 0);
    }

    stroke.points.push(point);

    setDraft([...stroke.points]);
  };

  const up = (e: PointerEvent<SVGSVGElement>) => {
    const stroke = active.current;

    if (!stroke || stroke.id !== e.pointerId) return;

    const point = getPoint(e);
    const last = stroke.points.at(-1)!;

    if (
      point &&
      Math.hypot(point.x - last.x, point.y - last.y) > 0.001
    ) {
      stroke.points.push(point);
    }

    active.current = null;
    setDraft([]);

    if (settings.tool === 'eraser') {
      onErase(stroke.points, stroke.width);
    } else {
      onStroke(stroke.points, stroke.width);
    }
  };

  const cancel = () => {
    active.current = null;
    setDraft([]);
    setCursor(null);
  };

  const isEraser = settings.tool === 'eraser';

  const previewWidth = active.current?.width ?? cursor?.width ?? 1;

  const strokeWidth = settings.width * 100 / previewWidth;

  const opacity = isEraser
    ? 0.7
    : settings.opacity / 100 *
      (settings.tool === 'highlighter' ? 0.35 : 1);

  return (
    <svg
      className="n5-ink-overlay"
      viewBox={`0 0 100 ${100 / aspect}`}
      preserveAspectRatio="none"
      aria-label="Vẽ trực tiếp lên ảnh"
      style={{
        touchAction: 'none',
        cursor: 'none'
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onLostPointerCapture={() => {
        if (active.current) cancel();
      }}
      onPointerLeave={() => setCursor(null)}
    >
      {draft.length > 0 && (
        <path
          d={inkPath(draft)}
          stroke={isEraser ? '#f87171' : settings.color}
          strokeWidth={strokeWidth}
          opacity={opacity}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}

      {cursor && (
        <g pointerEvents="none">
          <circle
            cx={cursor.point.x}
            cy={cursor.point.y}
            r={settings.width * 50 / cursor.width}
            fill="none"
            stroke="#ffffff"
            strokeWidth={2.5 * 100 / cursor.width}
          />

          <circle
            cx={cursor.point.x}
            cy={cursor.point.y}
            r={settings.width * 50 / cursor.width}
            fill="none"
            stroke={isEraser ? '#ef4444' : '#333333'}
            strokeWidth={1 * 100 / cursor.width}
          />
        </g>
      )}
    </svg>
  );
}