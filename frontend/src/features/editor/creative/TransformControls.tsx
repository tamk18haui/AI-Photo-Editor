import {
  useEffect,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject
} from 'react';

import type { ResizeCorner } from './transform-geometry';

type Props = {
  stageRef: RefObject<HTMLElement | null>;
  layerId: string;
  kind: 'image' | 'creative';
  x: number;
  y: number;
  rotation: number;
  onResizeStart: (
    e: PointerEvent<HTMLButtonElement>,
    corner: ResizeCorner
  ) => void;
  onResizeMove: (e: PointerEvent<HTMLButtonElement>) => void;
  onRotateStart: (e: PointerEvent<HTMLButtonElement>) => void;
  onRotateMove: (e: PointerEvent<HTMLButtonElement>) => void;
  onEnd: () => void;
};

const corners: ResizeCorner[] = ['nw', 'ne', 'sw', 'se'];

const handleStyle: CSSProperties = {
  position: 'absolute',
  width: 12,
  height: 12,
  padding: 0,
  minWidth: 0,
  minHeight: 0,
  border: '2px solid #7654d5',
  borderRadius: 2,
  background: '#ffffff',
  transform: 'translate(-50%, -50%)',
  pointerEvents: 'auto',
  touchAction: 'none',
  boxSizing: 'border-box'
};

export default function TransformControls({
  stageRef,
  layerId,
  kind,
  x,
  y,
  rotation,
  onResizeStart,
  onResizeMove,
  onRotateStart,
  onRotateMove,
  onEnd
}: Props) {
  const [size, setSize] = useState({
    width: 0,
    height: 0
  });

  useEffect(() => {
    const stage = stageRef.current;

    if (!stage) return;

    const element = Array.from(
      stage.querySelectorAll<HTMLElement>('[data-n2-layer-id]')
    ).find(el => el.dataset.n2LayerId === layerId);

    if (!element) return;

    const measure = () => {
      setSize({
        width: element.offsetWidth,
        height: element.offsetHeight
      });
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(element);
    observer.observe(stage);

    return () => observer.disconnect();
  }, [stageRef, layerId]);

  if (!size.width || !size.height) return null;

  return (
    <div
      className="n2-transform-controls"
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: size.width,
        height: size.height,
        transform: `rotate(${rotation}deg)`,
        transformOrigin: kind === 'image' ? 'center' : '0 0',
        outline: '1.5px solid #7654d5',
        pointerEvents: 'none',
        zIndex: 100001
      }}
    >
      {corners.map(corner => (
        <button
          key={corner}
          type="button"
          title="Kéo để thay đổi kích thước"
          aria-label={`Thay đổi kích thước ${corner}`}
          style={{
            ...handleStyle,
            left: corner.endsWith('e') ? '100%' : '0%',
            top: corner.startsWith('s') ? '100%' : '0%',
            cursor: `${corner}-resize`
          }}
          onPointerDown={e => onResizeStart(e, corner)}
          onPointerMove={onResizeMove}
          onPointerUp={onEnd}
          onPointerCancel={onEnd}
          onLostPointerCapture={onEnd}
          onClick={e => e.stopPropagation()}
        />
      ))}

      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: -28,
          width: 1.5,
          height: 28,
          background: '#7654d5'
        }}
      />

      <button
        type="button"
        title="Kéo để xoay đối tượng"
        aria-label="Xoay đối tượng"
        style={{
          ...handleStyle,
          left: '50%',
          top: -28,
          width: 24,
          height: 24,
          borderRadius: '50%',
          background: '#7654d5',
          color: '#ffffff',
          fontSize: 18,
          lineHeight: '20px',
          cursor: 'grab'
        }}
        onPointerDown={onRotateStart}
        onPointerMove={onRotateMove}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
        onLostPointerCapture={onEnd}
        onClick={e => e.stopPropagation()}
      >
        ↻
      </button>
    </div>
  );
}