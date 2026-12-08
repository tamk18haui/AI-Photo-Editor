import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Search,
  RefreshCw,
  Upload,
  ImagePlus,
  ImageOff,
  Eye
} from 'lucide-react';

import AssetPreview from './AssetPreview';

import {
  getProjectAssets,
  uploadProjectAsset,
  type Asset
} from '../services/assetService';

import {
  ASSET_TYPE_LABELS,
  LIBRARY_ASSET_TYPES,
  getAssetName,
  formatFileSize,
  formatDimensions,
  filterAndSortAssets
} from '../asset-library-utils';

import type {
  AssetFilter,
  AssetSort
} from '../asset-library-utils';

import '../asset-library.css';

interface AssetLibraryProps {
  projectId: number;
  disabled: boolean;
  onAdd: (asset: Asset) => void;
}

export default function AssetLibrary(props: AssetLibraryProps) {
  return <ProjectAssetLibrary key={props.projectId} {...props} />;
}

function ProjectAssetLibrary({
  projectId,
  disabled,
  onAdd
}: AssetLibraryProps) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AssetFilter>('ALL');
  const [sort, setSort] = useState<AssetSort>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadLock = useRef(false);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadMessage, setUploadMessage] = useState('');

  const [previewAsset, setPreviewAsset] =
    useState<Asset | null>(null);

  useEffect(() => {
    let live = true;

    setLoading(true);
    setError('');

    getProjectAssets(projectId)
      .then(data => {
        if (live) {
          setAssets(
            data.filter(asset =>
              asset.projectId === projectId &&
              LIBRARY_ASSET_TYPES.includes(asset.assetType)
            )
          );
        }
      })
      .catch(() => {
        if (live) {
          setError('Không tải được thư viện ảnh.');
        }
      })
      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [projectId, revision]);

  const filteredAssets = useMemo(() => {
    return filterAndSortAssets(
      assets,
      query,
      filter,
      sort
    );
  }, [assets, query, filter, sort]);

  const refresh = () => {
    setLoading(true);
    setError('');
    setRevision(current => current + 1);
  };

  const resetFilters = () => {
    setQuery('');
    setFilter('ALL');
    setSort('newest');
  };

  const handleUpload = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file || disabled || uploadLock.current) return;

    setUploadError('');
    setUploadMessage('');

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      setUploadError('Chỉ hỗ trợ ảnh JPG, PNG và WebP.');
      return;
    }

    if (file.size === 0) {
      setUploadError('Tệp ảnh không có dữ liệu.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setUploadError('Dung lượng ảnh không được vượt quá 20MB.');
      return;
    }

    uploadLock.current = true;
    setUploading(true);

    try {
      await uploadProjectAsset(
        projectId,
        file,
        'IMAGE'
      );

      setUploadMessage('Đã tải ảnh lên thư viện.');

      resetFilters();
      refresh();
    } catch (error) {
      console.error('Upload asset failed', error);

      setUploadError(
        'Không thể tải ảnh lên. Vui lòng thử lại.'
      );
    } finally {
      uploadLock.current = false;
      setUploading(false);
    }
  };

  const openFilePicker = () => {
    if (disabled || uploading) return;

    fileInputRef.current?.click();
  };

  const handleAdd = (asset: Asset) => {
    if (
      disabled ||
      uploading ||
      loading ||
      asset.projectId !== projectId
    ) return;

    onAdd(asset);
  };

  return (
    <div className="n2-asset-library">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={handleUpload}
      />

      <div className="n2-asset-header">
        <h3>Thư viện ảnh dự án</h3>
        <span>{assets.length} ảnh</span>
      </div>

      <div className="n2-asset-actions">
        <button
          type="button"
          className="n2-asset-upload"
          disabled={disabled || uploading}
          onClick={openFilePicker}
        >
          {uploading ? (
            <RefreshCw
              size={17}
              className="n2-asset-spinning"
            />
          ) : (
            <Upload size={17} />
          )}

          {uploading
            ? 'Đang tải ảnh...'
            : 'Tải ảnh lên'}
        </button>

        <button
          type="button"
          disabled={loading || disabled || uploading}
          onClick={refresh}
          title="Làm mới thư viện"
          aria-label="Làm mới thư viện"
        >
          <RefreshCw
            size={17}
            className={loading ? 'n2-asset-spinning' : ''}
          />
        </button>
      </div>

      {uploadError && (
        <p className="n2-asset-upload-error" role="alert">
          {uploadError}
        </p>
      )}

      {uploadMessage && (
        <p className="n2-asset-upload-success" role="status">
          {uploadMessage}
        </p>
      )}

      <div className="n2-asset-search">
        <Search size={17} />

        <input
          type="search"
          placeholder="Tìm kiếm ảnh..."
          aria-label="Tìm kiếm ảnh"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      <div className="n2-asset-filters">
        <label>
          Loại ảnh

          <select
            value={filter}
            onChange={e =>
              setFilter(e.target.value as AssetFilter)
            }
          >
            <option value="ALL">Tất cả</option>

            {LIBRARY_ASSET_TYPES.map(type => (
              <option key={type} value={type}>
                {ASSET_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>

        <label>
          Sắp xếp

          <select
            value={sort}
            onChange={e =>
              setSort(e.target.value as AssetSort)
            }
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="name-asc">Tên A - Z</option>
            <option value="name-desc">Tên Z - A</option>
            <option value="size-desc">Dung lượng giảm</option>
            <option value="size-asc">Dung lượng tăng</option>
          </select>
        </label>
      </div>

      <div className="n2-asset-result">
        <span>
          Hiển thị {filteredAssets.length}/{assets.length} ảnh
        </span>

        <button
          type="button"
          onClick={resetFilters}
        >
          Đặt lại
        </button>
      </div>

      {loading && (
        <div className="n2-asset-empty" role="status">
          <RefreshCw
            size={28}
            className="n2-asset-spinning"
          />

          <p>Đang tải thư viện...</p>
        </div>
      )}

      {!loading && error && (
        <div className="n2-asset-error" role="alert">
          <ImageOff size={28} />

          <p>{error}</p>

          <button
            type="button"
            disabled={disabled || uploading}
            onClick={refresh}
          >
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="n2-asset-grid">
          {filteredAssets.map(asset => (
            <article
              key={asset.assetId}
              className="n2-asset-card"
            >
              <button
                type="button"
                className="n2-asset-thumbnail"
                title={`Xem trước ${getAssetName(asset)}`}
                aria-label={`Xem trước ${getAssetName(asset)}`}
                onClick={() => setPreviewAsset(asset)}
              >
                <img
                  src={asset.url}
                  alt={getAssetName(asset)}
                  loading="lazy"
                />

                <span className="n2-asset-type">
                  {ASSET_TYPE_LABELS[asset.assetType]}
                </span>

                <span className="n2-asset-preview-icon">
                  <Eye size={18} />
                </span>
              </button>

              <div className="n2-asset-info">
                <strong title={getAssetName(asset)}>
                  {getAssetName(asset)}
                </strong>

                <small>
                  {formatDimensions(asset)}
                </small>

                <small>
                  {formatFileSize(asset.fileSize)}
                </small>
              </div>

              <button
                type="button"
                className="n2-asset-add"
                disabled={disabled || uploading}
                onClick={() => handleAdd(asset)}
              >
                <ImagePlus size={15} />
                Chèn ảnh
              </button>
            </article>
          ))}
        </div>
      )}

      {!loading && !error && !filteredAssets.length && (
        <div className="n2-asset-empty">
          <ImageOff size={36} />

          <strong>
            {assets.length
              ? 'Không tìm thấy ảnh'
              : 'Thư viện chưa có ảnh'}
          </strong>

          <p>
            {assets.length
              ? 'Hãy thử thay đổi bộ lọc hoặc từ khóa.'
              : 'Tải ảnh lên để bắt đầu sử dụng.'}
          </p>

          <button
            type="button"
            disabled={
              !assets.length && (disabled || uploading)
            }
            onClick={
              assets.length
                ? resetFilters
                : openFilePicker
            }
          >
            {assets.length
              ? 'Xóa bộ lọc'
              : 'Tải ảnh lên'}
          </button>
        </div>
      )}

      <p className="n2-asset-hint">
        Ảnh trong thư viện có thể được sử dụng lại
        mà không cần tải lên máy chủ lần nữa.
      </p>

      {previewAsset && previewAsset.projectId === projectId && (
        <AssetPreview
          key={previewAsset.assetId}
          asset={previewAsset}
          disabled={disabled || uploading || loading}
          onClose={() => setPreviewAsset(null)}
          onAdd={asset => {
            handleAdd(asset);
            setPreviewAsset(null);
          }}
        />
      )}
    </div>
  );
}