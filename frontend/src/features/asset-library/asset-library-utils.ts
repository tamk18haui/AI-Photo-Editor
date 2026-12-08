import type { Asset, AssetType } from './services/assetService';

export type AssetFilter = 'ALL' | AssetType;

export type AssetSort =
  | 'newest'
  | 'oldest'
  | 'name-asc'
  | 'name-desc'
  | 'size-desc'
  | 'size-asc';

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  ORIGINAL: 'Ảnh gốc',
  IMAGE: 'Ảnh tải lên',
  MASK: 'Mặt nạ',
  STICKER: 'Sticker',
  AI_OUTPUT: 'Ảnh AI',
  THUMBNAIL: 'Ảnh thu nhỏ',
  EXPORT: 'Ảnh xuất'
};

export const LIBRARY_ASSET_TYPES: AssetType[] = [
  'ORIGINAL',
  'IMAGE',
  'STICKER',
  'AI_OUTPUT'
];

export function getAssetName(asset: Asset): string {
  return asset.originalFileName?.trim() || `Ảnh #${asset.assetId}`;
}

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDimensions(asset: Asset): string {
  if (!asset.width || !asset.height) {
    return 'Chưa xác định';
  }

  return `${asset.width} × ${asset.height} px`;
}

export function formatAssetDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Chưa xác định';
  }

  return date.toLocaleString('vi-VN');
}

function getAssetTime(asset: Asset): number {
  const time = new Date(asset.createdAt).getTime();

  return Number.isFinite(time) ? time : 0;
}

export function filterAndSortAssets(
  assets: Asset[],
  query: string,
  filter: AssetFilter,
  sort: AssetSort
): Asset[] {
  const keyword = normalizeSearch(query);

  const result = assets.filter(asset => {
    if (!LIBRARY_ASSET_TYPES.includes(asset.assetType)) {
      return false;
    }

    const matchesType =
      filter === 'ALL' || asset.assetType === filter;

    const matchesQuery =
      normalizeSearch(getAssetName(asset)).includes(keyword);

    return matchesType && matchesQuery;
  });

  return result.sort((a, b) => {
    switch (sort) {
      case 'oldest':
        return getAssetTime(a) - getAssetTime(b);

      case 'name-asc':
        return getAssetName(a).localeCompare(
          getAssetName(b),
          'vi'
        );

      case 'name-desc':
        return getAssetName(b).localeCompare(
          getAssetName(a),
          'vi'
        );

      case 'size-desc':
        return b.fileSize - a.fileSize;

      case 'size-asc':
        return a.fileSize - b.fileSize;

      case 'newest':
      default:
        return getAssetTime(b) - getAssetTime(a);
    }
  });
}