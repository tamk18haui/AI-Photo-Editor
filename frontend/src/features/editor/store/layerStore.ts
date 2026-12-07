import { create } from 'zustand';

export type LayerType = 'image' | 'text' | 'shape' | 'sticker' | 'drawing';

export interface EditorLayer {
  id: string;
  type: LayerType;
  name: string;
  visible: boolean;
  locked: boolean;
  order: number;
}

interface LayerStore {
  layers: EditorLayer[];
  selectedLayerId: string | null;

  addLayer: (layer: EditorLayer) => void;
  removeLayer: (id: string) => void;
  selectLayer: (id: string | null) => void;
  toggleVisibility: (id: string) => void;
  toggleLock: (id: string) => void;
  renameLayer: (id: string, name: string) => void;
  reorderLayers: (layers: EditorLayer[]) => void;
  moveLayerUp: (id: string) => void;
  moveLayerDown: (id: string) => void;
  clearLayers: () => void;
}

export const useLayerStore = create<LayerStore>((set) => ({
  layers: [],
  selectedLayerId: null,

  addLayer: (layer) =>
  set((state) => {
    const exists = state.layers.some(
      (item) => item.id === layer.id
    );

    if (exists) {
      return state;
    }

    const layers = [...state.layers, layer];

    return {
      layers: layers.map((item, index) => ({
        ...item,
        order: index + 1,
      })),
    };
  }),

  removeLayer: (id) =>
    set((state) => ({
      layers: state.layers
        .filter((layer) => layer.id !== id)
        .sort((a, b) => a.order - b.order)
        .map((layer, index) => ({
          ...layer,
          order: index + 1,
        })),
      selectedLayerId:
        state.selectedLayerId === id ? null : state.selectedLayerId,
    })),

  selectLayer: (id) =>
    set((state) => {
      if (id === null) {
        return { selectedLayerId: null };
      }

      const exists = state.layers.some(
        (layer) => layer.id === id
      );

      if (!exists) {
        return state;
      }

      return { selectedLayerId: id };
    }),

  toggleVisibility: (id) =>
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === id
          ? { ...layer, visible: !layer.visible }
          : layer
      ),
    })),

  toggleLock: (id) =>
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === id
          ? { ...layer, locked: !layer.locked }
          : layer
      ),
    })),

  renameLayer: (id, name) =>
    set((state) => {
      const newName = name.trim();

      if (!newName) {
        return state;
      }

      return {
        layers: state.layers.map((layer) =>
          layer.id === id
            ? { ...layer, name: newName }
            : layer
        ),
      };
    }),

  reorderLayers: (layers) =>
    set((state) => {
      const ids = new Set(layers.map((layer) => layer.id));

      if (
        layers.length !== state.layers.length ||
        ids.size !== layers.length ||
        state.layers.some((layer) => !ids.has(layer.id))
      ) {
        return state;
      }

      return {
        layers: layers.map((layer, index) => ({
          ...state.layers.find((item) => item.id === layer.id)!,
          order: index + 1,
        })),
      };
    }),

  moveLayerUp: (id) =>
    set((state) => {
      const layers = [...state.layers].sort(
        (a, b) => a.order - b.order
      );

      const index = layers.findIndex(
        (layer) => layer.id === id
      );

      if (index === -1 || index === layers.length - 1) {
        return state;
      }

      [layers[index], layers[index + 1]] = [
        layers[index + 1],
        layers[index],
      ];

      return {
        layers: layers.map((layer, index) => ({
          ...layer,
          order: index + 1,
        })),
      };
    }),
  
  moveLayerDown: (id) =>
  set((state) => {
    const layers = [...state.layers].sort(
      (a, b) => a.order - b.order
    );

    const index = layers.findIndex(
      (layer) => layer.id === id
    );

    if (index <= 0) {
      return state;
    }

    [layers[index], layers[index - 1]] = [
      layers[index - 1],
      layers[index],
    ];

    return {
      layers: layers.map((layer, index) => ({
        ...layer,
        order: index + 1,
      })),
    };
  }),

  clearLayers: () =>
    set({
      layers: [],
      selectedLayerId: null,
    }),
}));