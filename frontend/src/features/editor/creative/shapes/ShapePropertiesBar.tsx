import type { ShapeSettings } from './ShapeTool';
import '../creative.css';

interface ShapePropertiesBarProps {
  settings: ShapeSettings;
  onChange: (settings: ShapeSettings) => void;
  disabled?: boolean;
}

export default function ShapePropertiesBar({
  settings,
  onChange,
  disabled = false,
}: ShapePropertiesBarProps) {
  const updateSettings = (changes: Partial<ShapeSettings>) => {
    onChange({
      ...settings,
      ...changes,
    });
  };

  return (
    <div className="creative-properties-bar">
      <label>
        Màu nền
        <input
          type="color"
          value={settings.fill}
          disabled={disabled || settings.transparent}
          onChange={(event) =>
            updateSettings({
              fill: event.target.value,
            })
          }
        />
      </label>

      <button
        type="button"
        aria-pressed={settings.transparent}
        disabled={disabled}
        onClick={() =>
          updateSettings({
            transparent: !settings.transparent,
          })
        }
      >
        Không tô màu
      </button>

      <span className="creative-toolbar-divider" />

      <label>
        Màu viền
        <input
          type="color"
          value={settings.stroke}
          disabled={disabled}
          onChange={(event) =>
            updateSettings({
              stroke: event.target.value,
            })
          }
        />
      </label>

      <label>
        Độ dày viền
        <input
          type="number"
          min={0}
          max={30}
          value={settings.strokeWidth}
          disabled={disabled}
          onChange={(event) =>
            updateSettings({
              strokeWidth: Math.max(
                0,
                Math.min(30, Number(event.target.value))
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
    </div>
  );
}