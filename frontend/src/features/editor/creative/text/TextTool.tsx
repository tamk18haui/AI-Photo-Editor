import '../creative.css';

export interface TextSettings {
  fontFamily: string;
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  textAlign: 'left' | 'center' | 'right';
}

interface TextToolProps {
  onAddText: (text: string, settings: TextSettings) => void;
}

export function createDefaultTextSettings(): TextSettings {
  return {
    fontFamily: 'Arial',
    fontSize: 32,
    color: '#ffffff',
    bold: false,
    italic: false,
    underline: false,
    textAlign: 'center',
  };
}

export default function TextTool({
  onAddText,
}: TextToolProps) {
  const handleAddText = () => {
    onAddText(
      'Nhập văn bản',
      createDefaultTextSettings()
    );
  };

  return (
    <div className="text-tool">
      <button
        type="button"
        className="creative-add-text-button"
        onClick={handleAddText}
      >
        <span className="creative-text-symbol">T</span>
        Thêm văn bản
      </button>

    </div>
  );
}