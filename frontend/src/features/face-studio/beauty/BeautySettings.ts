export interface BeautySettings {
  smoothing: number;
  brightness: number;
}

export const defaultBeautySettings: BeautySettings = {
  smoothing: 0,
  brightness: 0,
};

export function normalizeBeautySettings(
  settings: BeautySettings,
): BeautySettings {
  return {
    smoothing: Math.min(100, Math.max(0, settings.smoothing)),
    brightness: Math.min(100, Math.max(0, settings.brightness)),
  };
}

export function hasBeautyChanges(
  settings: BeautySettings,
): boolean {
  return settings.smoothing !== 0 || settings.brightness !== 0;
}