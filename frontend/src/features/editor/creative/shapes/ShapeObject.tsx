import { useRef } from 'react';
import type { PointerEvent, CSSProperties } from 'react';
import { RotateCw } from 'lucide-react';
import type { ShapeType, ShapeSettings } from './ShapeTool';
import { getCreativePoint } from '../creativeCoordinates';

export interface ShapeObjectData {
  id: string;
  shape: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  settings: ShapeSettings;
}

interface ShapeObjectProps {
  item: ShapeObjectData;
  selected: boolean;
  locked?: boolean;
  onSelect: () => void;
  onChange: (changes: Partial<Omit<ShapeObjectData, 'id'>>) => void;
}

type InteractionMode = 'move' | 'resize' | 'rotate';

interface Interaction {
  mode: InteractionMode;
  pointerId: number;
  startX: number;
  startY: number;
  startAngle: number;
  item: ShapeObjectData;
  stage: HTMLElement;
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const shapePaths: Record<ShapeType, string> = {
  rectangle: 'M 0 0 H 100 V 100 H 0 Z',
  'rounded-rectangle':
    'M 12 0 H 88 Q 100 0 100 12 V 88 Q 100 100 88 100 H 12 Q 0 100 0 88 V 12 Q 0 0 12 0 Z',
  square: 'M 0 0 H 100 V 100 H 0 Z',
  circle:
    'M 50 0 A 50 50 0 1 1 50 100 A 50 50 0 1 1 50 0 Z',
  ellipse:
    'M 50 0 A 50 50 0 1 1 50 100 A 50 50 0 1 1 50 0 Z',
  triangle: 'M 50 0 L 100 100 H 0 Z',
  'right-triangle': 'M 0 0 L 100 100 H 0 Z',
  diamond: 'M 50 0 L 100 50 L 50 100 L 0 50 Z',
  pentagon: 'M 50 0 L 100 38 L 81 100 H 19 L 0 38 Z',
  hexagon: 'M 25 0 H 75 L 100 50 L 75 100 H 25 L 0 50 Z',
  star:
    'M 50 0 L 65 35 L 100 38 L 74 63 L 82 100 L 50 80 L 18 100 L 26 63 L 0 38 L 35 35 Z',
  heart:
    'M 50 100 C 35 85 0 60 0 30 C 0 0 35 -5 50 20 C 65 -5 100 0 100 30 C 100 60 65 85 50 100 Z',
  arrow:
    'M 0 30 H 60 V 0 L 100 50 L 60 100 V 70 H 0 Z',
  line: 'M 0 50 H 100',
  cross:
    'M 35 0 H 65 V 35 H 100 V 65 H 65 V 100 H 35 V 65 H 0 V 35 H 35 Z',
  'speech-bubble':
    'M 12 0 H 88 Q 100 0 100 12 V 65 Q 100 77 88 77 H 45 L 20 100 V 77 H 12 Q 0 77 0 65 V 12 Q 0 0 12 0 Z',
};

export default function ShapeObject({
  item,
  selected,
  locked = false,
  onSelect,
  onChange,
}: ShapeObjectProps) {
  const objectRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<Interaction | null>(null);

  const startInteraction = (
    event: PointerEvent<HTMLElement>,
    mode: InteractionMode,
  ) => {
    event.stopPropagation();

    if (event.button !== 0) return;

    onSelect();

    if (locked) return;

    const object = objectRef.current;
    const stage = object?.closest<HTMLElement>('.lv3-image-stage')
      ?? object?.parentElement;

    if (!object || !stage) return;

    const width = stage.clientWidth;
    const height = stage.clientHeight;

    if (!width || !height) return;

    const point = getCreativePoint(stage, event.clientX, event.clientY);
    const startX = point.x * width;
    const startY = point.y * height;
    const centerX = item.x * width / 100;
    const centerY = item.y * height / 100;

    const startAngle = Math.atan2(
      startY - centerY,
      startX - centerX,
    );

    interactionRef.current = {
      mode,
      pointerId: event.pointerId,
      startX,
      startY,
      startAngle,
      item: { ...item },
      stage,
      width,
      height,
    };

    object.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (
    event: PointerEvent<HTMLDivElement>,
  ) => {
    const interaction = interactionRef.current;

    if (
      locked ||
      !interaction ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    const { stage, width, height, item: original, mode } = interaction;
    const point = getCreativePoint(stage, event.clientX, event.clientY);
    const currentX = point.x * width;
    const currentY = point.y * height;
    const deltaX = currentX - interaction.startX;
    const deltaY = currentY - interaction.startY;

    if (mode === 'move') {
      onChange({
        x: clamp(
          original.x + deltaX / width * 100,
          0,
          100,
        ),
        y: clamp(
          original.y + deltaY / height * 100,
          0,
          100,
        ),
      });
    }

    if (mode === 'resize') {
      const radians = original.rotation * Math.PI / 180;

      const localX =
        deltaX * Math.cos(radians) +
        deltaY * Math.sin(radians);

      const localY =
        -deltaX * Math.sin(radians) +
        deltaY * Math.cos(radians);

      onChange({
        width: clamp(
          original.width + localX * 2 / width * 100,
          3,
          100,
        ),
        height: clamp(
          original.height + localY * 2 / height * 100,
          3,
          100,
        ),
      });
    }

    if (mode === 'rotate') {
      const centerX = original.x * width / 100;
      const centerY = original.y * height / 100;

      const currentAngle = Math.atan2(
        currentY - centerY,
        currentX - centerX,
      );

      const rotation =
        original.rotation +
        (currentAngle - interaction.startAngle) * 180 / Math.PI;

      onChange({
        rotation: Math.round((rotation % 360 + 360) % 360),
      });
    }
  };

  const stopInteraction = (
    event: PointerEvent<HTMLDivElement>,
  ) => {
    if (
      interactionRef.current?.pointerId === event.pointerId
    ) {
      interactionRef.current = null;
    }
  };

  const controlStyle: CSSProperties = {
    position: 'absolute',
    background: '#ffffff',
    color: '#7850eb',
    border: '2px solid #7850eb',
    borderRadius: '50%',
    padding: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'none',
    boxSizing: 'border-box',
    zIndex: 10,
  };

  const preserveRatio =
    item.shape === 'circle' || item.shape === 'square';

  return (
    <div
      ref={objectRef}
      onPointerDown={(event) =>
        startInteraction(event, 'move')
      }
      onPointerMove={handlePointerMove}
      onPointerUp={stopInteraction}
      onPointerCancel={stopInteraction}
      onLostPointerCapture={stopInteraction}
      onClick={(event) => event.stopPropagation()}
      style={{
        position: 'absolute',
        left: `${item.x}%`,
        top: `${item.y}%`,
        width: `${item.width}%`,
        height: `${item.height}%`,
        transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
        outline: selected ? '2px solid #7850eb' : 'none',
        cursor: locked ? 'default' : 'move',
        touchAction: 'none',
        userSelect: 'none',
        boxSizing: 'border-box',
      }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio={
          preserveRatio ? 'xMidYMid meet' : 'none'
        }
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          overflow: 'visible',
          opacity: item.settings.opacity,
          pointerEvents: 'none',
        }}
      >
        <path
          d={shapePaths[item.shape]}
          fill={
            item.settings.transparent || item.shape === 'line'
              ? 'none'
              : item.settings.fill
          }
          stroke={item.settings.stroke}
          strokeWidth={item.settings.strokeWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {selected && !locked && (
        <>
          <button
            type="button"
            aria-label="Xoay hình khối"
            onPointerDown={(event) =>
              startInteraction(event, 'rotate')
            }
            style={{
              ...controlStyle,
              width: 26,
              height: 26,
              top: -36,
              left: '50%',
              transform: 'translateX(-50%)',
              cursor: 'grab',
            }}
          >
            <RotateCw size={14} />
          </button>

          <div
            style={{
              position: 'absolute',
              width: 2,
              height: 10,
              background: '#7850eb',
              top: -10,
              left: '50%',
              transform: 'translateX(-50%)',
              pointerEvents: 'none',
            }}
          />

          <button
            type="button"
            aria-label="Thay đổi kích thước hình khối"
            onPointerDown={(event) =>
              startInteraction(event, 'resize')
            }
            style={{
              ...controlStyle,
              width: 14,
              height: 14,
              bottom: -7,
              right: -7,
              cursor: 'nwse-resize',
            }}
          />
        </>
      )}
    </div>
  );
}
