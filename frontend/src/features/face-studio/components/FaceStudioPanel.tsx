import { useEffect, useState } from 'react';

import BeautyControls from './BeautyControls';
import MakeupControls from './MakeupControls';
import FacePicker from './FacePicker';

import {
  defaultBeautySettings,
  hasBeautyChanges,
} from '../beauty/BeautySettings';

import {
  applySkinSmoothing,
  createBeautyCanvas,
} from '../beauty/SkinSmoothing';

import { applySkinBrightness } from '../beauty/SkinBrightness';

import {
  createDefaultMakeupSettings,
  hasMakeupChanges,
} from '../makeup/MakeupSettings';

import { applyLipstick } from '../makeup/Lipstick';
import { applyBlush } from '../makeup/Blush';
import { applyEyeshadow } from '../makeup/Eyeshadow';

import { detectFaces } from '../mediapipe/FaceDetector';

import type { BeautySettings } from '../beauty/BeautySettings';
import type { MakeupSettings } from '../makeup/MakeupSettings';
import type { FaceLandmarks } from '../beauty/SkinSmoothing';

interface FaceStudioPanelProps {
  imageUrl: string | null;
  onApply: (canvas: HTMLCanvasElement) => void | Promise<void>;
}

interface FaceEditSettings {
  beauty: BeautySettings;
  makeup: MakeupSettings;
}

type FaceSettings = Record<number, FaceEditSettings>;

function createDefaultFaceSettings(): FaceEditSettings {
  return {
    beauty: { ...defaultBeautySettings },
    makeup: createDefaultMakeupSettings(),
  };
}

function hasFaceChanges(settings: FaceEditSettings): boolean {
  return (
    hasBeautyChanges(settings.beauty) ||
    hasMakeupChanges(settings.makeup)
  );
}

function renderFaceEffects(
  source: HTMLCanvasElement,
  faces: readonly FaceLandmarks[],
  faceSettings: FaceSettings,
): HTMLCanvasElement {
  let result = source;

  faces.forEach((face, index) => {
    const settings = faceSettings[index];

    if (!settings) return;

    const { beauty, makeup } = settings;

    if (beauty.smoothing > 0) {
      result = applySkinSmoothing(
        result,
        [face],
        beauty.smoothing,
      );
    }

    if (beauty.brightness > 0) {
      result = applySkinBrightness(
        result,
        [face],
        beauty.brightness,
      );
    }

    if (makeup.lipstick.intensity > 0) {
      result = applyLipstick(
        result,
        [face],
        makeup.lipstick,
      );
    }

    if (makeup.blush.intensity > 0) {
      result = applyBlush(
        result,
        [face],
        makeup.blush,
      );
    }

    if (makeup.eyeshadow.intensity > 0) {
      result = applyEyeshadow(
        result,
        [face],
        makeup.eyeshadow,
      );
    }
  });

  return result;
}

export default function FaceStudioPanel(
  props: FaceStudioPanelProps,
) {
  return (
    <FaceStudio
      key={props.imageUrl}
      {...props}
    />
  );
}

function FaceStudio({
  imageUrl,
  onApply,
}: FaceStudioPanelProps) {
  const [source, setSource] =
    useState<HTMLCanvasElement | null>(null);

  const [preview, setPreview] =
    useState<HTMLCanvasElement | null>(null);

  const [faces, setFaces] =
    useState<FaceLandmarks[]>([]);

  const [selectedFaceIndex, setSelectedFaceIndex] =
    useState<number | null>(null);

  const [faceSettings, setFaceSettings] =
    useState<FaceSettings>({});

  const [activeTab, setActiveTab] =
    useState<'beauty' | 'makeup'>('beauty');

  const [loading, setLoading] =
    useState(Boolean(imageUrl));

  const [detecting, setDetecting] = useState(false);
  const [detected, setDetected] = useState(false);
  const [applying, setApplying] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [error, setError] = useState('');

  const selectedSettings =
    selectedFaceIndex !== null
      ? faceSettings[selectedFaceIndex] ??
        createDefaultFaceSettings()
      : createDefaultFaceSettings();

  const hasChanges = Object.values(faceSettings).some(
    hasFaceChanges,
  );

  useEffect(() => {
    if (!imageUrl) return;

    let active = true;

    const image = new Image();

    image.crossOrigin = 'anonymous';

    image.onload = () => {
      if (!active) return;

      try {
        const { canvas, context } = createBeautyCanvas(
          image.naturalWidth,
          image.naturalHeight,
        );

        context.drawImage(image, 0, 0);

        setSource(canvas);
        setPreview(canvas);
      } catch {
        setError('Không thể xử lý ảnh.');
      } finally {
        setLoading(false);
      }
    };

    image.onerror = () => {
      if (!active) return;

      setError('Không thể tải ảnh.');
      setLoading(false);
    };

    image.src = imageUrl;

    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
    };
  }, [imageUrl]);

  const handleDetectFaces = async () => {
    if (!source) return;

    setDetecting(true);
    setError('');

    try {
      const result = await detectFaces(source);
      const detectedFaces = result.slice(0, 5);

      const initialSettings: FaceSettings = {};

      detectedFaces.forEach((_, index) => {
        initialSettings[index] =
          createDefaultFaceSettings();
      });

      setFaces(detectedFaces);
      setFaceSettings(initialSettings);
      setDetected(true);
      setShowOriginal(false);

      setSelectedFaceIndex(
        detectedFaces.length === 1 ? 0 : null,
      );

      if (detectedFaces.length === 0) {
        setError('Không phát hiện được khuôn mặt.');
      }
    } catch {
      setError('Phát hiện khuôn mặt thất bại.');
    } finally {
      setDetecting(false);
    }
  };

  const handleSelectFace = (index: number) => {
    if (!faces[index]) return;

    setSelectedFaceIndex(index);
    setShowOriginal(false);
  };

  const handleBeautyChange = (
    settings: BeautySettings,
  ) => {
    if (selectedFaceIndex === null) return;

    const index = selectedFaceIndex;

    setFaceSettings((previous) => ({
      ...previous,
      [index]: {
        ...(previous[index] ?? createDefaultFaceSettings()),
        beauty: { ...settings },
      },
    }));

    setShowOriginal(false);
  };

  const handleMakeupChange = (
    settings: MakeupSettings,
  ) => {
    if (selectedFaceIndex === null) return;

    const index = selectedFaceIndex;

    setFaceSettings((previous) => ({
      ...previous,
      [index]: {
        ...(previous[index] ?? createDefaultFaceSettings()),
        makeup: settings,
      },
    }));

    setShowOriginal(false);
  };

  useEffect(() => {
    if (!source) return;

    const frameId = requestAnimationFrame(() => {
      try {
        const result = renderFaceEffects(
          source,
          faces,
          faceSettings,
        );

        setPreview(result);
      } catch {
        setError('Không thể hiển thị ảnh xem trước.');
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, [source, faces, faceSettings]);

  const handleResetFace = () => {
    if (selectedFaceIndex === null) return;

    const index = selectedFaceIndex;

    setFaceSettings((previous) => ({
      ...previous,
      [index]: createDefaultFaceSettings(),
    }));

    setShowOriginal(false);
    setError('');
  };

  const handleResetAll = () => {
    const resetSettings: FaceSettings = {};

    faces.forEach((_, index) => {
      resetSettings[index] =
        createDefaultFaceSettings();
    });

    setFaceSettings(resetSettings);
    setShowOriginal(false);
    setError('');
  };

  const handleApply = async () => {
    if (!source || !hasChanges) return;

    setApplying(true);
    setError('');

    try {
      const result = renderFaceEffects(
        source,
        faces,
        faceSettings,
      );

      await onApply(result);
    } catch {
      setError('Không thể áp dụng hiệu ứng.');
    } finally {
      setApplying(false);
    }
  };

  const busy = loading || detecting || applying;

  const controlsDisabled =
    busy || selectedFaceIndex === null;

  return (
    <section className="face-studio-panel">
      <h3>Face Studio</h3>

      {!imageUrl && (
        <p>Vui lòng chọn ảnh để bắt đầu.</p>
      )}

      {loading && <p>Đang tải ảnh...</p>}

      {source && imageUrl && !detected && (
        <img
          src={imageUrl}
          alt="Ảnh cần chỉnh sửa"
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            borderRadius: '8px',
          }}
        />
      )}

      <button
        type="button"
        disabled={!source || busy || faces.length > 0}
        onClick={() => void handleDetectFaces()}
      >
        {detecting
          ? 'Đang phát hiện khuôn mặt...'
          : 'Phát hiện khuôn mặt'}
      </button>

      {detected && source && (
        <FacePicker
          source={
            showOriginal ? source : preview ?? source
          }
          faces={faces}
          selectedFaceIndex={selectedFaceIndex}
          onSelectFace={handleSelectFace}
          disabled={busy}
        />
      )}

      {selectedFaceIndex !== null && (
        <h4>
          Đang chỉnh sửa khuôn mặt {selectedFaceIndex + 1}
        </h4>
      )}

      <div
        style={{
          display: 'flex',
          gap: '8px',
          margin: '12px 0',
        }}
      >
        <button
          type="button"
          aria-pressed={activeTab === 'beauty'}
          onClick={() => setActiveTab('beauty')}
          style={{
            fontWeight:
              activeTab === 'beauty' ? 'bold' : 'normal',
          }}
        >
          Làm đẹp
        </button>

        <button
          type="button"
          aria-pressed={activeTab === 'makeup'}
          onClick={() => setActiveTab('makeup')}
          style={{
            fontWeight:
              activeTab === 'makeup' ? 'bold' : 'normal',
          }}
        >
          Trang điểm
        </button>
      </div>

      {activeTab === 'beauty' && (
        <BeautyControls
          settings={selectedSettings.beauty}
          onChange={handleBeautyChange}
          disabled={controlsDisabled}
        />
      )}

      {activeTab === 'makeup' && (
        <MakeupControls
          settings={selectedSettings.makeup}
          onChange={handleMakeupChange}
          disabled={controlsDisabled}
        />
      )}

      <button
        type="button"
        disabled={
          controlsDisabled ||
          !hasFaceChanges(selectedSettings)
        }
        onClick={handleResetFace}
      >
        Đặt lại khuôn mặt đang chọn
      </button>

      <button
        type="button"
        disabled={busy || !hasChanges}
        onClick={handleResetAll}
      >
        Đặt lại tất cả khuôn mặt
      </button>

      <button
        type="button"
        disabled={busy || !hasChanges}
        onClick={() =>
          setShowOriginal((previous) => !previous)
        }
      >
        {showOriginal
          ? 'Xem ảnh đã chỉnh sửa'
          : 'Xem ảnh gốc'}
      </button>

      <button
        type="button"
        disabled={busy || !hasChanges}
        onClick={() => void handleApply()}
      >
        {applying ? 'Đang áp dụng...' : 'Áp dụng'}
      </button>

      {error && (
        <p style={{ color: 'red' }} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}