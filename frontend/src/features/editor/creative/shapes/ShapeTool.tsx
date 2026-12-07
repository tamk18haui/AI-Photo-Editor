import '../creative.css';

export type ShapeType =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'square'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'right-triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'heart'
  | 'arrow'
  | 'line'
  | 'cross'
  | 'speech-bubble';

export interface ShapeSettings {
  fill: string;
  stroke: string;
  strokeWidth: number;
  width: number;
  height: number;
  opacity: number;
  transparent: boolean;
}

interface ShapeToolProps {
  onAddShape: (
    shape: ShapeType,
    settings: ShapeSettings
  ) => void;
}

const shapes: {
  type: ShapeType;
  name: string;
  path: string;
}[] = [
  {
    type: 'rectangle',
    name: 'Hình chữ nhật',
    path: 'M5 12 H59 V52 H5 Z',
  },
  {
    type: 'rounded-rectangle',
    name: 'Chữ nhật bo góc',
    path: 'M13 12 H51 Q59 12 59 20 V44 Q59 52 51 52 H13 Q5 52 5 44 V20 Q5 12 13 12 Z',
  },
  {
    type: 'square',
    name: 'Hình vuông',
    path: 'M9 9 H55 V55 H9 Z',
  },
  {
    type: 'circle',
    name: 'Hình tròn',
    path: 'M32 5 A27 27 0 1 0 32 59 A27 27 0 1 0 32 5 Z',
  },
  {
    type: 'ellipse',
    name: 'Hình elip',
    path: 'M32 12 A27 20 0 1 0 32 52 A27 20 0 1 0 32 12 Z',
  },
  {
    type: 'triangle',
    name: 'Tam giác',
    path: 'M32 5 L60 56 H4 Z',
  },
  {
    type: 'right-triangle',
    name: 'Tam giác vuông',
    path: 'M8 6 V56 H58 Z',
  },
  {
    type: 'diamond',
    name: 'Hình thoi',
    path: 'M32 4 L60 32 L32 60 L4 32 Z',
  },
  {
    type: 'pentagon',
    name: 'Ngũ giác',
    path: 'M32 4 L59 24 L49 57 H15 L5 24 Z',
  },
  {
    type: 'hexagon',
    name: 'Lục giác',
    path: 'M17 7 H47 L61 32 L47 57 H17 L3 32 Z',
  },
  {
    type: 'star',
    name: 'Ngôi sao',
    path: 'M32 3 L40 23 L61 24 L45 39 L51 60 L32 48 L13 60 L19 39 L3 24 L24 23 Z',
  },
  {
    type: 'heart',
    name: 'Trái tim',
    path: 'M32 57 C24 49 4 35 4 19 C4 3 24 0 32 15 C40 0 60 3 60 19 C60 35 40 49 32 57 Z',
  },
  {
    type: 'arrow',
    name: 'Mũi tên',
    path: 'M4 23 H36 V7 L60 32 L36 57 V41 H4 Z',
  },
  {
    type: 'line',
    name: 'Đường thẳng',
    path: 'M7 32 H57',
  },
  {
    type: 'cross',
    name: 'Dấu cộng',
    path: 'M23 4 H41 V23 H60 V41 H41 V60 H23 V41 H4 V23 H23 Z',
  },
  {
    type: 'speech-bubble',
    name: 'Khung hội thoại',
    path: 'M6 7 H58 V46 H32 L19 59 V46 H6 Z',
  },
];

const defaultSettings: ShapeSettings = {
  fill: '#7850eb',
  stroke: '#201d32',
  strokeWidth: 0,
  width: 120,
  height: 120,
  opacity: 1,
  transparent: false,
};

export default function ShapeTool({
  onAddShape,
}: ShapeToolProps) {
  const handleAddShape = (shape: ShapeType) => {
    const settings = { ...defaultSettings };

    if (
      shape === 'rectangle' ||
      shape === 'rounded-rectangle' ||
      shape === 'ellipse'
    ) {
      settings.width = 160;
      settings.height = 100;
    }

    if (shape === 'line') {
      settings.width = 160;
      settings.height = 12;
      settings.strokeWidth = 3;
      settings.transparent = true;
    }

    onAddShape(shape, settings);
  };

  return (
    <div className="shape-tool">
      <div className="creative-shape-grid">
        {shapes.map((shape) => (
          <button
            key={shape.type}
            type="button"
            className="creative-shape-button"
            title={shape.name}
            aria-label={shape.name}
            onClick={() => handleAddShape(shape.type)}
          >
            <svg
              viewBox="0 0 64 64"
              width="34"
              height="34"
              aria-hidden="true"
            >
              <path
                d={shape.path}
                fill={
                  shape.type === 'line'
                    ? 'none'
                    : 'currentColor'
                }
                stroke={
                  shape.type === 'line'
                    ? 'currentColor'
                    : 'none'
                }
                strokeWidth={5}
                strokeLinecap="round"
              />
            </svg>

            <span>{shape.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}