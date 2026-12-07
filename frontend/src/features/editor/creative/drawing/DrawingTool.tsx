import { useState } from 'react';
import '../creative.css';

export type DrawingToolType = 'pen' | 'marker' | 'highlighter' | 'eraser';

export interface DrawingSettings {
  tool: DrawingToolType;
  color: string;
  width: number;
  opacity: number;
  enabled: boolean;
}

interface DrawingToolProps {
  settings?: DrawingSettings;
  onDrawingChange?: (settings: DrawingSettings) => void;
}

const defaultSettings: DrawingSettings = {
  tool: 'pen',
  color: '#1683dc',
  width: 4,
  opacity: 100,
  enabled: false,
};

const toolSettings: Record<DrawingToolType, Pick<DrawingSettings, 'color' | 'width' | 'opacity'>> = {
  pen: { color: '#1683dc', width: 4, opacity: 100 },
  marker: { color: '#e53935', width: 12, opacity: 100 },
  highlighter: { color: '#f5e642', width: 20, opacity: 40 },
  eraser: { color: '#000000', width: 15, opacity: 100 },
};

const tools = [
  { id: 'pen', label: 'Bút thường' },
  { id: 'marker', label: 'Bút dạ' },
  { id: 'highlighter', label: 'Đánh dấu' },
  { id: 'eraser', label: 'Tẩy' },
] as const;

function ToolPreview({ tool, color }: { tool: DrawingToolType; color: string }) {
  return (
    <svg viewBox="0 0 100 44" width="100%" height="44" aria-hidden="true" style={{ display: 'block', maxWidth: 110, overflow: 'visible' }}>
      {tool === 'eraser' ? (
        <g>
          <rect x="9" y="10" width="82" height="25" rx="5" fill="#e95170" opacity="0.18" />
          <rect x="9" y="8" width="82" height="25" rx="5" fill="#fb718b" stroke="#df526f" />
          <path d="M78 9V32" stroke="#fff" strokeWidth="2.5" />
          <path d="M13 11H75" stroke="#ff9eb0" strokeWidth="2" strokeLinecap="round" />
          <path d="M83 10H86Q89 10 89 14V27Q89 30 86 30H83Z" fill="#ec5374" />
        </g>
      ) : (
        <g>
          <path d="M10 11H46Q53 11 60 15L77 19V25L60 29Q53 33 46 33H10Q6 33 6 29V15Q6 11 10 11Z" fill="#d9dce4" opacity="0.38" transform="translate(0 2)" />
          <path d="M10 9H46Q53 9 60 13L77 17V23L60 27Q53 31 46 31H10Q6 31 6 27V13Q6 9 10 9Z" fill="#fff" stroke="#d8dbe3" strokeWidth="1.1" />
          <path d="M23 10V30" stroke={color} strokeWidth="2.8" />
          <path d="M30 12H45Q51 12 55 15" fill="none" stroke="#f0f1f5" strokeWidth="1.6" strokeLinecap="round" />
          {tool === 'pen' && (
            <path d="M76 17L88 19Q90 20 88 21L76 23Z" fill={color} />
          )}
          {tool === 'marker' && (
            <path d="M76 15H83Q90 15 90 20Q90 25 83 25H76Z" fill={color} />
          )}
          {tool === 'highlighter' && (
            <path d="M76 14H90L87 25H76Z" fill={color} stroke="#d7c92f" strokeWidth="0.6" />
          )}
        </g>
      )}
    </svg>
  );
}

export default function DrawingTool({ settings: controlledSettings, onDrawingChange }: DrawingToolProps) {
  const [localSettings, setLocalSettings] = useState<DrawingSettings>(defaultSettings);
  const settings = controlledSettings ?? localSettings;

  const updateSettings = (changes: Partial<DrawingSettings>) => {
    const nextSettings = { ...settings, ...changes };
    if (controlledSettings === undefined) setLocalSettings(nextSettings);
    onDrawingChange?.(nextSettings);
  };

  const handleToolChange = (tool: DrawingToolType) => {
    if (tool === settings.tool && settings.enabled) return;
    updateSettings({ tool, ...toolSettings[tool], enabled: true });
  };

  const isEraser = settings.tool === 'eraser';
  const opacity = 100 - settings.opacity;

  return (
    <section className="drawing-tool">
      <div className="drawing-tool-grid">
        {tools.map((tool) => {
          const selected = settings.enabled && settings.tool === tool.id;
          const color = selected && settings.enabled ? settings.color : toolSettings[tool.id].color;
          return (
            <button
              key={tool.id}
              type="button"
              title={tool.label}
              aria-label={tool.label}
              aria-pressed={selected}
              className={`drawing-tool-option ${selected ? 'selected' : ''}`}
              style={{ minHeight: 78, padding: '6px 8px', gap: 4, minWidth: 0 }}
              onClick={() => handleToolChange(tool.id)}
            >
              <ToolPreview tool={tool.id} color={color} />
              <span>{tool.label}</span>
            </button>
          );
        })}
      </div>

      {!isEraser && (
        <>
          <label htmlFor="drawing-color">Màu sắc</label>
          <input id="drawing-color" type="color" value={settings.color}
            onChange={(event) => updateSettings({ color: event.target.value })} />
        </>
      )}

      <label htmlFor="drawing-width">
        {isEraser ? 'Kích thước tẩy' : 'Độ dày'}: {settings.width}px
      </label>
      <input id="drawing-width" type="range" min={1} max={50} value={settings.width}
        onChange={(event) => updateSettings({ width: Number(event.target.value) })} />

      {!isEraser && (
        <>
          <label htmlFor="drawing-opacity">Độ mờ: {opacity}%</label>
          <input id="drawing-opacity" type="range" min={0} max={100} value={opacity}
            onChange={(event) => updateSettings({ opacity: 100 - Number(event.target.value) })} />
        </>
      )}

      <button type="button" onClick={() => updateSettings({ ...defaultSettings, enabled: settings.enabled })}>
        Đặt lại
      </button>
    </section>
  );
}
