import TextObject from './text/TextObject';
import ShapeObject from './shapes/ShapeObject';
import StickerObject from './stickers/StickerObject';
import ImageObject from './images/ImageObject';
import DrawingCanvas from './drawing/DrawingCanvas';

import type { TextObjectData } from './text/TextObject';
import type { ShapeObjectData } from './shapes/ShapeObject';
import type { StickerObjectData } from './stickers/StickerObject';
import type { ImageObjectData } from './images/ImageObject';
import type { DrawingStroke } from './drawing/DrawingCanvas';
import type { DrawingSettings } from './drawing/DrawingTool';

import { useLayerStore } from '../store/layerStore';

interface CreativeLayerCanvasProps {
  textItems: TextObjectData[];
  shapeItems: ShapeObjectData[];
  stickerItems: StickerObjectData[];
  imageItems?: ImageObjectData[];

  drawingLayerId: string | null;
  drawingSettings: DrawingSettings;
  strokes: DrawingStroke[];

  onTextChange: (
    id: string,
    changes: Partial<Omit<TextObjectData, 'id'>>
  ) => void;

  onShapeChange: (
    id: string,
    changes: Partial<Omit<ShapeObjectData, 'id'>>
  ) => void;

  onStickerChange: (
    id: string,
    changes: Partial<Omit<StickerObjectData, 'id'>>
  ) => void;

  onImageChange?: (
    id: string,
    changes: Partial<Omit<ImageObjectData, 'id'>>
  ) => void;

  onDrawingChange: (strokes: DrawingStroke[]) => void;
}

export default function CreativeLayerCanvas({
  textItems,
  shapeItems,
  stickerItems,
  imageItems = [],
  drawingLayerId,
  drawingSettings,
  strokes,
  onTextChange,
  onShapeChange,
  onStickerChange,
  onImageChange,
  onDrawingChange,
}: CreativeLayerCanvasProps) {
  const layers = useLayerStore((state) => state.layers);
  const selectedLayerId = useLayerStore((state) => state.selectedLayerId);
  const selectLayer = useLayerStore((state) => state.selectLayer);

  const sortedLayers = [...layers].sort((a, b) => a.order - b.order);

  const drawingLayer = layers.find((layer) => layer.id === drawingLayerId);

  const drawingEnabled =
    drawingSettings.enabled &&
    Boolean(drawingLayer?.visible) &&
    !drawingLayer?.locked;

  return (
    <div
      className="creative-layer-canvas"
      data-drawing={drawingEnabled}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        pointerEvents: 'none',
      }}
    >
      <style>{`
        .creative-layer-canvas[data-drawing="false"]
        .creative-layer-item > div {
          pointer-events: auto;
        }

        .creative-layer-canvas[data-drawing="true"]
        .creative-layer-item:not([data-drawing-layer="true"]),
        .creative-layer-canvas[data-drawing="true"]
        .creative-layer-item:not([data-drawing-layer="true"]) * {
          pointer-events: none !important;
        }

        .creative-layer-canvas[data-drawing="true"]
        .creative-layer-item[data-drawing-layer="true"] > canvas {
          pointer-events: auto !important;
        }
      `}</style>

      {sortedLayers.map((layer) => {
        if (!layer.visible) return null;

        const selected = selectedLayerId === layer.id;
        const isDrawingLayer = layer.type === 'drawing' && layer.id === drawingLayerId;
        let content = null;

        if (layer.type === 'text') {
          const item = textItems.find((text) => text.id === layer.id);
          if (!item) return null;

          content = (
            <TextObject
              item={item}
              selected={selected}
              locked={layer.locked}
              onSelect={() => selectLayer(layer.id)}
              onChange={(changes) => {
                if (!layer.locked) onTextChange(layer.id, changes);
              }}
            />
          );
        }

        if (layer.type === 'shape') {
          const item = shapeItems.find((shape) => shape.id === layer.id);
          if (!item) return null;

          content = (
            <ShapeObject
              item={item}
              selected={selected}
              locked={layer.locked}
              onSelect={() => selectLayer(layer.id)}
              onChange={(changes) => {
                if (!layer.locked) onShapeChange(layer.id, changes);
              }}
            />
          );
        }

        if (layer.type === 'sticker') {
          const item = stickerItems.find((sticker) => sticker.id === layer.id);
          if (!item) return null;

          content = (
            <StickerObject
              item={item}
              selected={selected}
              locked={layer.locked}
              onSelect={() => selectLayer(layer.id)}
              onChange={(changes) => {
                if (!layer.locked) onStickerChange(layer.id, changes);
              }}
            />
          );
        }

        if (layer.type === 'image') {
          const item = imageItems.find((image) => image.id === layer.id);
          if (!item) return null;

          content = (
            <ImageObject
              item={item}
              selected={selected}
              locked={layer.locked}
              onSelect={() => selectLayer(layer.id)}
              onChange={(changes) => {
                if (!layer.locked) onImageChange?.(layer.id, changes);
              }}
            />
          );
        }

        if (isDrawingLayer) {
          content = (
            <DrawingCanvas
              settings={{ ...drawingSettings, enabled: drawingEnabled }}
              strokes={strokes}
              locked={layer.locked}
              onChange={(nextStrokes) => {
                if (!layer.locked) onDrawingChange(nextStrokes);
              }}
            />
          );
        }

        if (!content) return null;

        return (
          <div
            key={layer.id}
            className="creative-layer-item"
            data-drawing-layer={isDrawingLayer}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: layer.order,
              pointerEvents: drawingEnabled && isDrawingLayer ? 'auto' : 'none',
            }}
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}
