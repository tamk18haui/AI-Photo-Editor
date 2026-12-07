import { useState } from 'react';
import {
  Image as ImageIcon,
  Type,
  Shapes,
  Sticker,
  Brush,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ChevronUp,
  ChevronDown,
  Trash2,
  Pencil,
  Layers3,
} from 'lucide-react';
import { useLayerStore } from '../../store/layerStore';
import './layer-panel.css';

const layerTypes = {
  image: { label: 'Ảnh', icon: ImageIcon },
  text: { label: 'Văn bản', icon: Type },
  shape: { label: 'Hình khối', icon: Shapes },
  sticker: { label: 'Sticker', icon: Sticker },
  drawing: { label: 'Nét vẽ', icon: Brush },
};

export default function LayerPanel() {
  const layers = useLayerStore((state) => state.layers);
  const selectedLayerId = useLayerStore((state) => state.selectedLayerId);
  const selectLayer = useLayerStore((state) => state.selectLayer);
  const toggleVisibility = useLayerStore((state) => state.toggleVisibility);
  const toggleLock = useLayerStore((state) => state.toggleLock);
  const renameLayer = useLayerStore((state) => state.renameLayer);
  const removeLayer = useLayerStore((state) => state.removeLayer);
  const moveLayerUp = useLayerStore((state) => state.moveLayerUp);
  const moveLayerDown = useLayerStore((state) => state.moveLayerDown);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const sortedLayers = [...layers].sort((a, b) => b.order - a.order);
  const selectedIndex = sortedLayers.findIndex((layer) => layer.id === selectedLayerId);
  const selectedLayer = sortedLayers[selectedIndex];

  const startRename = (id: string, name: string) => {
    selectLayer(id);
    setEditingLayerId(id);
    setEditingName(name);
  };

  const finishRename = () => {
    if (editingLayerId && editingName.trim()) {
      renameLayer(editingLayerId, editingName.trim());
    }
    setEditingLayerId(null);
    setEditingName('');
  };

  return (
    <section className="lp2-panel" aria-label="Quản lý lớp">
      <header className="lp2-header">
        <Layers3 size={19} />
        <h3>Lớp</h3>
        <span>{layers.length}</span>
      </header>

      <div className="lp2-toolbar" aria-label="Thao tác với lớp đã chọn">
        <button type="button" title="Đưa lên trên" aria-label="Đưa lên trên"
          disabled={!selectedLayer || selectedIndex === 0}
          onClick={() => selectedLayer && moveLayerUp(selectedLayer.id)}>
          <ChevronUp size={18} />
        </button>
        <button type="button" title="Đưa xuống dưới" aria-label="Đưa xuống dưới"
          disabled={!selectedLayer || selectedIndex === sortedLayers.length - 1}
          onClick={() => selectedLayer && moveLayerDown(selectedLayer.id)}>
          <ChevronDown size={18} />
        </button>
        <button type="button" title="Đổi tên" aria-label="Đổi tên lớp"
          disabled={!selectedLayer}
          onClick={() => selectedLayer && startRename(selectedLayer.id, selectedLayer.name)}>
          <Pencil size={15} />
        </button>
        <span className="lp2-toolbar-spacer" />
        <button type="button" className="lp2-delete" title="Xóa lớp" aria-label="Xóa lớp"
          disabled={!selectedLayer || selectedLayer.locked}
          onClick={() => {
            if (selectedLayer && !selectedLayer.locked) removeLayer(selectedLayer.id);
          }}>
          <Trash2 size={16} />
        </button>
      </div>

      {sortedLayers.length === 0 ? (
        <div className="lp2-empty"><Layers3 size={28} /><span>Chưa có lớp nào</span></div>
      ) : (
        <ul className="lp2-list">
          {sortedLayers.map((layer) => {
            const type = layerTypes[layer.type];
            const Icon = type.icon;
            const selected = selectedLayerId === layer.id;

            return (
              <li key={layer.id}
                className={`lp2-row${selected ? ' lp2-selected' : ''}${!layer.visible ? ' lp2-hidden' : ''}`}
                onClick={() => selectLayer(layer.id)}>
                <div className="lp2-thumb"><Icon size={19} /></div>
                <div className="lp2-info">
                  {editingLayerId === layer.id ? (
                    <input autoFocus aria-label="Tên lớp" value={editingName}
                      onFocus={(event) => event.currentTarget.select()}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => setEditingName(event.target.value)}
                      onBlur={finishRename}
                      onKeyDown={(event) => {
                        event.stopPropagation();
                        if (event.key === 'Enter') finishRename();
                        if (event.key === 'Escape') {
                          setEditingLayerId(null);
                          setEditingName('');
                        }
                      }} />
                  ) : (
                    <button type="button" className="lp2-name" title={layer.name}
                      aria-pressed={selected}
                      onClick={() => selectLayer(layer.id)}
                      onDoubleClick={() => startRename(layer.id, layer.name)}>
                      {layer.name}
                    </button>
                  )}
                  <span className="lp2-type">{type.label}</span>
                </div>
                <button type="button" className="lp2-icon" title={layer.visible ? 'Ẩn lớp' : 'Hiện lớp'}
                  aria-label={layer.visible ? 'Ẩn lớp' : 'Hiện lớp'}
                  onClick={(event) => { event.stopPropagation(); toggleVisibility(layer.id); }}>
                  {layer.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
                <button type="button" className={`lp2-icon${layer.locked ? ' lp2-locked' : ''}`}
                  title={layer.locked ? 'Mở khóa' : 'Khóa lớp'} aria-label={layer.locked ? 'Mở khóa' : 'Khóa lớp'}
                  onClick={(event) => { event.stopPropagation(); toggleLock(layer.id); }}>
                  {layer.locked ? <Lock size={15} /> : <Unlock size={15} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
