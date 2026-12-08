import { apiClient } from '../../../services/apiClient';
import { assetApi } from '../../../services/assetApi';

export type AssetType =
  | 'ORIGINAL'
  | 'IMAGE'
  | 'MASK'
  | 'STICKER'
  | 'AI_OUTPUT'
  | 'THUMBNAIL'
  | 'EXPORT';

export interface Asset {
  assetId: number;
  projectId: number;
  url: string;
  assetType: AssetType;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  originalFileName?: string | null;
  width?: number | null;
  height?: number | null;
}

export async function getProjectAssets(
  projectId: number,
  assetType?: AssetType
): Promise<Asset[]> {
  const response = await apiClient.get<Asset[]>(
    `/projects/${projectId}/assets`,
    {
      params: assetType ? { assetType } : undefined
    }
  );

  return response.data;
}

export async function uploadProjectAsset(
  projectId: number,
  file: File,
  assetType: AssetType = 'IMAGE'
): Promise<Asset> {
  return assetApi.upload(projectId, file, assetType);
}

export async function getProjectAsset(
  projectId: number,
  assetId: number
): Promise<Asset> {
  return assetApi.get(projectId, assetId);
}