import { useEffect, useRef, useState } from 'react';
import {
  X,
  ImagePlus,
  ImageOff
} from 'lucide-react';

import type { Asset } from '../services/assetService';

import {
  ASSET_TYPE_LABELS,
  getAssetName,
  formatDimensions,
  formatFileSize,
  formatAssetDate
} from '../asset-library-utils';

interface AssetPreviewProps {
  asset: Asset;
  disabled: boolean;
  onClose: () => void;
  onAdd: (asset: Asset) => void;
}

export default function AssetPreview({
  asset,
  disabled,
  onClose,
  onAdd
}: AssetPreviewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="n2-asset-preview-dialog"
      aria-labelledby="n2-asset-preview-title"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="n2-asset-preview-content">
        <header className="n2-asset-preview-header">
          <div>
            <h2 id="n2-asset-preview-title">
              Xem trước ảnh
            </h2>

            <small>
              {getAssetName(asset)}
            </small>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Đóng"
            aria-label="Đóng xem trước"
          >
            <X size={21} />
          </button>
        </header>

        <div className="n2-asset-preview-image">
          {imageError ? (
            <div className="n2-asset-empty">
              <ImageOff size={40} />
              <p>Không thể hiển thị ảnh.</p>
            </div>
          ) : (
            <img
              src={asset.url}
              alt={getAssetName(asset)}
              onError={() => setImageError(true)}
            />
          )}
        </div>

        <div className="n2-asset-preview-details">
          <h3>Thông tin ảnh</h3>

          <dl>
            <dt>Tên tệp</dt>
            <dd>{getAssetName(asset)}</dd>

            <dt>Mã ảnh</dt>
            <dd>#{asset.assetId}</dd>

            <dt>Loại ảnh</dt>
            <dd>
              {ASSET_TYPE_LABELS[asset.assetType]}
            </dd>

            <dt>Kích thước</dt>
            <dd>{formatDimensions(asset)}</dd>

            <dt>Dung lượng</dt>
            <dd>{formatFileSize(asset.fileSize)}</dd>

            <dt>Định dạng</dt>
            <dd>{asset.mimeType || 'Chưa xác định'}</dd>

            <dt>Ngày tạo</dt>
            <dd>{formatAssetDate(asset.createdAt)}</dd>
          </dl>
        </div>

        <footer className="n2-asset-preview-actions">
          <button
            type="button"
            onClick={onClose}
          >
            Đóng
          </button>

          <button
            type="button"
            className="n2-asset-preview-add"
            disabled={disabled || imageError}
            onClick={() => onAdd(asset)}
          >
            <ImagePlus size={18} />
            Chèn vào Canvas
          </button>
        </footer>
      </div>
    </dialog>
  );
}