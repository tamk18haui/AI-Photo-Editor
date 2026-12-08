import {
  Square,
  Circle,
  Lasso,
  Repeat2,
  X
} from 'lucide-react';

import type {
  SelectionMode,
  SelectionRegion
} from './selection-geometry';

import {
  invertSelection,
  selectionBounds
} from './selection-geometry';

import './selection-tool.css';

interface SelectionToolProps {
  mode: SelectionMode;
  region: SelectionRegion | null;
  disabled?: boolean;
  onModeChange: (mode: SelectionMode) => void;
  onSelectionChange: (region: SelectionRegion | null) => void;
}

const tools = [
  {
    id: 'rectangle',
    name: 'Hình chữ nhật',
    icon: Square
  },
  {
    id: 'ellipse',
    name: 'Hình elip',
    icon: Circle
  },
  {
    id: 'lasso',
    name: 'Vùng tự do',
    icon: Lasso
  }
] as const;

export default function SelectionTool({
  mode,
  region,
  disabled = false,
  onModeChange,
  onSelectionChange
}: SelectionToolProps) {
  const bounds = region
    ? selectionBounds(region.points)
    : null;

  return (
    <fieldset
      className="n2-selection-tool"
      disabled={disabled}
      style={{
        border: 0,
        padding: 0,
        margin: 0,
        minWidth: 0
      }}
    >
      <h3>Công cụ chọn vùng</h3>

      <label>Kiểu vùng chọn</label>

      <div className="n2-selection-tools">
        {tools.map(({ id, name, icon: Icon }) => (
          <button
            key={id}
            type="button"
            title={name}
            aria-pressed={mode === id}
            className={mode === id ? 'active' : ''}
            onClick={() => onModeChange(id)}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
      </div>

      <p className="n2-selection-hint">
        {mode === 'lasso'
          ? 'Giữ chuột và vẽ đường bao quanh vùng cần chọn.'
          : 'Nhấn giữ và kéo chuột trên ảnh để tạo vùng chọn.'}
      </p>

      <div className="n2-selection-info">
        <strong>Thông tin vùng chọn</strong>

        {region && bounds ? (
          <>
            <span>
              Kiểu vùng: {tools.find(tool => tool.id === region.mode)?.name}
            </span>
            <span>
              Chiều rộng: {(bounds.width * 100).toFixed(1)}%
            </span>

            <span>
              Chiều cao: {(bounds.height * 100).toFixed(1)}%
            </span>

            <span>
              Trạng thái: {
                region.inverted
                  ? 'Đã đảo vùng chọn'
                  : 'Đang chọn vùng'
              }
            </span>
          </>
        ) : (
          <span>Chưa có vùng chọn</span>
        )}
      </div>

      <div className="n2-selection-actions">
        <button
          type="button"
          disabled={!region}
          onClick={() => {
            if (region) {
              onSelectionChange(invertSelection(region));
            }
          }}
        >
          <Repeat2 size={16} />
          Đảo vùng chọn
        </button>

        <button
          type="button"
          disabled={!region}
          onClick={() => onSelectionChange(null)}
        >
          <X size={16} />
          Hủy vùng chọn
        </button>
      </div>
    </fieldset>
  );
}