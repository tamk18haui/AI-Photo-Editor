import { useRef } from 'react';
import type { PointerEvent, CSSProperties } from 'react';
import { RotateCw } from 'lucide-react';
import type { StickerItem, StickerSettings } from './StickerTool';
import { getCreativePoint } from '../creativeCoordinates';

export interface StickerObjectData {
  id: string;
  sticker: StickerItem;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  settings: StickerSettings;
}

interface StickerObjectProps {
  item: StickerObjectData;
  selected: boolean;
  locked?: boolean;
  onSelect: () => void;
  onChange: (
    changes: Partial<Omit<StickerObjectData, 'id'>>
  ) => void;
}

type InteractionMode = 'move' | 'resize' | 'rotate';

interface Interaction {
  mode: InteractionMode;
  pointerId: number;
  startX: number;
  startY: number;
  startAngle: number;
  startDistance: number;
  item: StickerObjectData;
  stage: HTMLElement;
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function StickerObject({
  item,
  selected,
  locked = false,
  onSelect,
  onChange,
}: StickerObjectProps) {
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

    interactionRef.current = {
      mode,
      pointerId: event.pointerId,
      startX,
      startY,
      startAngle: Math.atan2(startY - centerY, startX - centerX),
      startDistance: Math.hypot(startX - centerX, startY - centerY),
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

    const { mode, stage, width, height, item: original } = interaction;
    const point = getCreativePoint(stage, event.clientX, event.clientY);
    const currentX = point.x * width;
    const currentY = point.y * height;
    const deltaX = currentX - interaction.startX;
    const deltaY = currentY - interaction.startY;
    const centerX = original.x * width / 100;
    const centerY = original.y * height / 100;

    if (mode === 'move') {
      onChange({
        x: clamp(original.x + deltaX / width * 100, 0, 100),
        y: clamp(original.y + deltaY / height * 100, 0, 100),
      });
    }

    if (mode === 'resize') {
      const currentDistance = Math.hypot(
        currentX - centerX,
        currentY - centerY,
      );

      if (interaction.startDistance === 0) return;

      const scale = currentDistance / interaction.startDistance;

      const minScale = Math.max(
        20 / original.settings.size,
        2 / original.width,
        2 / original.height,
      );

      const maxScale = Math.min(
        500 / original.settings.size,
        100 / original.width,
        100 / original.height,
      );

      const nextScale = clamp(scale, Math.min(minScale, maxScale), maxScale);

      onChange({
        width: original.width * nextScale,
        height: original.height * nextScale,
        settings: {
          ...original.settings,
          size: Math.round(original.settings.size * nextScale),
        },
      });
    }

    if (mode === 'rotate') {
      const currentAngle = Math.atan2(currentY - centerY, currentX - centerX);
      const rotation = original.rotation +
        (currentAngle - interaction.startAngle) * 180 / Math.PI;
      const nextRotation = Math.round(
        ((rotation + 180) % 360 + 360) % 360 - 180,
      );

      onChange({
        rotation: nextRotation,
        settings: {
          ...original.settings,
          rotation: nextRotation,
        },
      });
    }
  };

  const stopInteraction = (
    event: PointerEvent<HTMLDivElement>,
  ) => {
    if (interactionRef.current?.pointerId === event.pointerId) {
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
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        containerType: 'size',
      }}
    >
      <span
        role="img"
        aria-label={item.sticker.name}
        style={{
          fontSize: 'min(90cqw, 90cqh)',
          fontFamily:
            '"Segoe UI Emoji", "Apple Color Emoji", sans-serif',
          opacity: item.settings.opacity,
          lineHeight: 1,
          pointerEvents: 'none',
        }}
      >
        {item.sticker.emoji}
      </span>

      {selected && !locked && (
        <>
          <button
            type="button"
            aria-label="Xoay sticker"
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
            aria-label="Thay đổi kích thước sticker"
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
