import {
  Paintbrush,
  Eraser,
  Repeat2,
  RotateCcw,
  Download,
  SquareDashed
} from 'lucide-react';

import './mask-tool.css';

export type MaskToolType = 'brush' | 'eraser';

export type MaskSettings = {
  tool: MaskToolType;
  width: number;
  overlayOpacity: number;
};

interface MaskToolProps {
  settings: MaskSettings;
  hasMask: boolean;
  hasSelection: boolean;
  disabled?: boolean;
  onChange: (settings: MaskSettings) => void;
  onUseSelection: () => void;
  onInvert: () => void;
  onClear: () => void;
  onExport: () => void;
}

export default function MaskTool({
  settings,
  hasMask,
  hasSelection,
  disabled = false,
  onChange,
  onUseSelection,
  onInvert,
  onClear,
  onExport
}: MaskToolProps) {
  const updateSettings = (changes: Partial<MaskSettings>) => {
    onChange({
      ...settings,
      ...changes
    });
  };

  return (
    <fieldset
      className="n2-mask-tool"
      disabled={disabled}
      style={{
        border: 0,
        padding: 0,
        margin: 0,
        minWidth: 0
      }}
    >
      <h3>Công cụ mặt nạ</h3>

      <label>Chọn công cụ</label>

      <div className="n2-mask-tools">
        <button
          type="button"
          className={settings.tool === 'brush' ? 'active' : ''}
          aria-pressed={settings.tool === 'brush'}
          onClick={() => updateSettings({ tool: 'brush' })}
        >
          <Paintbrush size={20} />
          <span>Vẽ mặt nạ</span>
        </button>

        <button
          type="button"
          className={settings.tool === 'eraser' ? 'active' : ''}
          aria-pressed={settings.tool === 'eraser'}
          onClick={() => updateSettings({ tool: 'eraser' })}
        >
          <Eraser size={20} />
          <span>Tẩy mặt nạ</span>
        </button>
      </div>

      <label htmlFor="mask-width">
        Kích thước đầu bút: {settings.width}px
      </label>

      <input
        id="mask-width"
        type="range"
        min={1}
        max={150}
        value={settings.width}
        onChange={e => updateSettings({
          width: Number(e.target.value)
        })}
      />

      <label htmlFor="mask-opacity">
        Độ đậm hiển thị: {settings.overlayOpacity}%
      </label>

      <input
        id="mask-opacity"
        type="range"
        min={10}
        max={100}
        value={settings.overlayOpacity}
        onChange={e => updateSettings({
          overlayOpacity: Number(e.target.value)
        })}
      />

      <div className="n2-mask-preview">
        <span
          style={{
            width: settings.width,
            height: settings.width,
            backgroundColor: settings.tool === 'brush'
              ? '#ef4444'
              : '#ffffff',
            opacity: settings.overlayOpacity / 100
          }}
        />
      </div>

      <div className="n2-mask-info">
        <strong>Trạng thái mặt nạ</strong>
        <span>
          {hasMask
            ? 'Đã tạo mặt nạ'
            : 'Chưa có mặt nạ'}
        </span>
      </div>

      <div className="n2-mask-actions">
        <button
          type="button"
          disabled={!hasSelection}
          onClick={onUseSelection}
        >
          <SquareDashed size={16} />
          Tạo từ vùng chọn
        </button>

        <button
          type="button"
          disabled={!hasMask}
          onClick={onInvert}
        >
          <Repeat2 size={16} />
          Đảo mặt nạ
        </button>

        <button
          type="button"
          disabled={!hasMask}
          onClick={onClear}
        >
          <RotateCcw size={16} />
          Đặt lại mặt nạ
        </button>

        <button
          type="button"
          className="n2-mask-export"
          disabled={!hasMask}
          onClick={onExport}
        >
          <Download size={16} />
          Xuất Mask PNG
        </button>
      </div>

      <p className="n2-mask-hint">
        Vùng màu đỏ biểu thị khu vực được đánh dấu
        trên mặt nạ. Ảnh gốc không bị thay đổi.
      </p>
    </fieldset>
  );
}