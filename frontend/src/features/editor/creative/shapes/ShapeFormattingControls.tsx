import './shape-formatting.css';
export type ShapeFormatting = {
  fillColor: string;
  fillEnabled: boolean;
  strokeWidth: number;
};

type Props = {
  value: Partial<ShapeFormatting> & {
    color: string;
  };
  disabled?: boolean;
  onChange: (
    patch: Partial<ShapeFormatting & { color: string }>
  ) => void;
};

export default function ShapeFormattingControls({
  value,
  disabled = false,
  onChange,
}: Props) {
  const fillColor = value.fillColor ?? '#7850eb';
  const fillEnabled = value.fillEnabled ?? false;
  const strokeWidth = value.strokeWidth ?? 3;

  return (
    <div className="n2-shape-formatting">
      <label>
        Màu nền
        <input
          type="color"
          value={fillColor}
          disabled={disabled || !fillEnabled}
          onChange={e =>
            onChange({ fillColor: e.target.value })
          }
        />
      </label>

      <label>
        <input
          type="checkbox"
          checked={!fillEnabled}
          disabled={disabled}
          onChange={e =>
            onChange({ fillEnabled: !e.target.checked })
          }
        />
        Nền trong suốt
      </label>

      <label>
        Màu viền
        <input
          type="color"
          value={value.color}
          disabled={disabled}
          onChange={e =>
            onChange({ color: e.target.value })
          }
        />
      </label>

      <label>
        Độ dày viền <b>{strokeWidth}px</b>
        <input
          type="range"
          min={0}
          max={20}
          step={1}
          value={strokeWidth}
          disabled={disabled}
          onChange={e =>
            onChange({
              strokeWidth: Number(e.target.value)
            })
          }
        />
      </label>
    </div>
  );
}