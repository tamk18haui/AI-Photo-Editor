import { useEffect, useMemo, useRef } from 'react';
import type { FaceLandmarks } from '../beauty/SkinSmoothing';

interface FaceRegion {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FacePickerProps {
  source: HTMLCanvasElement;
  faces: readonly FaceLandmarks[];
  selectedFaceIndex: number | null;
  onSelectFace: (index: number) => void;
  disabled?: boolean;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getFaceRegion(
  landmarks: FaceLandmarks,
  index: number,
): FaceRegion | null {
  const points = landmarks.filter(
    (point) =>
      Number.isFinite(point.x) &&
      Number.isFinite(point.y)
  );

  if (points.length === 0) return null;

  const minX = clamp(
    Math.min(...points.map((point) => point.x)),
    0,
    1,
  );

  const minY = clamp(
    Math.min(...points.map((point) => point.y)),
    0,
    1,
  );

  const maxX = clamp(
    Math.max(...points.map((point) => point.x)),
    0,
    1,
  );

  const maxY = clamp(
    Math.max(...points.map((point) => point.y)),
    0,
    1,
  );

  if (maxX <= minX || maxY <= minY) return null;

  return {
    index,
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export default function FacePicker({
  source,
  faces,
  selectedFaceIndex,
  onSelectFace,
  disabled = false,
}: FacePickerProps) {
  const previewRef = useRef<HTMLCanvasElement>(null);
  const zoomRef = useRef<HTMLCanvasElement>(null);

  const regions = useMemo(
    () =>
      faces
        .slice(0, 5)
        .map((face, index) =>
          getFaceRegion(face, index)
        )
        .filter(
          (region): region is FaceRegion =>
            region !== null
        ),
    [faces],
  );

  const selectedRegion = regions.find(
    (region) => region.index === selectedFaceIndex
  );

  useEffect(() => {
    const canvas = previewRef.current;

    if (!canvas) return;

    const context = canvas.getContext('2d');

    if (!context) return;

    canvas.width = source.width;
    canvas.height = source.height;

    context.drawImage(source, 0, 0);
  }, [source]);

  useEffect(() => {
    const canvas = zoomRef.current;

    if (!canvas || !selectedRegion) return;

    const context = canvas.getContext('2d');

    if (!context) return;

    const paddingX = selectedRegion.width * 0.3;
    const paddingY = selectedRegion.height * 0.3;

    const left = clamp(
      selectedRegion.x - paddingX,
      0,
      1,
    );

    const top = clamp(
      selectedRegion.y - paddingY,
      0,
      1,
    );

    const right = clamp(
      selectedRegion.x +
        selectedRegion.width +
        paddingX,
      0,
      1,
    );

    const bottom = clamp(
      selectedRegion.y +
        selectedRegion.height +
        paddingY,
      0,
      1,
    );

    const cropX = Math.floor(left * source.width);
    const cropY = Math.floor(top * source.height);

    const cropWidth = Math.max(
      1,
      Math.ceil(right * source.width) - cropX,
    );

    const cropHeight = Math.max(
      1,
      Math.ceil(bottom * source.height) - cropY,
    );

    canvas.width = cropWidth;
    canvas.height = cropHeight;

    context.drawImage(
      source,
      cropX,
      cropY,
      cropWidth,
      cropHeight,
      0,
      0,
      cropWidth,
      cropHeight,
    );
  }, [source, selectedRegion]);

  return (
    <section className="face-picker">
      <h3>Chọn khuôn mặt</h3>

      <p>
        Số khuôn mặt phát hiện được: {regions.length}
      </p>

      <div
        style={{
          position: 'relative',
          width: '100%',
          lineHeight: 0,
        }}
      >
        <canvas
          ref={previewRef}
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
          }}
        />

        {regions.map((region) => {
          const selected =
            selectedFaceIndex === region.index;

          return (
            <button
              key={region.index}
              type="button"
              disabled={disabled}
              aria-label={`Chọn khuôn mặt ${region.index + 1}`}
              aria-pressed={selected}
              onClick={() =>
                onSelectFace(region.index)
              }
              style={{
                position: 'absolute',
                left: `${region.x * 100}%`,
                top: `${region.y * 100}%`,
                width: `${region.width * 100}%`,
                height: `${region.height * 100}%`,
                border: selected
                  ? '3px solid #22c55e'
                  : '2px solid #2563eb',
                background: 'transparent',
                padding: 0,
                cursor: disabled
                  ? 'default'
                  : 'pointer',
                boxSizing: 'border-box',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  padding: '3px 6px',
                  background: selected
                    ? '#22c55e'
                    : '#2563eb',
                  color: '#ffffff',
                  fontSize: 12,
                  lineHeight: 1.2,
                }}
              >
                {region.index + 1}
              </span>
            </button>
          );
        })}
      </div>

      {regions.length === 0 && (
        <p>Không tìm thấy khuôn mặt.</p>
      )}

      {regions.length > 0 &&
        selectedFaceIndex === null && (
          <p>Nhấn vào khuôn mặt muốn chỉnh sửa.</p>
        )}

      {selectedRegion && (
        <div>
          <h4>
            Khuôn mặt {selectedRegion.index + 1}
          </h4>

          <canvas
            ref={zoomRef}
            style={{
              display: 'block',
              width: '100%',
              height: 'auto',
              borderRadius: '8px',
            }}
          />
        </div>
      )}
    </section>
  );
}