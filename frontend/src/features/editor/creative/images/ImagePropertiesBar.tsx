import type { ImageObjectData } from './ImageObject';
import '../creative.css';

interface ImagePropertiesBarProps {
  item: ImageObjectData;
  onChange: (
    changes: Partial<Omit<ImageObjectData, 'id'>>
  ) => void;
  disabled?: boolean;
}

export default function ImagePropertiesBar({
  item,
  onChange,
  disabled = false,
}: ImagePropertiesBarProps) {
  return (
    <div className="creative-properties-bar">
      <label>
        Độ mờ
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round((1 - item.opacity) * 100)}
          disabled={disabled}
          onChange={(event) =>
            onChange({
              opacity: 1 - Number(event.target.value) / 100,
            })
          }
        />
        {Math.round((1 - item.opacity) * 100)}%
      </label>

      <span className="creative-toolbar-divider" />

      <label>
        Góc xoay
        <input
          type="range"
          min={-180}
          max={180}
          value={item.rotation}
          disabled={disabled}
          onChange={(event) =>
            onChange({
              rotation: Number(event.target.value),
            })
          }
        />
        {Math.round(item.rotation)}°
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange({ rotation: 0 })}
      >
        Đặt lại góc xoay
      </button>
    </div>
  );
}