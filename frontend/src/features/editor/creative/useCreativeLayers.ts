import { useEffect, useState } from 'react';
import { useLayerStore } from '../store/layerStore';

import type { TextSettings } from './text/TextTool';
import type { TextObjectData } from './text/TextObject';

import type { ShapeType, ShapeSettings } from './shapes/ShapeTool';
import type { ShapeObjectData } from './shapes/ShapeObject';

import type { StickerItem, StickerSettings } from './stickers/StickerTool';
import type { StickerObjectData } from './stickers/StickerObject';

import type { UploadedImage } from './images/ImageTool';
import type { ImageObjectData } from './images/ImageObject';

import type { DrawingSettings } from './drawing/DrawingTool';
import type { DrawingStroke } from './drawing/DrawingCanvas';

interface StageSize {
  width: number;
  height: number;
}

interface CreativeData {
  textItems: TextObjectData[];
  shapeItems: ShapeObjectData[];
  stickerItems: StickerObjectData[];
  imageItems: ImageObjectData[];
  drawingLayerId: string | null;
  strokes: DrawingStroke[];
  drawingSettings: DrawingSettings;
}

const initialDrawingSettings: DrawingSettings = {
  tool: 'pen',
  color: '#000000',
  width: 4,
  opacity: 100,
  enabled: false,
};

const initialData: CreativeData = {
  textItems: [],
  shapeItems: [],
  stickerItems: [],
  imageItems: [],
  drawingLayerId: null,
  strokes: [],
  drawingSettings: initialDrawingSettings,
};

type CreativeLayerType =
  | 'text'
  | 'shape'
  | 'sticker'
  | 'image'
  | 'drawing';

export function useCreativeLayers(stageSize: StageSize) {
  const [data, setData] = useState<CreativeData>(initialData);

  useEffect(() => {
    const unsubscribe = useLayerStore.subscribe((state, previous) => {
      const currentIds = new Set(
        state.layers.map((layer) => layer.id)
      );

      const removedIds = new Set(
        previous.layers
          .filter((layer) => !currentIds.has(layer.id))
          .map((layer) => layer.id)
      );

      if (removedIds.size === 0) return;

      setData((current) => {
        const drawingRemoved =
          current.drawingLayerId !== null &&
          removedIds.has(current.drawingLayerId);

        return {
          ...current,

          textItems: current.textItems.filter(
            (item) => !removedIds.has(item.id)
          ),

          shapeItems: current.shapeItems.filter(
            (item) => !removedIds.has(item.id)
          ),

          stickerItems: current.stickerItems.filter(
            (item) => !removedIds.has(item.id)
          ),

          imageItems: current.imageItems.filter(
            (item) => !removedIds.has(item.id)
          ),

          drawingLayerId: drawingRemoved
            ? null
            : current.drawingLayerId,

          strokes: drawingRemoved
            ? []
            : current.strokes,

          drawingSettings: drawingRemoved
            ? {
                ...current.drawingSettings,
                enabled: false,
              }
            : current.drawingSettings,
        };
      });
    });

    return unsubscribe;
  }, []);

  const createLayer = (
    id: string,
    type: CreativeLayerType,
    name: string,
  ) => {
    const store = useLayerStore.getState();

    const order =
      Math.max(0, ...store.layers.map((layer) => layer.order)) + 1;

    store.addLayer({
      id,
      type,
      name,
      visible: true,
      locked: false,
      order,
    });

    store.selectLayer(id);
  };

  const canEditLayer = (id: string) => {
    const layer = useLayerStore
      .getState()
      .layers.find((item) => item.id === id);

    return Boolean(layer && !layer.locked);
  };

  const hasValidStage =
    stageSize.width > 0 && stageSize.height > 0;

  const toPercentSize = (
    width: number,
    height: number,
  ) => {
    const scale = Math.min(
      1,
      stageSize.width / width,
      stageSize.height / height,
    );

    return {
      width: width * scale / stageSize.width * 100,
      height: height * scale / stageSize.height * 100,
    };
  };

  const addText = (
    text: string,
    settings: TextSettings,
  ) => {
    if (!hasValidStage) return;

    const id = crypto.randomUUID();

    const item: TextObjectData = {
      id,
      text,
      x: 50,
      y: 50,
      width: 40,
      height: Math.min(
        100,
        Math.max(
          15,
          settings.fontSize * 2 / stageSize.height * 100,
        ),
      ),
      rotation: 0,
      settings: { ...settings },
    };

    setData((current) => ({
      ...current,
      textItems: [...current.textItems, item],
    }));

    createLayer(id, 'text', 'Văn bản');
  };

  const addShape = (
    shape: ShapeType,
    settings: ShapeSettings,
  ) => {
    if (!hasValidStage) return;

    const id = crypto.randomUUID();

    const size = toPercentSize(
      settings.width,
      settings.height,
    );

    const item: ShapeObjectData = {
      id,
      shape,
      x: 50,
      y: 50,
      ...size,
      rotation: 0,
      settings: { ...settings },
    };

    setData((current) => ({
      ...current,
      shapeItems: [...current.shapeItems, item],
    }));

    createLayer(id, 'shape', `Hình khối - ${shape}`);
  };

  const addSticker = (
    sticker: StickerItem,
    settings: StickerSettings,
  ) => {
    if (!hasValidStage) return;

    const id = crypto.randomUUID();

    const size = toPercentSize(
      settings.size,
      settings.size,
    );

    const item: StickerObjectData = {
      id,
      sticker,
      x: 50,
      y: 50,
      ...size,
      rotation: settings.rotation,
      settings: { ...settings },
    };

    setData((current) => ({
      ...current,
      stickerItems: [...current.stickerItems, item],
    }));

    createLayer(id, 'sticker', sticker.name);
  };

  const addImage = (image: UploadedImage) => {
    if (
      !hasValidStage ||
      image.width <= 0 ||
      image.height <= 0
    ) {
      return;
    }

    const id = crypto.randomUUID();

    const scale = Math.min(
      1,
      stageSize.width * 0.5 / image.width,
      stageSize.height * 0.5 / image.height,
    );

    const item: ImageObjectData = {
      id,
      name: image.name,
      src: image.src,
      x: 50,
      y: 50,
      width: image.width * scale / stageSize.width * 100,
      height: image.height * scale / stageSize.height * 100,
      rotation: 0,
      opacity: 1,
    };

    setData((current) => ({
      ...current,
      imageItems: [...current.imageItems, item],
    }));

    createLayer(id, 'image', image.name);
  };

  const updateText = (
    id: string,
    changes: Partial<Omit<TextObjectData, 'id'>>,
  ) => {
    if (!canEditLayer(id)) return;

    setData((current) => ({
      ...current,
      textItems: current.textItems.map((item) =>
        item.id === id
          ? { ...item, ...changes }
          : item
      ),
    }));
  };

  const updateShape = (
    id: string,
    changes: Partial<Omit<ShapeObjectData, 'id'>>,
  ) => {
    if (!canEditLayer(id)) return;

    setData((current) => ({
      ...current,
      shapeItems: current.shapeItems.map((item) =>
        item.id === id
          ? { ...item, ...changes }
          : item
      ),
    }));
  };

  const updateSticker = (
    id: string,
    changes: Partial<Omit<StickerObjectData, 'id'>>,
  ) => {
    if (!canEditLayer(id)) return;

    setData((current) => ({
      ...current,
      stickerItems: current.stickerItems.map((item) =>
        item.id === id
          ? { ...item, ...changes }
          : item
      ),
    }));
  };

  const updateImage = (
    id: string,
    changes: Partial<Omit<ImageObjectData, 'id'>>,
  ) => {
    if (!canEditLayer(id)) return;

    setData((current) => ({
      ...current,
      imageItems: current.imageItems.map((item) =>
        item.id === id
          ? { ...item, ...changes }
          : item
      ),
    }));
  };

  const updateDrawingSettings = (
    settings: DrawingSettings,
  ) => {
    if (settings.enabled && !hasValidStage) return;

    let drawingLayerId = data.drawingLayerId;

    if (settings.enabled && !drawingLayerId) {
      drawingLayerId = crypto.randomUUID();

      createLayer(
        drawingLayerId,
        'drawing',
        'Lớp vẽ tự do',
      );
    }

    setData((current) => ({
      ...current,
      drawingLayerId,
      drawingSettings: { ...settings },
    }));
  };

  const updateStrokes = (
    strokes: DrawingStroke[],
  ) => {
    if (
      !data.drawingLayerId ||
      !canEditLayer(data.drawingLayerId)
    ) {
      return;
    }

    setData((current) => ({
      ...current,
      strokes,
    }));
  };

  const removeObject = (id: string) => {
    if (!canEditLayer(id)) return;

    useLayerStore.getState().removeLayer(id);
  };

  const clearCreative = () => {
    const ids = [
      ...data.textItems.map((item) => item.id),
      ...data.shapeItems.map((item) => item.id),
      ...data.stickerItems.map((item) => item.id),
      ...data.imageItems.map((item) => item.id),
    ];

    if (data.drawingLayerId) {
      ids.push(data.drawingLayerId);
    }

    const store = useLayerStore.getState();

    for (const id of ids) {
      store.removeLayer(id);
    }

    setData(initialData);
  };

  return {
    ...data,
    addText,
    addShape,
    addSticker,
    addImage,
    updateText,
    updateShape,
    updateSticker,
    updateImage,
    updateDrawingSettings,
    updateStrokes,
    removeObject,
    clearCreative,
  };
}