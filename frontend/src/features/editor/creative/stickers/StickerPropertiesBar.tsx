import type { StickerSettings } from './StickerTool';
import '../creative.css';

interface StickerPropertiesBarProps {
  settings: StickerSettings;
  onChange: (settings: StickerSettings) => void;
  disabled?: boolean;
}

export default function StickerPropertiesBar({
  settings,
  onChange,
  disabled = false,
}: StickerPropertiesBarProps) {
  const updateSettings = (changes: Partial<StickerSettings>) => {
    onChange({
      ...settings,
      ...changes,
    });
  };

  return (
    <div className="creative-properties-bar">
      <label>
        Kích thước
        <input
          type="number"
          min={20}
          max={500}
          value={settings.size}
          disabled={disabled}
          onChange={(event) =>
            updateSettings({
              size: Math.max(
                20,
                Math.min(500, Number(event.target.value))
              ),
            })
          }
        />
        px
      </label>

      <span className="creative-toolbar-divider" />

      <label>
        Độ hiển thị
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(settings.opacity * 100)}
          disabled={disabled}
          onChange={(event) =>
            updateSettings({
              opacity: Number(event.target.value) / 100,
            })
          }
        />
        {Math.round(settings.opacity * 100)}%
      </label>

      <span className="creative-toolbar-divider" />

      <label>
        Góc xoay
        <input
          type="range"
          min={-180}
          max={180}
          value={settings.rotation}
          disabled={disabled}
          onChange={(event) =>
            updateSettings({
              rotation: Number(event.target.value),
            })
          }
        />
        {Math.round(settings.rotation)}°
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          updateSettings({
            rotation: 0,
          })
        }
      >
        Đặt lại góc xoay
      </button>
    </div>
  );
}