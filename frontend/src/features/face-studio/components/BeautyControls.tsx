import {
  defaultBeautySettings,
  normalizeBeautySettings,
  hasBeautyChanges,
} from '../beauty/BeautySettings';

import type { BeautySettings } from '../beauty/BeautySettings';

interface BeautyControlsProps {
  settings: BeautySettings;
  onChange: (settings: BeautySettings) => void;
  disabled?: boolean;
}

export default function BeautyControls({
  settings,
  onChange,
  disabled = false,
}: BeautyControlsProps) {
  const updateSettings = (changes: Partial<BeautySettings>) => {
    const nextSettings = normalizeBeautySettings({
      ...settings,
      ...changes,
    });

    onChange(nextSettings);
  };

  const handleReset = () => {
    onChange({ ...defaultBeautySettings });
  };

  return (
    <section className="beauty-controls">
      <h3>Làm đẹp khuôn mặt</h3>

      <label htmlFor="beauty-smoothing">
        Làm mịn da: {settings.smoothing}%
      </label>

      <input
        id="beauty-smoothing"
        type="range"
        min={0}
        max={100}
        step={1}
        value={settings.smoothing}
        disabled={disabled}
        onChange={(event) =>
          updateSettings({
            smoothing: Number(event.target.value),
          })
        }
      />

      <label htmlFor="beauty-brightness">
        Làm sáng da: {settings.brightness}%
      </label>

      <input
        id="beauty-brightness"
        type="range"
        min={0}
        max={100}
        step={1}
        value={settings.brightness}
        disabled={disabled}
        onChange={(event) =>
          updateSettings({
            brightness: Number(event.target.value),
          })
        }
      />

      <button
        type="button"
        onClick={handleReset}
        disabled={disabled || !hasBeautyChanges(settings)}
      >
        Đặt lại
      </button>
    </section>
  );
}