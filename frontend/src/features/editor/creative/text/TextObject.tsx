import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, CSSProperties } from 'react';
import { RotateCw } from 'lucide-react';
import type { TextSettings } from './TextTool';
import { getCreativePoint } from '../creativeCoordinates';
import '../creative.css';

export interface TextObjectData {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  settings: TextSettings;
}

interface TextObjectProps {
  item: TextObjectData;
  selected: boolean;
  locked?: boolean;
  onSelect: () => void;
  onChange: (changes: Partial<Omit<TextObjectData, 'id'>>) => void;
}

type InteractionMode = 'move' | 'resize' | 'rotate';

interface Interaction {
  mode: InteractionMode;
  pointerId: number;
  startX: number;
  startY: number;
  startAngle: number;
  item: TextObjectData;
  stage: HTMLElement;
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function TextObject({
  item,
  selected,
  locked = false,
  onSelect,
  onChange,
}: TextObjectProps) {
  const objectRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const interactionRef = useRef<Interaction | null>(null);

  const [editing, setEditing] = useState(selected && !locked);

  const isEditing = selected && editing && !locked;

  useEffect(() => {
    if (isEditing) {
      const input = inputRef.current;

      input?.focus();

      if (input?.value === 'Nhập văn bản') {
        input.select();
      }
    }
  }, [isEditing]);

  const startInteraction = (
    event: PointerEvent<HTMLElement>,
    mode: InteractionMode,
  ) => {
    event.stopPropagation();

    if (event.button !== 0) return;

    onSelect();

    if (locked || isEditing) return;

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
          5,
          100,
        ),
        height: clamp(
          original.height + localY * 2 / height * 100,
          4,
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

  const startEditing = () => {
    if (locked) return;

    onSelect();
    setEditing(true);
  };

  const textStyle: CSSProperties = {
    fontFamily: item.settings.fontFamily,
    fontSize: item.settings.fontSize,
    color: item.settings.color,
    fontWeight: item.settings.bold ? 'bold' : 'normal',
    fontStyle: item.settings.italic ? 'italic' : 'normal',
    textDecoration: item.settings.underline
      ? 'underline'
      : 'none',
    textAlign: item.settings.textAlign,
    lineHeight: 1.3,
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
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => {
        event.stopPropagation();

        if (!isEditing) {
          startEditing();
        }
      }}
      onPointerDown={(event) =>
        startInteraction(event, 'move')
      }
      onPointerMove={handlePointerMove}
      onPointerUp={stopInteraction}
      onPointerCancel={stopInteraction}
      onLostPointerCapture={stopInteraction}
      style={{
        position: 'absolute',
        left: `${item.x}%`,
        top: `${item.y}%`,
        width: `${item.width}%`,
        height: `${item.height}%`,
        transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
        outline: selected ? '2px solid #7850eb' : 'none',
        cursor: locked ? 'default' : isEditing ? 'text' : 'move',
        touchAction: isEditing ? 'auto' : 'none',
        boxSizing: 'border-box',
        ...textStyle,
      }}
    >
      {isEditing ? (
        <textarea
          ref={inputRef}
          value={item.text}
          aria-label="Nội dung văn bản"
          placeholder="Nhập văn bản"
          spellCheck={false}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onChange={(event) =>
            onChange({ text: event.target.value })
          }
          onBlur={() => setEditing(false)}
          onKeyDown={(event) => {
            event.stopPropagation();

            if (event.key === 'Escape') {
              event.currentTarget.blur();
            }
          }}
          style={{
            width: '100%',
            height: '100%',
            padding: 0,
            margin: 0,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            resize: 'none',
            boxSizing: 'border-box',
            ...textStyle,
          }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            overflow: 'hidden',
            userSelect: 'none',
          }}
        >
          {item.text}
        </div>
      )}

      {selected && !locked && !isEditing && (
        <>
          <button
            type="button"
            aria-label="Xoay văn bản"
            onDoubleClick={(event) => event.stopPropagation()}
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
            aria-label="Thay đổi kích thước khung văn bản"
            onDoubleClick={(event) => event.stopPropagation()}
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
