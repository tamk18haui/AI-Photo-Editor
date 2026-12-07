import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import '../creative.css';

export interface UploadedImage {
  name: string;
  src: string;
  width: number;
  height: number;
}

interface ImageToolProps {
  onAddImage: (image: UploadedImage) => void;
}

const MAX_BYTES = 20 * 1024 * 1024;

const allowedTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export default function ImageTool({
  onAddImage,
}: ImageToolProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file) return;

    setError('');

    if (!allowedTypes.includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh JPG, PNG và WebP.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setError('Dung lượng ảnh không được vượt quá 20MB.');
      return;
    }

    setLoading(true);

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('Không thể đọc ảnh.');
        setLoading(false);
        return;
      }

      const src = reader.result;
      const image = new Image();

      image.onload = () => {
        onAddImage({
          name: file.name,
          src,
          width: image.naturalWidth,
          height: image.naturalHeight,
        });

        setLoading(false);
      };

      image.onerror = () => {
        setError('Không thể mở ảnh đã chọn.');
        setLoading(false);
      };

      image.src = src;
    };

    reader.onerror = () => {
      setError('Không thể đọc file ảnh.');
      setLoading(false);
    };

    reader.readAsDataURL(file);
  };

  return (
    <div className="image-tool">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={handleFileChange}
      />

      <button
        type="button"
        className="creative-upload-button"
        disabled={loading}
        onClick={() => inputRef.current?.click()}
      >
        <ImagePlus size={22} />

        {loading
          ? 'Đang tải ảnh...'
          : 'Chọn ảnh từ thiết bị'}
      </button>

      {error && (
        <p className="creative-upload-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}