import { useEffect, useState } from 'react';
import AssetCard from './AssetCard';

import {
  getProjectAssets,
  uploadProjectAsset,
  deleteProjectAsset,
} from '../services/assetService';

import type { Asset } from '../services/assetService';

interface AssetLibraryPanelProps {
  projectId: number;
  onSelectAsset: (asset: Asset) => void;
}

export default function AssetLibraryPanel(props: AssetLibraryPanelProps) {
  return <AssetLibrary key={props.projectId} {...props} />;
}

function AssetLibrary({
  projectId,
  onSelectAsset,
}: AssetLibraryPanelProps) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selectedAssetId, setSelectedAssetId] =
    useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadAssets = async () => {
      try {
        const data = await getProjectAssets(projectId);

        if (active) {
          setAssets(data);
        }
      } catch {
        if (active) {
          setError('Không thể tải danh sách ảnh.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadAssets();

    return () => {
      active = false;
    };
  }, [projectId]);

  const handleUpload = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh JPG, PNG và WebP.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('Dung lượng ảnh không được vượt quá 20MB.');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const newAsset = await uploadProjectAsset(
        projectId,
        file,
        'IMAGE'
      );

      setAssets((previous) => [newAsset, ...previous]);
    } catch {
      setError('Upload ảnh thất bại.');
    } finally {
      setUploading(false);
    }
  };

  const handleSelect = (asset: Asset) => {
    setSelectedAssetId(asset.assetId);
    onSelectAsset(asset);
  };

  const handleDelete = async (assetId: number) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa ảnh này không?')) {
      return;
    }

    setDeleting(true);
    setError('');

    try {
      await deleteProjectAsset(projectId, assetId);

      setAssets((previous) =>
        previous.filter((asset) => asset.assetId !== assetId)
      );

      if (selectedAssetId === assetId) {
        setSelectedAssetId(null);
      }
    } catch {
      setError('Không thể xóa ảnh.');
    } finally {
      setDeleting(false);
    }
  };

  const busy = loading || uploading || deleting;

  return (
    <section className="asset-library-panel">
      <h3>Thư viện ảnh</h3>

      <label htmlFor="asset-upload">Tải ảnh lên</label>

      <input
        id="asset-upload"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';

          if (file) {
            void handleUpload(file);
          }
        }}
      />

      {loading && <p>Đang tải thư viện ảnh...</p>}

      {uploading && <p>Đang tải ảnh lên...</p>}

      {deleting && <p>Đang xóa ảnh...</p>}

      {error && (
        <p style={{ color: 'red' }} role="alert">
          {error}
        </p>
      )}

      {!loading && !error && assets.length === 0 && (
        <p>Thư viện chưa có ảnh.</p>
      )}

      <p>Số lượng ảnh: {assets.length}</p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '10px',
        }}
      >
        {assets.map((asset) => (
          <AssetCard
            key={asset.assetId}
            name={asset.originalFileName || `Ảnh ${asset.assetId}`}
            imageUrl={asset.url}
            selected={selectedAssetId === asset.assetId}
            onSelect={() => handleSelect(asset)}
            onDelete={
              busy
                ? undefined
                : () => void handleDelete(asset.assetId)
            }
          />
        ))}
      </div>
    </section>
  );
}