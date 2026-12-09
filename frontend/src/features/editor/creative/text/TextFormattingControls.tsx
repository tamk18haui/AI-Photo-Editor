import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import './text-formatting.css';
export type TextFormatting = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  textAlign: 'left' | 'center' | 'right';
  tracking: number;
  lineSpacing: number;
};

export const DEFAULT_TEXT_SPACING = { tracking: 0, lineSpacing: 148 };

type Props = {
  value: Partial<TextFormatting>;
  disabled?: boolean;
  onChange: (patch: Partial<TextFormatting>) => void;
};

export default function TextFormattingControls({
  value,
  disabled = false,
  onChange,
}: Props) {
  const bold = value.bold ?? true;
  const italic = value.italic ?? false;
  const underline = value.underline ?? false;
  const textAlign = value.textAlign ?? 'left';

  return (
    <div className="n2-text-formatting">
      <label>Định dạng chữ</label>

      <div className="n5-choice">
        <button
          type="button"
          title="In đậm"
          aria-pressed={bold}
          disabled={disabled}
          onClick={() => onChange({ bold: !bold })}
        >
          <Bold size={18} />
        </button>

        <button
          type="button"
          title="In nghiêng"
          aria-pressed={italic}
          disabled={disabled}
          onClick={() => onChange({ italic: !italic })}
        >
          <Italic size={18} />
        </button>

        <button
          type="button"
          title="Gạch chân"
          aria-pressed={underline}
          disabled={disabled}
          onClick={() => onChange({ underline: !underline })}
        >
          <Underline size={18} />
        </button>
      </div>

      <label>Căn lề</label>

      <div className="n5-choice">
        <button
          type="button"
          title="Căn trái"
          aria-pressed={textAlign === 'left'}
          disabled={disabled}
          onClick={() => onChange({ textAlign: 'left' })}
        >
          <AlignLeft size={18} />
        </button>

        <button
          type="button"
          title="Căn giữa"
          aria-pressed={textAlign === 'center'}
          disabled={disabled}
          onClick={() => onChange({ textAlign: 'center' })}
        >
          <AlignCenter size={18} />
        </button>

        <button
          type="button"
          title="Căn phải"
          aria-pressed={textAlign === 'right'}
          disabled={disabled}
          onClick={() => onChange({ textAlign: 'right' })}
        >
          <AlignRight size={18} />
        </button>
      </div>
    </div>
  );
}
