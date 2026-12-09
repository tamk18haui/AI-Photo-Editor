import { FaceFeatureIcon } from '../components/FaceFeatureIcon';
import { useEffect, useRef, useState } from 'react';
import { n4LocalAiApi, type FaceData } from '../services/n4LocalAiApi';
import { assetApi, type AssetResponse } from '../services/assetApi';
import { warpSourceX } from './creative-geometry';
import './face-reshape.css';

type Preview = { assetId: number; url: string };
type Props = {
    projectId: number;
    assetId: number;
    sourceUrl: string;
    disabled: boolean;
    onPreview: (preview: Preview | null) => void;
    compare: boolean;
    onCompareChange: (value: boolean) => void;
    onApply: (asset: AssetResponse, sourceId: number) => void;
};
type Detection = { image: HTMLImageElement; faces: FaceData[] };
type PreviewResult = { key: string; url: string };

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Không đọc được ảnh nguồn.'));
        image.src = url;
    });
}

function validFace(face: FaceData): boolean {
    const b = face?.boundingBox;
    if (!b || !Number.isSafeInteger(face.faceIndex) || face.faceIndex < 0) return false;
    return [b.x, b.y, b.width, b.height].every(Number.isFinite)
        && b.width > 0 && b.height > 0 && b.width <= 1 && b.height <= 1
        && b.x >= 0 && b.y >= 0 && b.x < 1 && b.y < 1
        && b.x + b.width <= 1.1 && b.y + b.height <= 1.1;
}

function errorMessage(error: unknown, fallback: string): string {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 503) return 'AI Runner chưa sẵn sàng. Vui lòng thử lại.';
    if (status === 401 || status === 403) return 'Không có quyền xử lý ảnh này.';
    return error instanceof Error ? error.message : fallback;
}

async function renderReshape(image: HTMLImageElement, face: FaceData, strength: number, preview: boolean): Promise<Blob> {
    const scale = preview ? Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight)) : 1;
    const w = Math.max(1, Math.round(image.naturalWidth * scale));
    const h = Math.max(1, Math.round(image.naturalHeight * scale));
    if (w * h > 24_000_000) throw new Error('Ảnh quá 24 megapixel. Hãy giảm kích thước trước.');

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    try {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas không khả dụng.');
        ctx.drawImage(image, 0, 0, w, h);
        const original = ctx.getImageData(0, 0, w, h);
        const output = ctx.createImageData(w, h);
        output.data.set(original.data);
        const b = face.boundingBox;
        const left = Math.max(0, Math.floor((b.x - b.width * .3) * w));
        const right = Math.min(w, Math.ceil((b.x + b.width * 1.3) * w));
        const top = Math.max(0, Math.floor((b.y - b.height * .07) * h));
        const bottom = Math.min(h, Math.ceil((b.y + b.height * 1.23) * h));
        const amount = Math.max(0, Math.min(100, strength)) / 100 * .38;

        for (let y = top; y < bottom; y++) {
            for (let x = left; x < right; x++) {
                const sourceX = warpSourceX(x / w, y / h, b, amount) * w;
                const sx = Number.isFinite(sourceX) ? Math.max(0, Math.min(w - 1, sourceX)) : x;
                const lo = Math.floor(sx), hi = Math.min(w - 1, lo + 1), t = sx - lo;
                for (let k = 0; k < 4; k++) {
                    output.data[(y * w + x) * 4 + k] = original.data[(y * w + lo) * 4 + k] * (1 - t) + original.data[(y * w + hi) * 4 + k] * t;
                }
            }
        }

        ctx.putImageData(output, 0, 0);
        return await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Không kết xuất được ảnh.')), 'image/png');
        });
    } finally {
        canvas.width = canvas.height = 0;
    }
}

export default function FaceReshape(props: Props) {
    return <FaceReshapePanel key={JSON.stringify([props.projectId, props.assetId, props.sourceUrl])} {...props} />;
}

function FaceReshapePanel({ projectId, assetId, sourceUrl, disabled, onPreview, onApply, compare, onCompareChange: setCompare }: Props) {
    const [detection, setDetection] = useState<Detection | null>(null);
    const [detecting, setDetecting] = useState(false);
    const [revision, setRevision] = useState(0);
    const [idx, setIdx] = useState(0);
    const [strength, setStrength] = useState(0);

    const [preview, setPreview] = useState<PreviewResult | null>(null);
    const [rendering, setRendering] = useState(false);
    const [previewRevision, setPreviewRevision] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const mounted = useRef(false);
    const applyLock = useRef(false);
    const disabledRef = useRef(disabled);
    disabledRef.current = disabled;

    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    useEffect(() => {
        let cancelled = false;
        setDetecting(true);
        setDetection(null);
        setError('');
        void Promise.all([loadImage(sourceUrl), n4LocalAiApi.detectFaces({ projectId, assetId })])
            .then(([image, result]) => {
                if (cancelled) return;
                if (result.assetId !== assetId || result.projectId !== projectId || !Array.isArray(result.faces)) {
                    throw new Error('Phản hồi nhận diện không hợp lệ.');
                }
                const seen = new Set<number>();
                const faces = result.faces.filter(face => {
                    if (!validFace(face) || seen.has(face.faceIndex)) return false;
                    seen.add(face.faceIndex);
                    return true;
                });
                setDetection({ image, faces });
                setIdx(0);
                if (!faces.length) setError('Không tìm thấy khuôn mặt phù hợp.');
            })
            .catch(e => { if (!cancelled) setError(errorMessage(e, 'Nhận diện thất bại.')); })
            .finally(() => { if (!cancelled) setDetecting(false); });
        return () => { cancelled = true; };
    }, [projectId, assetId, sourceUrl, revision]);

    const face = detection?.faces[idx];
    const previewKey = detection && face && strength > 0 && !detecting
        ? `${revision}:${face.faceIndex}:${strength}:${previewRevision}` : '';
    const previewReady = !!previewKey && preview?.key === previewKey && !rendering;

    useEffect(() => {
        if (!detection || !face || !previewKey) {
            setPreview(null);
            setRendering(false);
            return;
        }
        let cancelled = false;
        let objectUrl: string | null = null;
        setPreview(null);
        setRendering(true);
        setError('');
        const timer = window.setTimeout(() => {
            void renderReshape(detection.image, face, strength, true)
                .then(blob => {
                    if (cancelled) return;
                    objectUrl = URL.createObjectURL(blob);
                    setPreview({ key: previewKey, url: objectUrl });
                })
                .catch(e => { if (!cancelled) setError(errorMessage(e, 'Không tạo được ảnh xem trước.')); })
                .finally(() => { if (!cancelled) setRendering(false); });
        }, 120);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [detection, face, strength, previewKey]);

    useEffect(() => {
        onPreview(!disabled && previewReady && preview ? { assetId, url: preview.url } : null);
        return () => onPreview(null);
    }, [disabled, previewReady, preview, assetId, onPreview]);

    const blocked = disabled || busy || detecting || !face;

    function reset() {
        if (disabled || applyLock.current) return;
        setStrength(0);
        setCompare(false);
        setPreview(null);
        setError('');
    }

    function retryDetection() {
        if (disabled || detecting || applyLock.current) return;
        reset();
        setDetection(null);
        setIdx(0);
        setDetecting(true);
        setRevision(value => value + 1);
    }

    async function apply() {
        if (blocked || !previewReady || !detection || !face || applyLock.current) return;
        applyLock.current = true;
        setBusy(true);
        setError('');
        try {
            const blob = await renderReshape(detection.image, face, strength, false);
            if (!mounted.current || disabledRef.current) return;
            if (blob.size > 20 * 1024 * 1024) throw new Error('Ảnh vượt 20 MB. Hãy giảm kích thước ảnh trước.');
            const file = new File([blob], 'face-reshape.png', { type: 'image/png' });
            const asset = await assetApi.upload(projectId, file, 'IMAGE');
            if (!mounted.current) return;
            if (asset.projectId !== projectId) throw new Error('Ảnh kết quả không thuộc Project hiện tại.');
            if (disabledRef.current) throw new Error('Ảnh đã lưu vào thư viện nhưng Layer chưa sẵn sàng để áp dụng.');
            onApply(asset, assetId);
            setStrength(0);
            setCompare(false);
            setPreview(null);
            onPreview(null);
        } catch (e) {
            if (mounted.current) setError(errorMessage(e, 'Chưa áp dụng được chỉnh thon mặt.'));
        } finally {
            applyLock.current = false;
            if (mounted.current) setBusy(false);
        }
    }

    const faces = detection?.faces ?? [];

    return (
        <div className="lv3-settings n5-tool n2-reshape-panel">
            <h3 className="ux-face-title"><FaceFeatureIcon name="contour" /> Chỉnh thon khuôn mặt</h3>
            <p>Điều chỉnh độ thon trên ảnh đã chọn. Ảnh gốc vẫn được giữ.</p>
            <div className="n2-reshape-status" role="status" aria-live="polite" aria-busy={detecting || rendering || busy}>
                {busy ? 'Đang lưu ảnh...' : detecting ? 'Đang nhận diện khuôn mặt...' : !faces.length ? 'Chưa nhận diện được khuôn mặt' : rendering ? 'Đang cập nhật ảnh xem trước...' : previewReady ? 'Ảnh xem trước đã sẵn sàng' : `Đã nhận diện ${faces.length} khuôn mặt`}
            </div>
            <button type="button" disabled={disabled || detecting || busy} onClick={retryDetection}>Nhận diện lại</button>

            {faces.length > 0 && (
                <>
                    <label>Khuôn mặt
                        <select value={idx} disabled={blocked} onChange={e => {
                            setIdx(Number(e.target.value));
                            setCompare(false);
                            setPreview(null);
                            setError('');
                        }}>
                            {faces.map((item, i) => <option key={item.faceIndex} value={i}>Khuôn mặt {i + 1}</option>)}
                        </select>
                    </label>
                    <label className="n2-reshape-range">
                        <span>Mức thon</span><b>{strength}%</b>
                        <input type="range" min={0} max={100} value={strength} disabled={blocked} onChange={e => {
                            setStrength(Number(e.target.value));
                            setCompare(false);
                            setPreview(null);
                            setError('');
                        }} />
                    </label>
                    <div className="n5-choice">
                        <button type="button" disabled={blocked || !previewReady} aria-pressed={compare} onClick={() => setCompare(!compare)}>
                            {compare ? 'Đóng so sánh' : 'So sánh trước / sau'}
                        </button>
                        <button type="button" disabled={blocked || !strength} onClick={reset}>Đặt lại</button>
                    </div>
                    <button type="button" className="n5-primary" disabled={blocked || !previewReady} onClick={() => void apply()}>
                        {busy ? 'Đang lưu ảnh...' : 'Áp dụng'}
                    </button>
                </>
            )}

            {error && <div className="n2-reshape-error" role="alert">
                <p>{error}</p>
                {previewKey && !previewReady && !rendering && <button type="button" disabled={blocked} onClick={() => setPreviewRevision(value => value + 1)}>Thử xem trước lại</button>}
            </div>}
        </div>
    );
}
