import type { TextSettings } from './TextTool';
import '../creative.css';

interface TextPropertiesBarProps {
  settings: TextSettings;
  onChange: (settings: TextSettings) => void;
  disabled?: boolean;
}

const fonts = [
  'Arial',
  'Roboto',
  'Times New Roman',
  'Verdana',
  'Tahoma',
  'Georgia',
  'Courier New',
  'Impact',
  'Helvetica',
  'Trebuchet MS',
];

export default function TextPropertiesBar({
  settings,
  onChange,
  disabled = false,
}: TextPropertiesBarProps) {
  const updateSettings = (changes: Partial<TextSettings>) => {
    onChange({
      ...settings,
      ...changes,
    });
  };

  return (
    <div className="creative-properties-bar">
      <select
        title="Font chữ"
        aria-label="Font chữ"
        value={settings.fontFamily}
        disabled={disabled}
        onChange={(event) =>
          updateSettings({
            fontFamily: event.target.value,
          })
        }
      >
        {fonts.map((font) => (
          <option
            key={font}
            value={font}
            style={{ fontFamily: font }}
          >
            {font}
          </option>
        ))}
      </select>

      <button
        type="button"
        title="Giảm cỡ chữ"
        disabled={disabled || settings.fontSize <= 8}
        onClick={() =>
          updateSettings({
            fontSize: Math.max(8, settings.fontSize - 1),
          })
        }
      >
        −
      </button>

      <input
        type="number"
        title="Cỡ chữ"
        aria-label="Cỡ chữ"
        min={8}
        max={200}
        value={settings.fontSize}
        disabled={disabled}
        onChange={(event) => {
          const value = Number(event.target.value);

          if (value >= 8 && value <= 200) {
            updateSettings({ fontSize: value });
          }
        }}
      />

      <button
        type="button"
        title="Tăng cỡ chữ"
        disabled={disabled || settings.fontSize >= 200}
        onClick={() =>
          updateSettings({
            fontSize: Math.min(200, settings.fontSize + 1),
          })
        }
      >
        +
      </button>

      <input
        type="color"
        title="Màu chữ"
        aria-label="Màu chữ"
        value={settings.color}
        disabled={disabled}
        onChange={(event) =>
          updateSettings({
            color: event.target.value,
          })
        }
      />

      <span className="creative-toolbar-divider" />

      <button
        type="button"
        title="In đậm"
        aria-pressed={settings.bold}
        disabled={disabled}
        onClick={() =>
          updateSettings({
            bold: !settings.bold,
          })
        }
        style={{ fontWeight: 'bold' }}
      >
        B
      </button>

      <button
        type="button"
        title="In nghiêng"
        aria-pressed={settings.italic}
        disabled={disabled}
        onClick={() =>
          updateSettings({
            italic: !settings.italic,
          })
        }
        style={{ fontStyle: 'italic' }}
      >
        I
      </button>

      <button
        type="button"
        title="Gạch chân"
        aria-pressed={settings.underline}
        disabled={disabled}
        onClick={() =>
          updateSettings({
            underline: !settings.underline,
          })
        }
        style={{ textDecoration: 'underline' }}
      >
        U
      </button>

      <span className="creative-toolbar-divider" />

      <button
        type="button"
        aria-pressed={settings.textAlign === 'left'}
        disabled={disabled}
        onClick={() =>
          updateSettings({ textAlign: 'left' })
        }
      >
        Căn trái
      </button>

      <button
        type="button"
        aria-pressed={settings.textAlign === 'center'}
        disabled={disabled}
        onClick={() =>
          updateSettings({ textAlign: 'center' })
        }
      >
        Căn giữa
      </button>

      <button
        type="button"
        aria-pressed={settings.textAlign === 'right'}
        disabled={disabled}
        onClick={() =>
          updateSettings({ textAlign: 'right' })
        }
      >
        Căn phải
      </button>
    </div>
  );
}