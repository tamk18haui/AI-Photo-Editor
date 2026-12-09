import {
  useEffect,
  useState,
  type PointerEvent,
  type RefObject
} from 'react';
import { RotateCw } from 'lucide-react';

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

const cornerLabels: Record<ResizeCorner, string> = { nw: 'trên trái', ne: 'trên phải', sw: 'dưới trái', se: 'dưới phải' };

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
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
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
        pointerEvents: 'none',
        zIndex: 100001
      }}
    >
      {corners.map(corner => (
        <button
          key={corner}
          type="button"
          className="v9-transform-point"
          title="Kéo để thay đổi kích thước"
          aria-label={`Thay đổi kích thước từ góc ${cornerLabels[corner]}`}
          style={{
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

      <div className="v9-rotation-stem" aria-hidden="true" />

      <button
        type="button"
        className="v9-transform-point v9-transform-rotate"
        title="Kéo để xoay đối tượng"
        aria-label="Xoay đối tượng"
        onPointerDown={onRotateStart}
        onPointerMove={onRotateMove}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
        onLostPointerCapture={onEnd}
        onClick={e => e.stopPropagation()}
      >
        <RotateCw size={13} aria-hidden="true" />
      </button>
    </div>
  );
}
