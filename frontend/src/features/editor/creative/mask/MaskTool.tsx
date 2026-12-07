import { Paintbrush, Eraser, Trash2, Download } from 'lucide-react';
import type { MaskMode, MaskSettings } from './MaskCanvas';
import '../creative.css';

interface MaskToolProps {
  settings: MaskSettings;
  hasMask: boolean;
  disabled?: boolean;
  onChange: (settings: MaskSettings) => void;
  onClear: () => void;
  onExport: () => void | Promise<void>;
}

export default function MaskTool({
  settings,
  hasMask,
  disabled = false,
  onChange,
  onClear,
  onExport,
}: MaskToolProps) {
  const updateSettings = (
    changes: Partial<MaskSettings>,
  ) => {
    onChange({
      ...settings,
      ...changes,
    });
  };

  const handleModeChange = (mode: MaskMode) => {
    updateSettings({
      mode,
      enabled: true,
    });
  };

  return (
    <section className="mask-tool">
      <div className="mask-tool-grid">
        <button
          type="button"
          disabled={disabled}
          className={`mask-tool-option ${
            settings.enabled && settings.mode === 'brush'
              ? 'selected'
              : ''
          }`}
          onClick={() => handleModeChange('brush')}
        >
          <Paintbrush size={30} />
          <span>Cọ chọn vùng</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          className={`mask-tool-option ${
            settings.enabled && settings.mode === 'eraser'
              ? 'selected'
              : ''
          }`}
          onClick={() => handleModeChange('eraser')}
        >
          <Eraser size={30} />
          <span>Tẩy vùng chọn</span>
        </button>
      </div>

      <div className="mask-size-control">
        <label htmlFor="mask-size">
          <span>Kích thước cọ</span>
          <strong>{settings.size} px</strong>
        </label>

        <input
          id="mask-size"
          type="range"
          min={5}
          max={150}
          step={1}
          value={settings.size}
          disabled={disabled}
          onChange={(event) =>
            updateSettings({
              size: Number(event.target.value),
            })
          }
        />
      </div>

      <div className="mask-brush-preview">
        <div
          className={`mask-preview-circle ${
            settings.mode === 'eraser' ? 'eraser' : ''
          }`}
          style={{
            width: settings.size,
            height: settings.size,
          }}
        />
      </div>

      <button
        type="button"
        className="mask-clear-button"
        disabled={disabled || !hasMask}
        onClick={onClear}
      >
        <Trash2 size={17} />
        Xóa vùng chọn
      </button>

      <button
        type="button"
        className="mask-export-button"
        disabled={disabled || !hasMask}
        onClick={() => void onExport()}
      >
        <Download size={17} />
        Xuất Mask PNG
      </button>
    </section>
  );
}