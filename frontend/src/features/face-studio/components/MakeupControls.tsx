import {
  createDefaultMakeupSettings,
  normalizeMakeupSettings,
  hasMakeupChanges,
} from '../makeup/MakeupSettings';

import type { MakeupSettings } from '../makeup/MakeupSettings';

interface MakeupControlsProps {
  settings: MakeupSettings;
  onChange: (settings: MakeupSettings) => void;
  disabled?: boolean;
}

type MakeupType = keyof MakeupSettings;

const makeupItems: {
  type: MakeupType;
  label: string;
}[] = [
  { type: 'lipstick', label: 'Son môi' },
  { type: 'blush', label: 'Má hồng' },
  { type: 'eyeshadow', label: 'Phấn mắt' },
];

export default function MakeupControls({
  settings,
  onChange,
  disabled = false,
}: MakeupControlsProps) {
  const updateMakeup = (
    type: MakeupType,
    changes: Partial<MakeupSettings[MakeupType]>,
  ) => {
    const nextSettings = normalizeMakeupSettings({
      ...settings,
      [type]: {
        ...settings[type],
        ...changes,
      },
    });

    onChange(nextSettings);
  };

  const resetMakeup = (type: MakeupType) => {
    const defaults = createDefaultMakeupSettings();

    onChange({
      ...settings,
      [type]: defaults[type],
    });
  };

  const resetAll = () => {
    onChange(createDefaultMakeupSettings());
  };

  return (
    <section className="makeup-controls">
      <h3>Trang điểm</h3>

      {makeupItems.map(({ type, label }) => (
        <div
          key={type}
          className="makeup-control-item"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          <h4>{label}</h4>

          <label htmlFor={`makeup-${type}-color`}>
            Màu sắc
          </label>

          <input
            id={`makeup-${type}-color`}
            type="color"
            value={settings[type].color}
            disabled={disabled}
            onChange={(event) =>
              updateMakeup(type, {
                color: event.target.value,
              })
            }
          />

          <label htmlFor={`makeup-${type}-intensity`}>
            Độ đậm: {settings[type].intensity}%
          </label>

          <input
            id={`makeup-${type}-intensity`}
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings[type].intensity}
            disabled={disabled}
            onChange={(event) =>
              updateMakeup(type, {
                intensity: Number(event.target.value),
              })
            }
          />

          <button
            type="button"
            disabled={
              disabled ||
              settings[type].intensity === 0
            }
            onClick={() => resetMakeup(type)}
          >
            Đặt lại {label.toLowerCase()}
          </button>
        </div>
      ))}

      <button
        type="button"
        disabled={disabled || !hasMakeupChanges(settings)}
        onClick={resetAll}
      >
        Xóa toàn bộ trang điểm
      </button>
    </section>
  );
}