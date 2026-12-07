import { useLayerStore } from '../store/layerStore';

import TextPropertiesBar from './text/TextPropertiesBar';
import ShapePropertiesBar from './shapes/ShapePropertiesBar';
import StickerPropertiesBar from './stickers/StickerPropertiesBar';
import ImagePropertiesBar from './images/ImagePropertiesBar';

import type { TextObjectData } from './text/TextObject';
import type { ShapeObjectData } from './shapes/ShapeObject';
import type { StickerObjectData } from './stickers/StickerObject';
import type { ImageObjectData } from './images/ImageObject';

interface CreativePropertiesBarProps {
  textItems: TextObjectData[];
  shapeItems: ShapeObjectData[];
  stickerItems: StickerObjectData[];
  imageItems?: ImageObjectData[];

  onTextChange: (item: TextObjectData) => void;
  onShapeChange: (item: ShapeObjectData) => void;
  onStickerChange: (item: StickerObjectData) => void;
  onImageChange?: (item: ImageObjectData) => void;
}

export default function CreativePropertiesBar({
  textItems,
  shapeItems,
  stickerItems,
  imageItems = [],
  onTextChange,
  onShapeChange,
  onStickerChange,
  onImageChange,
}: CreativePropertiesBarProps) {
  const selectedLayerId = useLayerStore(
    (state) => state.selectedLayerId
  );

  const layers = useLayerStore(
    (state) => state.layers
  );

  const selectedLayer = layers.find(
    (layer) => layer.id === selectedLayerId
  );

  if (!selectedLayer || !selectedLayer.visible) {
    return null;
  }

  if (selectedLayer.type === 'text') {
    const selectedText = textItems.find(
      (item) => item.id === selectedLayerId
    );

    if (!selectedText) {
      return null;
    }

    return (
      <TextPropertiesBar
        settings={selectedText.settings}
        disabled={selectedLayer.locked}
        onChange={(settings) =>
          onTextChange({
            ...selectedText,
            settings,
          })
        }
      />
    );
  }

  if (selectedLayer.type === 'shape') {
    const selectedShape = shapeItems.find(
      (item) => item.id === selectedLayerId
    );

    if (!selectedShape) {
      return null;
    }

    return (
      <ShapePropertiesBar
        settings={selectedShape.settings}
        disabled={selectedLayer.locked}
        onChange={(settings) =>
          onShapeChange({
            ...selectedShape,
            settings,
          })
        }
      />
    );
  }

  if (selectedLayer.type === 'sticker') {
    const selectedSticker = stickerItems.find(
      (item) => item.id === selectedLayerId
    );

    if (!selectedSticker) {
      return null;
    }

    return (
      <StickerPropertiesBar
        settings={selectedSticker.settings}
        disabled={selectedLayer.locked}
        onChange={(settings) => {
          const ratio =
            settings.size /
            Math.max(1, selectedSticker.settings.size);

          onStickerChange({
            ...selectedSticker,
            settings,
            width: selectedSticker.width * ratio,
            height: selectedSticker.height * ratio,
            rotation: settings.rotation,
          });
        }}
      />
    );
  }

  if (selectedLayer.type === 'image') {
    const selectedImage = imageItems.find(
      (item) => item.id === selectedLayerId
    );

    if (!selectedImage) {
      return null;
    }

    return (
      <ImagePropertiesBar
        item={selectedImage}
        disabled={selectedLayer.locked}
        onChange={(changes) =>
          onImageChange?.({
            ...selectedImage,
            ...changes,
          })
        }
      />
    );
  }

  return null;
}