
import { Pen, Paintbrush, Highlighter, Eraser } from 'lucide-react';
import './drawing-tool.css';

export type DrawingToolType = 'pen' | 'marker' | 'highlighter' | 'eraser';

export interface DrawingSettings {
  tool: DrawingToolType;
  color: string;
  width: number;
  opacity: number;
  enabled: boolean;
}

interface DrawingToolProps {
  settings: DrawingSettings;
  disabled?: boolean;
  onDrawingChange?: (settings: DrawingSettings) => void;
}

const tools = [
  { id: 'pen', name: 'Bút thường', icon: Pen },
  { id: 'marker', name: 'Bút dạ', icon: Paintbrush },
  { id: 'highlighter', name: 'Đánh dấu', icon: Highlighter },
  { id: 'eraser', name: 'Tẩy', icon: Eraser }
] as const;

const colors = [
  '#000000',
  '#ffffff',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#7654d5',
  '#ec4899'
];

export default function DrawingTool({
  settings,
  disabled = false,
  onDrawingChange
}: DrawingToolProps) {
  const updateSettings = (changes: Partial<DrawingSettings>) => {
    onDrawingChange?.({
      ...settings,
      ...changes
    });
  };

  return (
    <fieldset
  className="drawing-tool n2-drawing-tool"
  disabled={disabled}
  style={{
    border: 0,
    padding: 0,
    margin: 0,
    minWidth: 0
  }}
>
      <h3>Công cụ vẽ</h3>

      <label>Loại công cụ</label>

      <div className="n2-drawing-tools">
        {tools.map(({ id, name, icon: Icon }) => (
          <button
            key={id}
            type="button"
            title={name}
            aria-pressed={settings.tool === id}
            className={settings.tool === id ? 'active' : ''}
            onClick={() => updateSettings({
              tool: id,
              enabled: true
            })}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
      </div>

      <label htmlFor="drawing-color">Màu sắc</label>

      <div className="n2-drawing-colors">
        {colors.map(color => (
          <button
            key={color}
            type="button"
            title={color}
            aria-label={`Chọn màu ${color}`}
            aria-pressed={settings.color === color}
            disabled={settings.tool === 'eraser'}
            className={settings.color === color ? 'active' : ''}
            style={{ backgroundColor: color }}
            onClick={() => updateSettings({ color })}
          />
        ))}

        <input
          id="drawing-color"
          type="color"
          value={settings.color}
          disabled={settings.tool === 'eraser'}
          onChange={e => updateSettings({
            color: e.target.value
          })}
        />
      </div>

      <label htmlFor="drawing-width">
        Độ dày: {settings.width}px
      </label>

      <input
        id="drawing-width"
        type="range"
        min={1}
        max={50}
        value={settings.width}
        onChange={e => updateSettings({
          width: Number(e.target.value)
        })}
      />

      <label htmlFor="drawing-opacity">
        Độ trong suốt: {settings.opacity}%
      </label>

      <input
        id="drawing-opacity"
        type="range"
        min={10}
        max={100}
        value={settings.opacity}
        disabled={settings.tool === 'eraser'}
        onChange={e => updateSettings({
          opacity: Number(e.target.value)
        })}
      />

      <div className="n2-drawing-preview">
        <span
          style={{
            width: settings.width,
            height: settings.width,
            backgroundColor: settings.tool === 'eraser'
              ? '#ffffff'
              : settings.color,
            opacity: settings.tool === 'eraser'
              ? 1
              : settings.opacity / 100
          }}
        />
      </div>

      <button
        type="button"
        className="n2-drawing-toggle"
        aria-pressed={settings.enabled}
        onClick={() => updateSettings({
          enabled: !settings.enabled
        })}
      >
        {settings.enabled ? 'Tắt chế độ vẽ' : 'Bật chế độ vẽ'}
      </button>

            <p className="n2-drawing-status">
        Trạng thái: {settings.enabled ? 'Đang bật' : 'Đang tắt'}
      </p>
    </fieldset>
  );
}