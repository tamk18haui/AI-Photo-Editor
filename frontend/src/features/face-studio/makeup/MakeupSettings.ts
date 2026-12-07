import { defaultLipstickSettings } from './Lipstick';
import { defaultBlushSettings } from './Blush';
import { defaultEyeshadowSettings } from './Eyeshadow';

import type { LipstickSettings } from './Lipstick';
import type { BlushSettings } from './Blush';
import type { EyeshadowSettings } from './Eyeshadow';

export interface MakeupSettings {
  lipstick: LipstickSettings;
  blush: BlushSettings;
  eyeshadow: EyeshadowSettings;
}

export const defaultMakeupSettings: MakeupSettings = {
  lipstick: { ...defaultLipstickSettings },
  blush: { ...defaultBlushSettings },
  eyeshadow: { ...defaultEyeshadowSettings },
};

export function createDefaultMakeupSettings(): MakeupSettings {
  return {
    lipstick: { ...defaultLipstickSettings },
    blush: { ...defaultBlushSettings },
    eyeshadow: { ...defaultEyeshadowSettings },
  };
}

function normalizeIntensity(value: number): number {
  if (!Number.isFinite(value)) return 0;

  return Math.min(100, Math.max(0, value));
}

export function normalizeMakeupSettings(
  settings: MakeupSettings,
): MakeupSettings {
  return {
    lipstick: {
      ...settings.lipstick,
      intensity: normalizeIntensity(
        settings.lipstick.intensity,
      ),
    },

    blush: {
      ...settings.blush,
      intensity: normalizeIntensity(
        settings.blush.intensity,
      ),
    },

    eyeshadow: {
      ...settings.eyeshadow,
      intensity: normalizeIntensity(
        settings.eyeshadow.intensity,
      ),
    },
  };
}

export function hasMakeupChanges(
  settings: MakeupSettings,
): boolean {
  return (
    settings.lipstick.intensity > 0 ||
    settings.blush.intensity > 0 ||
    settings.eyeshadow.intensity > 0
  );
}