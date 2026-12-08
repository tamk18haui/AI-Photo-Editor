export type InkPoint = { x: number; y: number }; // x and y both in percentage of canvas WIDTH
export type InkSettings = { tool: 'pen' | 'marker' | 'highlighter' | 'eraser'; color: string; width: number; opacity: number; enabled: boolean };
export type InkShape = { points: InkPoint[]; stroke: number };
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export function readInk(value: string): InkShape | null {
    if (!value.startsWith('ink:') || value.length > 18000) return null;
    try {
        const o = JSON.parse(value.slice(4)) as InkShape;
        if (!Number.isFinite(o.stroke) || o.stroke <= 0 || o.stroke > 100 || !Array.isArray(o.points) || !o.points.length || o.points.length > 512 || !o.points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) <= 200 && Math.abs(p.y) <= 200)) return null;
        return o;
    } catch { return null; }
}
export const inkPath = (p: InkPoint[]) => p.length === 1 ? `M ${p[0].x} ${p[0].y} l .001 0` : p.map((v, i) => `${i ? 'L' : 'M'} ${v.x} ${v.y}`).join(' ');
const round = (n: number) => Math.round(n * 1000) / 1000;
export function makeInk(points: InkPoint[], width: number, canvasWidth: number, aspect: number) {
    if (!points.length || points.length > 512 || !points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) || !Number.isFinite(canvasWidth) || canvasWidth <= 0 || !Number.isFinite(aspect) || aspect <= 0) return null;
    const stroke = clamp(width, 1, 50) * 100 / canvasWidth;
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const x = Math.min(...xs) - stroke / 2, y = Math.min(...ys) - stroke / 2;
    const size = Math.max(0.1, Math.max(Math.max(...xs) - x, Math.max(...ys) - y) + stroke / 2);
    const ink: InkShape = { stroke: round(stroke / size * 100), points: points.slice(0, 512).map(p => ({ x: round((p.x - x) / size * 100), y: round((p.y - y) / size * 100) })) };
    return { x, y: y * aspect, width: size, value: 'ink:' + JSON.stringify(ink) };
}
export function pointSegmentDistance(p: InkPoint, a: InkPoint, b: InkPoint) { const dx = b.x - a.x, dy = b.y - a.y; const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }
export function inkHit(layer: { value: string; x: number; y: number; width: number; rotation: number }, point: InkPoint, aspect: number, radius: number) {
    const ink = readInk(layer.value); if (!ink || layer.width <= 0) return false;
    const angle = -layer.rotation * Math.PI / 180, dx = point.x - layer.x, dy = point.y - layer.y / aspect;
    const p = { x: (dx * Math.cos(angle) - dy * Math.sin(angle)) * 100 / layer.width, y: (dx * Math.sin(angle) + dy * Math.cos(angle)) * 100 / layer.width };
    const r = radius * 100 / layer.width + ink.stroke / 2;
    return ink.points.some((a, i) => pointSegmentDistance(p, a, ink.points[i + 1] ?? a) <= r);
}
export type Adjustment = { brightness?: number; contrast?: number; saturation?: number; lux?: number; highlights?: number; temperature?: number; blur?: number; preset?: string };
type InkInterval = [number, number];

function capsuleIntervals(
    a: InkPoint,
    b: InkPoint,
    c: InkPoint,
    d: InkPoint,
    radius: number
): InkInterval[] {
    const intervals: InkInterval[] = [];

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared < 1e-12) return intervals;

    if (
        Math.max(a.x, b.x) < Math.min(c.x, d.x) - radius ||
        Math.min(a.x, b.x) > Math.max(c.x, d.x) + radius ||
        Math.max(a.y, b.y) < Math.min(c.y, d.y) - radius ||
        Math.min(a.y, b.y) > Math.max(c.y, d.y) + radius
    ) {
        return intervals;
    }

    const addInterval = (start: number, end: number) => {
        const lo = Math.max(0, start);
        const hi = Math.min(1, end);

        if (hi > lo) intervals.push([lo, hi]);
    };

    const addCircle = (center: InkPoint) => {
        const px = center.x - a.x;
        const py = center.y - a.y;

        const t = (px * dx + py * dy) / lengthSquared;

        const cross = px * dy - py * dx;

        const distanceSquared = cross * cross / lengthSquared;

        const remaining = radius * radius - distanceSquared;

        if (remaining < 0) return;

        const offset = Math.sqrt(remaining / lengthSquared);

        addInterval(t - offset, t + offset);
    };

    addCircle(c);
    addCircle(d);

    const ex = d.x - c.x;
    const ey = d.y - c.y;
    const length = Math.hypot(ex, ey);

    if (length < 1e-8) return intervals;

    const ux = ex / length;
    const uy = ey / length;

    let start = 0;
    let end = 1;

    const clip = (
        value: number,
        delta: number,
        min: number,
        max: number
    ) => {
        if (Math.abs(delta) < 1e-10) {
            return value >= min && value <= max;
        }

        const t1 = (min - value) / delta;
        const t2 = (max - value) / delta;

        start = Math.max(start, Math.min(t1, t2));
        end = Math.min(end, Math.max(t1, t2));

        return start <= end;
    };

    const ax = a.x - c.x;
    const ay = a.y - c.y;

    if (
        clip(
            ax * ux + ay * uy,
            dx * ux + dy * uy,
            0,
            length
        ) &&
        clip(
            -ax * uy + ay * ux,
            -dx * uy + dy * ux,
            -radius,
            radius
        )
    ) {
        addInterval(start, end);
    }

    return intervals;
}

export function eraseInkSegments(
    layer: {
        value: string;
        x: number;
        y: number;
        width: number;
        rotation: number;
    },
    eraserPoints: InkPoint[],
    aspect: number,
    radius: number
): string[] | null {
    const ink = readInk(layer.value);

    if (
        !ink ||
        !eraserPoints.length ||
        layer.width <= 0 ||
        aspect <= 0 ||
        radius <= 0
    ) {
        return null;
    }

    const angle = -layer.rotation * Math.PI / 180;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const eraser = eraserPoints.map(point => {
        const dx = point.x - layer.x;
        const dy = point.y - layer.y / aspect;

        return {
            x: (dx * cos - dy * sin) * 100 / layer.width,
            y: (dx * sin + dy * cos) * 100 / layer.width
        };
    });

    const r = radius * 100 / layer.width + ink.stroke / 2;

    const points = ink.points.filter((p, i, arr) =>
        i === 0 ||
        Math.hypot(
            p.x - arr[i - 1].x,
            p.y - arr[i - 1].y
        ) > 1e-8
    );

    if (points.length === 1) {
        const hit = eraser.some((p, i) =>
            pointSegmentDistance(
                points[0],
                p,
                eraser[i + 1] ?? p
            ) <= r
        );

        return hit ? [] : null;
    }

    const parts: InkPoint[][] = [];

    let currentPart: InkPoint[] = [];
    let changed = false;

    const flush = () => {
        if (currentPart.length) parts.push(currentPart);
        currentPart = [];
    };

    const append = (point: InkPoint) => {
        const last = currentPart.at(-1);

        if (
            !last ||
            Math.hypot(point.x - last.x, point.y - last.y) > 1e-8
        ) {
            currentPart.push(point);
        }
    };

    for (let i = 0; i < points.length - 1; i++) {
        const a = points[i];
        const b = points[i + 1];

        const intervals: InkInterval[] = [];

        for (let j = 0; j < eraser.length; j++) {
            intervals.push(
                ...capsuleIntervals(
                    a,
                    b,
                    eraser[j],
                    eraser[j + 1] ?? eraser[j],
                    r
                )
            );
        }

        intervals.sort((first, second) => first[0] - second[0]);

        const pointAt = (t: number): InkPoint => ({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t
        });

        let cursor = 0;

        for (const [start, end] of intervals) {
            if (end <= cursor) continue;

            changed = true;

            if (start > cursor) {
                append(pointAt(cursor));
                append(pointAt(start));
            }

            flush();

            cursor = Math.max(cursor, end);
        }

        if (cursor < 1) {
            append(pointAt(cursor));
            append(b);
        }
    }

    flush();

    if (!changed) return null;

    return parts.map(part =>
        'ink:' + JSON.stringify({
            stroke: ink.stroke,
            points: part.map(point => ({
                x: round(point.x),
                y: round(point.y)
            }))
        })
    );
}
const number = (n: number | undefined, d: number, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) ? clamp(n, min, max) : d;
export function photoFilter(l: Adjustment, presets: Record<string, string>) {
    const b = number(l.brightness, 100, 0, 200) * number(l.lux, 100, 0, 200) / 10000 * (1 + (number(l.highlights, 100, 0, 200) - 100) / 285);
    const temp = number(l.temperature, 0, -100, 100); const p = presets[l.preset ?? 'original']?.trim();
    // CSS 'none' is valid alone, never as a token in a list of filter functions.
    return [`brightness(${b})`, `contrast(${number(l.contrast, 100, 0, 200)}%)`, `saturate(${number(l.saturation, 100, 0, 200)}%)`, p && p !== 'none' ? p : '', temp !== 0 ? `sepia(${Math.abs(temp) / 500}) hue-rotate(${temp < 0 ? Math.abs(temp) * 1.8 : 0}deg)` : '', `blur(${number(l.blur, 0, 0, 20)}px)`].filter(Boolean).join(' ');
}
export type FaceBox = { x: number; y: number; width: number; height: number };
export function warpSourceX(x: number, y: number, b: FaceBox, amount: number) {
    const cx = b.x + b.width / 2, cy = b.y + b.height * .58, rx = b.width * .8, ry = b.height * .65;
    if (rx <= 0 || ry <= 0) return x;
    const u = (x - cx) / rx, v = (y - cy) / ry, dist = u * u + v * v;
    if (dist >= 1) return x;
    // Inverse map: sample further away from face center, bringing cheek pixels inward.
    return clamp(x + (x - cx) * clamp(amount, 0, .38) * (1 - dist) ** 2, 0, 1);
}
