import { cropGeometry, type CropSettings } from './crop-geometry';
import type { FaceData } from '../services/n4LocalAiApi';
import type { FaceSelectionBox, FaceSelectionPoint } from './FaceSelectionOverlay';

type Photo = CropSettings & {
    x: number;
    y: number;
    width: number;
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function createFaceSelectionBoxes(
    faces: FaceData[],
    photo: Photo,
    imageWidth: number,
    imageHeight: number,
    aspect: number,
    isBase: boolean
): FaceSelectionBox[] {
    const rotation = photo.rotation ?? 0;

    if (![imageWidth, imageHeight, aspect, rotation, photo.x, photo.y, photo.width].every(Number.isFinite)) return [];
    if (imageWidth <= 0 || imageHeight <= 0 || aspect <= 0 || photo.width <= 0) return [];

    const angle = rotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const flip = photo.flipped ? -1 : 1;

    const geometry = isBase
        ? cropGeometry(imageWidth, imageHeight, aspect, 1, photo)
        : null;

    const drawWidth = geometry?.drawWidth ?? photo.width / 100 * aspect;
    const drawHeight = geometry?.drawHeight ?? drawWidth * imageHeight / imageWidth;

    const centerX = geometry ? aspect / 2 : photo.x / 100 * aspect + drawWidth / 2;
    const centerY = geometry ? .5 : photo.y / 100 + drawHeight / 2;

    const mapPoint = (point: FaceSelectionPoint): FaceSelectionPoint => {
        const x = ((point.x - .5) * drawWidth + (geometry?.offsetX ?? 0)) * flip;
        const y = (point.y - .5) * drawHeight + (geometry?.offsetY ?? 0);

        return {
            x: (centerX + x * cos - y * sin) / aspect,
            y: centerY + x * sin + y * cos
        };
    };

    return faces.slice(0, 5).flatMap(face => {
        const b = face.boundingBox;

        if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return [];
        if (b.width <= 0 || b.height <= 0) return [];

        const left = clamp(b.x);
        const top = clamp(b.y);
        const right = clamp(b.x + b.width);
        const bottom = clamp(b.y + b.height);

        if (right <= left || bottom <= top) return [];

        const corners = [
            { x: left, y: top },
            { x: right, y: top },
            { x: right, y: bottom },
            { x: left, y: bottom }
        ].map(mapPoint);

        if (!corners.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))) return [];

        const minX = Math.min(...corners.map(p => p.x));
        const maxX = Math.max(...corners.map(p => p.x));
        const minY = Math.min(...corners.map(p => p.y));
        const maxY = Math.max(...corners.map(p => p.y));

        if (maxX <= 0 || minX >= 1 || maxY <= 0 || minY >= 1) return [];

        return [{
            faceIndex: face.faceIndex,
            corners
        }];
    });
}