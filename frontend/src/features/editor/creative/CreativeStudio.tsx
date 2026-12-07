import { useEffect, useState } from 'react';
import { useCreativeLayers } from './useCreativeLayers';
import { useLayerStore } from '../store/layerStore';

import CreativeLayerCanvas from './CreativeLayerCanvas';
import CreativePropertiesBar from './CreativePropertiesBar';
import SelectionTool from './selection/SelectionTool';
import TextTool, {
  createDefaultTextSettings,
} from './text/TextTool';

import ShapeTool from './shapes/ShapeTool';
import StickerTool from './stickers/StickerTool';
import ImageTool from './images/ImageTool';
import DrawingTool from './drawing/DrawingTool';
import LayerPanel from './layers/LayerPanel';

import MaskTool from './mask/MaskTool';

import MaskCanvas, {
  defaultMaskSettings,
  exportMask,
} from './mask/MaskCanvas';

import type { MaskSettings } from './mask/MaskCanvas';
import type { DrawingStroke } from './drawing/DrawingCanvas';

interface StageSize {
  width: number;
  height: number;
}

export function useCreativeStudio() {
  const [stageElement, setStageElement] =
    useState<HTMLDivElement | null>(null);

  const [stageSize, setStageSize] =
    useState<StageSize>({
      width: 0,
      height: 0,
    });

  useEffect(() => {
    if (!stageElement) return;

    const updateSize = () => {
      const width = stageElement.clientWidth;
      const height = stageElement.clientHeight;

      setStageSize((previous) => {
        if (
          previous.width === width &&
          previous.height === height
        ) {
          return previous;
        }

        return { width, height };
      });
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);

    observer.observe(stageElement);

    return () => observer.disconnect();
  }, [stageElement]);

  const creative = useCreativeLayers(stageSize);
  const [maskSettings, setMaskSettings] =
  useState<MaskSettings>(defaultMaskSettings);

const [maskStrokes, setMaskStrokes] =
  useState<DrawingStroke[]>([]);
  const selectLayer = useLayerStore(
    (state) => state.selectLayer
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    const target = event.target;

    if (
      target instanceof HTMLElement &&
      (
        target.isContentEditable ||
        target.closest('input, textarea, select')
      )
    ) {
      return;
    }

    useLayerStore.getState().selectLayer(null);
    return;
  }

  if (event.key !== 'Delete') return;

      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (
          target.isContentEditable ||
          target.closest(
            'input, textarea, select, [contenteditable="true"]'
          )
        )
      ) {
        return;
      }

      const store = useLayerStore.getState();

      const selectedLayer = store.layers.find(
        (layer) => layer.id === store.selectedLayerId
      );

      if (!selectedLayer || selectedLayer.locked) {
        return;
      }

      event.preventDefault();

      store.removeLayer(selectedLayer.id);
    };

    window.addEventListener(
      'keydown',
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyDown
      );
    };
  }, []);

  const ready =
    stageElement !== null &&
    stageSize.width > 0 &&
    stageSize.height > 0;

  const openText = () => {
    if (!ready) return;

    creative.addText(
      'Nhập văn bản',
      createDefaultTextSettings()
    );
  };

  const clearSelection = () => {
    selectLayer(null);
  };

  const stopDrawing = () => {
  if (creative.drawingSettings.enabled) {
        creative.updateDrawingSettings({
        ...creative.drawingSettings,
        enabled: false,
        });
    }

    setMaskSettings((previous) =>
        previous.enabled
        ? { ...previous, enabled: false }
        : previous
    );
    };
  const updateMaskSettings = (settings: MaskSettings) => {
  if (settings.enabled) {
    if (creative.drawingSettings.enabled) {
      creative.updateDrawingSettings({
        ...creative.drawingSettings,
        enabled: false,
      });
    }

    selectLayer(null);
  }

  setMaskSettings(settings);
};

const clearMask = () => {
  setMaskStrokes([]);
};

const downloadMask = async () => {
  const image = stageElement?.querySelector<HTMLImageElement>(
    ':scope > img'
  );

  if (!image || !image.naturalWidth || !image.naturalHeight) {
    return;
  }

  try {
    const blob = await exportMask(
      image.naturalWidth,
      image.naturalHeight,
      maskStrokes
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = 'lumina-mask.png';
    anchor.click();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    window.alert('Không thể xuất Mask.');
  }
};  

  useEffect(() => {
  const handleEscape = (event: KeyboardEvent) => {
    if (
      event.key === 'Escape' &&
      (creative.drawingSettings.enabled || maskSettings.enabled)
    ) {
      stopDrawing();
    }
  };

  window.addEventListener('keydown', handleEscape);

  return () => {
    window.removeEventListener('keydown', handleEscape);
  };
}, [creative.drawingSettings, maskSettings.enabled]);
  const renderTool = (tool: string) => {
    if (!ready) return null;

    switch (tool) {
      case 'text':
        return (
          <TextTool
            onAddText={creative.addText}
          />
        );

      case 'shape':
        return (
          <ShapeTool
            onAddShape={creative.addShape}
          />
        );

      case 'sticker':
        return (
          <StickerTool
            onAddSticker={creative.addSticker}
          />
        );

      case 'add-image':
        return (
          <ImageTool
            onAddImage={creative.addImage}
          />
        );

      case 'drawing':
        return (
          <DrawingTool
            settings={creative.drawingSettings}
            onDrawingChange={(settings) => {
                if (settings.enabled) {
                    setMaskSettings((previous) => ({
                    ...previous,
                    enabled: false,
                    }));
                }

                creative.updateDrawingSettings(settings);
                }}
          />
        );
       case 'mask':
        return (
            <MaskTool
            settings={maskSettings}
            hasMask={maskStrokes.length > 0}
            onChange={updateMaskSettings}
            onClear={clearMask}
            onExport={downloadMask}
            />
        ); 
      default:
        return null;
    }
  };

  const propertiesBar = ready ? (
    <CreativePropertiesBar
      textItems={creative.textItems}
      shapeItems={creative.shapeItems}
      stickerItems={creative.stickerItems}
      imageItems={creative.imageItems}
      onTextChange={(item) =>
        creative.updateText(item.id, item)
      }
      onShapeChange={(item) =>
        creative.updateShape(item.id, item)
      }
      onStickerChange={(item) =>
        creative.updateSticker(item.id, item)
      }
      onImageChange={(item) =>
        creative.updateImage(item.id, item)
      }
    />
  ) : null;

  const canvas = ready ? (
    <CreativeLayerCanvas
      textItems={creative.textItems}
      shapeItems={creative.shapeItems}
      stickerItems={creative.stickerItems}
      imageItems={creative.imageItems}
      drawingLayerId={creative.drawingLayerId}
      drawingSettings={creative.drawingSettings}
      strokes={creative.strokes}
      onTextChange={creative.updateText}
      onShapeChange={creative.updateShape}
      onStickerChange={creative.updateSticker}
      onImageChange={creative.updateImage}
      onDrawingChange={creative.updateStrokes}
    />
  ) : null;

  const layerPanel = ready ? (
    <LayerPanel />
  ) : null;

  const maskCanvas = ready && maskSettings.enabled ? (
    <MaskCanvas
        settings={maskSettings}
        strokes={maskStrokes}
        onChange={setMaskStrokes}
    />
    ) : null;

  const selectionTool = ready ? (
  <SelectionTool
        active={
            !creative.drawingSettings.enabled &&
            !maskSettings.enabled
        }
        onActivate={stopDrawing}
    />
    ) : null;

  return {
  ...creative,
  stageRef: setStageElement,
  ready,
  openText,
  clearSelection,
  stopDrawing,
  renderTool,
  propertiesBar,
  canvas,
  layerPanel,
  selectionTool,
  maskCanvas,
  maskSettings,
  maskStrokes,
  clearMask,
};
}