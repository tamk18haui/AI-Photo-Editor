import { useState } from 'react';

type AssetCardProps = {
  name: string;
  imageUrl: string;
  selected?: boolean;
  onSelect?: () => void;
  onDelete?: () => void;
};

export default function AssetCard({
  name,
  imageUrl,
  selected = false,
  onSelect,
  onDelete,
}: AssetCardProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <div
      style={{
        border: selected ? '2px solid #2563eb' : '1px solid #ddd',
        borderRadius: '8px',
        padding: '8px',
      }}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        disabled={!onSelect}
        style={{
          width: '100%',
          padding: 0,
          border: 'none',
          background: 'transparent',
          color: 'inherit',
          cursor: 'pointer',
        }}
      >
        {failedUrl === imageUrl ? (
          <div
            style={{
              height: '140px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            Không tải được ảnh
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={name}
            loading="lazy"
            onError={() => setFailedUrl(imageUrl)}
            style={{
              width: '100%',
              height: '140px',
              objectFit: 'cover',
              borderRadius: '4px',
            }}
          />
        )}

        <span
          title={name}
          style={{
            display: 'block',
            margin: '8px 0',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {name}
        </span>
      </button>

      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Xóa ảnh ${name}`}
        >
          Xóa ảnh
        </button>
      )}
    </div>
  );
}