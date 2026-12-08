import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Search, ScanFace } from 'lucide-react';
import { n4LocalAiApi } from '../services/n4LocalAiApi';

import {
  FACE_PRESETS,
  validFace,
  type FaceDraft,
  type Part
} from './face-sticker-geometry';

export function FaceStickerArt({ parts }: { parts: Part[] }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="n51-art"
      aria-hidden="true"
    >
      {parts.map((p, i) => (
        <path
          key={i}
          d={p.d}
          fill={p.fill}
          stroke={p.stroke ?? 'none'}
          strokeWidth={p.sw ?? 0}
          strokeLinecap="round"
          strokeLinejoin="round"
          fillRule="evenodd"
        />
      ))}
    </svg>
  );
}

type Props = {
  projectId: number;
  assetId: number;
  layerId: string;
  disabled: boolean;
  onDraft: (draft: FaceDraft | null) => void;
  onApply: (draft: FaceDraft) => boolean;
};

type Detection = {
  imageWidth: number;
  imageHeight: number;
  faces: FaceDraft['faces'];
};

const groups = [
  'Tất cả',
  ...new Set(FACE_PRESETS.map(p => p.group))
];

function normalizeSearch(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export default function FaceStickerPanel({
  projectId,
  assetId,
  layerId,
  disabled,
  onDraft,
  onApply
}: Props) {
  const [detected, setDetected] =
    useState<Detection | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);

  const [group, setGroup] = useState('Tất cả');
  const [query, setQuery] = useState('');
  const [presetId, setPresetId] = useState('');
  const [face, setFace] = useState('all');

  const [size, setSize] = useState(100);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [angle, setAngle] = useState(0);
  const [opacity, setOpacity] = useState(100);

  const request = useRef<{
    key: string;
    promise: Promise<Detection>;
    done: boolean;
  } | null>(null);

  useEffect(() => {
    return () => onDraft(null);
  }, [onDraft]);

  useEffect(() => {
    if (disabled) {
      setBusy(false);
      return;
    }

    let cancelled = false;

    const key = JSON.stringify([
      projectId,
      assetId,
      layerId,
      revision
    ]);

    if (request.current?.key !== key) {
      setDetected(null);
      setPresetId('');
      setNotice('');
      setError('');
      setFace('all');

      const promise = Promise.resolve()
        .then(() =>
          n4LocalAiApi.faceLandmarks({
            projectId,
            assetId
          })
        )
        .then(r => {
          if (
            r.projectId !== projectId ||
            r.assetId !== assetId ||
            !Number.isFinite(r.imageWidth) ||
            !Number.isFinite(r.imageHeight) ||
            r.imageWidth <= 0 ||
            r.imageHeight <= 0 ||
            !Array.isArray(r.faces)
          ) {
            throw new Error(
              'Phản hồi nhận diện không hợp lệ.'
            );
          }

          const seen = new Set<number>();

          const faces = r.faces.filter(f => {
            if (
              !validFace(f) ||
              !Number.isSafeInteger(f.faceIndex) ||
              f.faceIndex < 0 ||
              seen.has(f.faceIndex)
            ) {
              return false;
            }

            seen.add(f.faceIndex);
            return true;
          });

          return {
            imageWidth: r.imageWidth,
            imageHeight: r.imageHeight,
            faces
          };
        });

      request.current = {
        key,
        promise,
        done: false
      };
    }

    const entry = request.current;

    if (entry.done) return;

    setBusy(true);

    void entry.promise
      .then(result => {
        if (
          cancelled ||
          request.current !== entry
        ) return;

        entry.done = true;

        setDetected(result);
        setFace('all');

        if (!result.faces.length) {
          setError(
            'Không tìm thấy khuôn mặt rõ. Hãy thử ảnh khác.'
          );
        }
      })
      .catch((e: unknown) => {
        if (
          cancelled ||
          request.current !== entry
        ) return;

        entry.done = true;

        const status = (
          e as {
            response?: {
              status?: number;
            };
          } | null
        )?.response?.status;

        if (status === 503) {
          setError('AI Runner chưa sẵn sàng.');
        } else if (
          status === 401 ||
          status === 403
        ) {
          setError(
            'Không có quyền nhận diện ảnh này.'
          );
        } else {
          setError(
            'Không nhận diện được khuôn mặt. Vui lòng thử lại.'
          );
        }
      })
      .finally(() => {
        if (
          !cancelled &&
          request.current === entry
        ) {
          setBusy(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    projectId,
    assetId,
    layerId,
    disabled,
    revision
  ]);

  const draft = useMemo<FaceDraft | null>(() => {
    if (
      disabled ||
      busy ||
      !detected ||
      !presetId
    ) {
      return null;
    }

    const faces = face === 'all'
      ? detected.faces
      : detected.faces.filter(
          f => String(f.faceIndex) === face
        );

    if (!faces.length) return null;

    return {
      projectId,
      assetId,
      layerId,
      imageWidth: detected.imageWidth,
      imageHeight: detected.imageHeight,
      faces,
      presetId,
      size,
      dx,
      dy,
      angle,
      opacity
    };
  }, [
    disabled,
    busy,
    detected,
    presetId,
    face,
    projectId,
    assetId,
    layerId,
    size,
    dx,
    dy,
    angle,
    opacity
  ]);

  useEffect(() => {
    onDraft(draft);
  }, [draft, onDraft]);

  const reset = () => {
    setSize(100);
    setDx(0);
    setDy(0);
    setAngle(0);
    setOpacity(100);
  };

  const retryDetection = () => {
    if (disabled || busy) return;

    setDetected(null);
    setPresetId('');
    setError('');
    setNotice('');
    setFace('all');
    setBusy(true);

    reset();

    setRevision(current => current + 1);
  };

  const cancel = () => {
    setPresetId('');
    setError('');
    setNotice('');
    reset();
    onDraft(null);
  };

  const apply = () => {
    if (!draft) return;

    setError('');
    setNotice('');

    if (onApply(draft)) {
      setPresetId('');
      onDraft(null);

      setNotice(
        'Đã thêm hiệu ứng khuôn mặt thành Layer.'
      );
    } else {
      setError(
        'Không thể thêm hiệu ứng. Kiểm tra ảnh nguồn và trạng thái Layer.'
      );
    }
  };

  const options = useMemo(() => {
    const keyword = normalizeSearch(query);

    return FACE_PRESETS.filter(preset => {
      const matchesGroup =
        group === 'Tất cả' ||
        preset.group === group;

      const matchesQuery = normalizeSearch(
        preset.name
      ).includes(keyword);

      return matchesGroup && matchesQuery;
    });
  }, [group, query]);

  return (
    <section className="lv3-settings n5-tool n51-panel">
      <div className="n2-face-header">
        <h3>Hiệu ứng khuôn mặt</h3>

        <span>
          {FACE_PRESETS.length} mẫu
        </span>
      </div>

      <p>
        Tự động nhận diện khuôn mặt và gắn hiệu ứng
        trực tiếp trên ảnh mà không thay đổi ảnh gốc.
      </p>

      <div className="n2-face-detection">
        <ScanFace size={24} />

        <div>
          <strong>Nhận diện khuôn mặt</strong>

          <p
            role="status"
            aria-live="polite"
            aria-busy={busy}
          >
            {disabled
              ? 'Đang chờ ảnh sẵn sàng...'
              : busy
                ? 'Đang nhận diện khuôn mặt...'
                : detected?.faces.length
                  ? `Đã nhận diện ${detected.faces.length} khuôn mặt`
                  : error
                    ? 'Chưa nhận diện được khuôn mặt'
                    : 'Đang chuẩn bị nhận diện...'}
          </p>
        </div>
      </div>

      <button
        type="button"
        className="n2-face-retry"
        disabled={disabled || busy}
        onClick={retryDetection}
      >
        <RefreshCw size={16} />
        Nhận diện lại
      </button>

      {detected && detected.faces.length > 0 && (
        <>
          <label>
            Khuôn mặt

            <select
              value={face}
              disabled={disabled || busy}
              onChange={e => {
                setFace(e.target.value);
                setNotice('');
              }}
            >
              <option value="all">
                Tất cả ({detected.faces.length})
              </option>

              {detected.faces.map((f, i) => (
                <option
                  key={f.faceIndex}
                  value={String(f.faceIndex)}
                >
                  Khuôn mặt {i + 1}
                </option>
              ))}
            </select>
          </label>

          <div className="n2-face-search">
            <Search size={17} />

            <input
              type="search"
              placeholder="Tìm hiệu ứng..."
              aria-label="Tìm hiệu ứng khuôn mặt"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          <div className="n51-groups">
            {groups.map(g => (
              <button
                key={g}
                type="button"
                aria-pressed={group === g}
                onClick={() => setGroup(g)}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="n2-face-results">
            <span>
              {options.length}/{FACE_PRESETS.length} hiệu ứng
            </span>

            <button
              type="button"
              onClick={() => {
                setGroup('Tất cả');
                setQuery('');
              }}
            >
              Đặt lại bộ lọc
            </button>
          </div>

          <div className="n51-grid">
            {options.map(preset => (
              <button
                key={preset.id}
                type="button"
                aria-pressed={presetId === preset.id}
                disabled={disabled || busy}
                title={preset.name}
                onClick={() => {
                  setPresetId(preset.id);
                  setNotice('');
                  setError('');
                }}
              >
                <FaceStickerArt parts={preset.parts} />

                <span>{preset.name}</span>
              </button>
            ))}
          </div>

          {!options.length && (
            <p className="n2-face-empty">
              Không tìm thấy hiệu ứng phù hợp.
            </p>
          )}

          {presetId && (
            <div className="n51-adjust">
              <h3>Điều chỉnh hiệu ứng</h3>

              {([
                ['Kích thước', size, setSize, 40, 220, '%'],
                ['Ngang', dx, setDx, -100, 100, '%'],
                ['Dọc', dy, setDy, -100, 100, '%'],
                ['Xoay', angle, setAngle, -180, 180, '°'],
                ['Độ đục', opacity, setOpacity, 10, 100, '%']
              ] as const).map(
                ([label, value, set, min, max, unit]) => (
                  <label key={label}>
                    <span>{label}</span>

                    <b>{value}{unit}</b>

                    <input
                      type="range"
                      aria-label={label}
                      min={min}
                      max={max}
                      value={value}
                      disabled={disabled || busy}
                      onChange={e =>
                        set(Number(e.target.value))
                      }
                    />
                  </label>
                )
              )}

              <div className="n5-choice">
                <button
                  type="button"
                  disabled={disabled || busy}
                  onClick={reset}
                >
                  Đặt lại
                </button>

                <button
                  type="button"
                  onClick={cancel}
                >
                  Hủy
                </button>

                <button
                  type="button"
                  className="n5-primary"
                  disabled={!draft}
                  onClick={apply}
                >
                  Áp dụng
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="n51-error">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="n2-face-success">
          {notice}
        </p>
      )}
    </section>
  );
}