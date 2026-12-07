import { MousePointer2, X } from 'lucide-react';
import { useLayerStore } from '../../store/layerStore';

interface SelectionToolProps {
  active?: boolean;
  onActivate?: () => void;
  onSelectionChange?: (layerId: string | null) => void;
}

export default function SelectionTool({
  active = false,
  onActivate,
  onSelectionChange,
}: SelectionToolProps) {
  const selectedLayerId = useLayerStore(
    (state) => state.selectedLayerId
  );

  const selectLayer = useLayerStore(
    (state) => state.selectLayer
  );

  const handleClearSelection = () => {
    onActivate?.();
    selectLayer(null);
    onSelectionChange?.(null);
  };

  return (
    <div
      className="selection-tool"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}
    >
      <button
        type="button"
        title="Chọn đối tượng"
        aria-label="Chọn đối tượng"
        aria-pressed={active}
        onClick={onActivate}
        style={{
          background: active ? '#f0eaff' : 'transparent',
          color: active ? '#7850eb' : '#746b88',
          borderRadius: '8px',
        }}
      >
        <MousePointer2 size={18} />
      </button>

      <button
        type="button"
        title="Bỏ chọn đối tượng"
        aria-label="Bỏ chọn đối tượng"
        disabled={!selectedLayerId}
        onClick={handleClearSelection}
      >
        <X size={18} />
      </button>
    </div>
  );
}