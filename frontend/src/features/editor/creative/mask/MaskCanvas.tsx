import DrawingCanvas, {
  renderDrawingStrokes,
} from '../drawing/DrawingCanvas';

import type { DrawingStroke } from '../drawing/DrawingCanvas';
import type { DrawingSettings } from '../drawing/DrawingTool';

export type MaskMode = 'brush' | 'eraser';

export interface MaskSettings {
  mode: MaskMode;
  size: number;
  enabled: boolean;
}

export const defaultMaskSettings: MaskSettings = {
  mode: 'brush',
  size: 30,
  enabled: false,
};

interface MaskCanvasProps {
  settings: MaskSettings;
  strokes: DrawingStroke[];
  onChange: (strokes: DrawingStroke[]) => void;
}

export function createMaskCanvas(
  width: number,
  height: number,
  strokes: readonly DrawingStroke[],
): HTMLCanvasElement {
  const drawingCanvas = document.createElement('canvas');

  drawingCanvas.width = width;
  drawingCanvas.height = height;

  const maskStrokes = strokes.map((stroke) => ({
    ...stroke,
    color: '#ffffff',
    opacity: 1,
  }));

  renderDrawingStrokes(drawingCanvas, maskStrokes);

  const maskCanvas = document.createElement('canvas');

  maskCanvas.width = width;
  maskCanvas.height = height;

  const context = maskCanvas.getContext('2d');

  if (!context) {
    throw new Error('Không thể tạo mặt nạ.');
  }

  context.fillStyle = '#000000';
  context.fillRect(0, 0, width, height);

  context.drawImage(drawingCanvas, 0, 0);

  return maskCanvas;
}

export async function exportMask(
  width: number,
  height: number,
  strokes: readonly DrawingStroke[],
): Promise<Blob> {
  const canvas = createMaskCanvas(
    width,
    height,
    strokes,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Không thể xuất mặt nạ.'));
      }
    }, 'image/png');
  });
}

export default function MaskCanvas({
  settings,
  strokes,
  onChange,
}: MaskCanvasProps) {
  const drawingSettings: DrawingSettings = {
    tool: settings.mode === 'eraser'
      ? 'eraser'
      : 'pen',
    color: '#ff0000',
    width: settings.size,
    opacity: 100,
    enabled: settings.enabled,
  };

  return (
    <div
  className="mask-canvas"
  style={{
    position: 'absolute',
    inset: 0,
    zIndex: 20,
    opacity: 0.45,
    pointerEvents: 'none',
  }}
>
      <DrawingCanvas
        settings={drawingSettings}
        strokes={strokes}
        onChange={onChange}
      />
    </div>
  );
}