import { cropGeometry, type CropSettings } from '../../../../layouts/crop-geometry';
import { drawMask, type MaskData } from './mask-geometry';

type Photo = CropSettings & {
    x: number;
    y: number;
    width: number;
};

export async function exportSourceMaskPng(
    mask: MaskData,
    photo: Photo,
    imageWidth: number,
    imageHeight: number,
    aspect: number,
    isBase: boolean
): Promise<Blob> {
    const rotation = photo.rotation ?? 0;

    if (
        ![
            imageWidth,
            imageHeight,
            aspect,
            rotation,
            photo.x,
            photo.y,
            photo.width
        ].every(Number.isFinite)
    ) {
        throw new Error('Thông số ảnh không hợp lệ.');
    }

    if (
        !Number.isInteger(imageWidth) ||
        !Number.isInteger(imageHeight) ||
        imageWidth <= 0 ||
        imageHeight <= 0 ||
        aspect <= 0 ||
        photo.width <= 0 ||
        imageWidth * imageHeight > 80_000_000
    ) {
        throw new Error('Kích thước ảnh nguồn không hợp lệ.');
    }

    const geometry = isBase
        ? cropGeometry(imageWidth, imageHeight, aspect, 1, photo)
        : null;

    const drawWidth =
        geometry?.drawWidth ?? photo.width / 100 * aspect;

    const drawHeight =
        geometry?.drawHeight ?? drawWidth * imageHeight / imageWidth;

    const offsetX = geometry?.offsetX ?? 0;
    const offsetY = geometry?.offsetY ?? 0;

    const centerX = geometry
        ? aspect / 2
        : photo.x / 100 * aspect + drawWidth / 2;

    const centerY = geometry
        ? .5
        : photo.y / 100 + drawHeight / 2;

    if (
        ![
            drawWidth,
            drawHeight,
            offsetX,
            offsetY,
            centerX,
            centerY
        ].every(Number.isFinite) ||
        drawWidth <= 0 ||
        drawHeight <= 0
    ) {
        throw new Error('Hình học của layer không hợp lệ.');
    }

    const scale = Math.min(
        Math.max(
            imageWidth / drawWidth,
            imageHeight / drawHeight
        ),
        Math.sqrt(16_000_000 / aspect),
        8192 / aspect,
        8192
    );

    const composition = document.createElement('canvas');

    composition.width = Math.max(1, Math.floor(aspect * scale));
    composition.height = Math.max(1, Math.floor(scale));

    drawMask(composition, mask, '#ffffff');

    const canvas = document.createElement('canvas');

    canvas.width = imageWidth;
    canvas.height = imageHeight;

    const ctx = canvas.getContext('2d');

    if (!ctx) {
        throw new Error('Không thể tạo mặt nạ ảnh nguồn.');
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, imageWidth, imageHeight);

    ctx.save();

    ctx.translate(imageWidth / 2, imageHeight / 2);

    ctx.scale(
        imageWidth / drawWidth,
        imageHeight / drawHeight
    );

    ctx.translate(-offsetX, -offsetY);
    ctx.scale(photo.flipped ? -1 : 1, 1);
    ctx.rotate(-rotation * Math.PI / 180);
    ctx.translate(-centerX, -centerY);

    ctx.scale(
        aspect / composition.width,
        1 / composition.height
    );

    ctx.drawImage(composition, 0, 0);

    ctx.restore();

    composition.width = 0;
    composition.height = 0;

    let hasSelectedPixels = false;

    for (
        let y = 0;
        y < imageHeight && !hasSelectedPixels;
        y += 64
    ) {
        const pixels = ctx.getImageData(
            0,
            y,
            imageWidth,
            Math.min(64, imageHeight - y)
        ).data;

        for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] >= 128) {
                hasSelectedPixels = true;
                break;
            }
        }
    }

    if (!hasSelectedPixels) {
        throw new Error('Mặt nạ không có vùng chọn trên ảnh nguồn.');
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => {
            if (result) {
                resolve(result);
            } else {
                reject(new Error('Không thể xuất Mask PNG.'));
            }
        }, 'image/png');
    });

    if (blob.size > 20 * 1024 * 1024) {
        throw new Error('Mask PNG vượt quá giới hạn 20 MiB.');
    }

    return blob;
}