import { cropGeometry, type CropSettings } from './crop-geometry';

export type Point = { x: number; y: number };
export type Face = {
    faceIndex: number;
    boundingBox: { x: number; y: number; width: number; height: number };
    landmarks?: Point[];
};

export type FaceDraft = {
    projectId: number;
    assetId: number;
    layerId: string;
    imageWidth: number;
    imageHeight: number;
    faces: Face[];
    presetId: string;
    size: number;
    dx: number;
    dy: number;
    angle: number;
    opacity: number;
};

export type Photo = CropSettings & { x: number; y: number; width: number };
export type Part = { d: string; fill: string; stroke?: string; sw?: number };
type Anchor = 'top' | 'eyes' | 'cheeks' | 'nose' | 'mouth';
type Motif = {
    id: string;
    name: string;
    group: string;
    anchor: Anchor;
    scale: number;
    parts: (a: string, b: string) => Part[];
};

const p = (d: string, fill: string, stroke?: string, sw = 2): Part => ({ d, fill, stroke, sw });
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const star = (x: number, y: number, r: number) => Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .43 : r;
    return `${i ? 'L' : 'M'}${x + Math.cos(a) * k} ${y + Math.sin(a) * k}`;
}).join(' ') + 'Z';
const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x + 3} ${y - 3} ${x + r} ${y} Q${x + 3} ${y + 3} ${x} ${y + r} Q${x - 3} ${y + 3} ${x - r} ${y} Q${x - 3} ${y - 3} ${x} ${y - r}Z`;
const smallHeart = (x: number, y: number) => `M${x} ${y + 11}C${x - 28} ${y - 6} ${x - 14} ${y - 21} ${x} ${y - 8}C${x + 14} ${y - 21} ${x + 28} ${y - 6} ${x} ${y + 11}Z`;

const motifs: Motif[] = [
    { id: 'bow', name: 'Nơ', group: 'Dễ thương', anchor: 'top', scale: .88, parts: (a, b) => [
        p('M45 50 Q8 8 5 32 L7 73 Q9 90 45 57 M55 50 Q92 8 95 32 L93 73 Q91 90 55 57 M44 57 L28 94 49 83 52 61 M56 57 L72 94 51 83 48 61', a, b, 2.5),
        p('M43 43 Q50 40 57 43 L60 59 Q50 66 40 59Z', b),
        p('M15 35 Q24 38 39 48 M85 35 Q76 38 61 48', 'none', '#ffffff88', 3)
    ] },
    { id: 'cat', name: 'Tai mèo', group: 'Dễ thương', anchor: 'top', scale: 1.27, parts: (a, b) => [
        p('M6 70 Q1 43 13 11 Q18 5 30 16 L45 55 Q29 79 6 70Z M94 70 Q99 43 87 11 Q82 5 70 16 L55 55 Q71 79 94 70Z', a, '#4d3443', 2),
        p('M12 57 L16 20 36 54Z M88 57 L84 20 64 54Z', b),
        p('M17 64 Q24 59 30 62 M83 64 Q76 59 70 62', 'none', '#ffffff88', 2)
    ] },
    { id: 'rabbit', name: 'Tai thỏ', group: 'Dễ thương', anchor: 'top', scale: 1.15, parts: (a, b) => [
        p('M26 91 C5 63 7 4 24 3 C40 2 43 60 43 86Z M57 86 C57 60 60 2 76 3 C93 4 95 63 74 91Z', a, '#a78899', 2),
        p('M28 78 C17 58 16 13 24 13 C32 13 35 56 36 76Z M64 76 C65 56 68 13 76 13 C84 13 83 58 72 78Z', b)
    ] },
    { id: 'hearts', name: 'Tim trên má', group: 'Dễ thương', anchor: 'cheeks', scale: 1.04, parts: (a, b) => [
        p(smallHeart(22, 47) + smallHeart(78, 47), a, b, 1.5),
        p(sparkle(8, 29, 5) + sparkle(92, 29, 5), '#fff7e9')
    ] },
    { id: 'blush', name: 'Má hồng', group: 'Dễ thương', anchor: 'cheeks', scale: 1.04, parts: (a, b) => [
        p('M3 48 Q22 27 41 48 Q22 65 3 48Z M59 48 Q78 27 97 48 Q78 65 59 48Z', a + '99'),
        p('M13 43 L10 51 M22 41 L19 52 M31 43 L28 51 M69 43 L66 51 M78 41 L75 52 M87 43 L84 51', 'none', b, 2.4)
    ] },
    { id: 'glasses', name: 'Kính tròn', group: 'Phụ kiện', anchor: 'eyes', scale: 1.08, parts: (a, b) => [
        p(circle(26, 50, 21) + circle(74, 50, 21), b + '66', a, 4),
        p('M47 49 Q50 44 53 49 M5 45 L0 40 M95 45 L100 40', 'none', a, 4),
        p('M14 45 L25 34 M62 45 L73 34', 'none', '#ffffff99', 3)
    ] },
    { id: 'sun', name: 'Kính thời trang', group: 'Phụ kiện', anchor: 'eyes', scale: 1.1, parts: (a, b) => [
        p('M2 31 Q22 25 46 33 L45 54 Q38 70 14 65 Q4 61 2 31Z M54 33 Q78 25 98 31 Q96 61 86 65 Q62 70 55 54Z', b, a, 4),
        p('M46 37 Q50 31 54 37', 'none', a, 4),
        p('M12 37 L28 33 M65 37 L81 33', 'none', '#ffffff88', 3)
    ] },
    { id: 'crown', name: 'Vương miện', group: 'Phụ kiện', anchor: 'top', scale: 1.0, parts: (a, b) => [
        p('M7 22 L30 53 50 12 70 53 93 22 83 79 17 79Z', a, b, 3),
        p('M17 74 L83 74 80 87 20 87Z', b),
        p(circle(7, 22, 5) + circle(50, 12, 5) + circle(93, 22, 5), '#fff5ca', b, 1),
        p('M50 43 L57 55 50 67 43 55Z', '#fd91b3')
    ] },
    { id: 'flower', name: 'Vòng hoa', group: 'Phụ kiện', anchor: 'top', scale: 1.3, parts: (a, b) => [
        p('M3 64 Q50 15 97 64', 'none', '#4c9c66', 5),
        ...Array.from({ length: 5 }, (_, i) => { const x = 12 + i * 19, y = 50 - Math.sin(i * Math.PI / 4) * 22; return p(Array.from({ length: 5 }, (_, j) => circle(x + Math.sin(j * 2 * Math.PI / 5) * 6, y + Math.cos(j * 2 * Math.PI / 5) * 6, 5)).join(' '), i % 2 ? a : b) }),
        ...Array.from({ length: 5 }, (_, i) => p(circle(12 + i * 19, 50 - Math.sin(i * Math.PI / 4) * 22, 3), '#ffd76e'))
    ] },
    { id: 'hat', name: 'Mũ beret', group: 'Phụ kiện', anchor: 'top', scale: 1.12, parts: (a, b) => [
        p('M5 63 C-1 26 26 13 49 19 C65 10 101 28 95 56 L86 72 16 72Z', a, b, 2),
        p('M17 68 L83 68 81 82 19 82Z', b),
        p('M47 22 L55 8', 'none', b, 5)
    ] },
    { id: 'whiskers', name: 'Râu mèo', group: 'Hài hước', anchor: 'nose', scale: 1.02, parts: (a, b) => [
        p('M8 38 L33 46 M3 52 L32 53 M8 66 L34 60 M92 38 L67 46 M97 52 L68 53 M92 66 L66 60', 'none', a, 3),
        p('M43 48 Q50 44 57 48 Q56 54 50 57 Q44 54 43 48Z', b, a, 1.4)
    ] },
    { id: 'clown', name: 'Mũi hề', group: 'Hài hước', anchor: 'nose', scale: .28, parts: (a, b) => [
        p(circle(50, 50, 34), a, b, 3),
        p('M30 42 Q34 24 49 26', 'none', '#ffffff99', 7)
    ] },
    { id: 'moustache', name: 'Ria mép', group: 'Hài hước', anchor: 'mouth', scale: .71, parts: (a, b) => [
        p('M50 43 C35 20 23 53 6 36 C1 69 35 76 50 53 C65 76 99 69 94 36 C77 53 65 20 50 43Z', a, b, 2)
    ] },
    { id: 'horns', name: 'Sừng quỷ', group: 'Fantasy', anchor: 'top', scale: 1.19, parts: (a, b) => [
        p('M8 73 C-3 44 10 22 29 7 Q18 43 43 66 Q31 84 8 73Z M92 73 C103 44 90 22 71 7 Q82 43 57 66 Q69 84 92 73Z', a, b, 2),
        p('M13 59 Q13 40 23 24 M87 59 Q87 40 77 24', 'none', '#ffffff66', 3)
    ] },
    { id: 'halo', name: 'Vòng thiên thần', group: 'Fantasy', anchor: 'top', scale: 1.28, parts: (a, b) => [
        p('M6 52 A44 17 0 1 0 94 52 A44 17 0 1 0 6 52 M15 52 A35 10 0 1 1 85 52 A35 10 0 1 1 15 52', a, b, 2),
        p(sparkle(13, 27, 9) + sparkle(86, 23, 6), '#fff3b1')
    ] },
    { id: 'stars', name: 'Sao lấp lánh', group: 'Fantasy', anchor: 'cheeks', scale: 1.15, parts: (a, b) => [
        p(star(18, 49, 13) + star(82, 49, 13), a, b, 1.3),
        p(sparkle(5, 29, 6) + sparkle(95, 29, 6) + sparkle(29, 65, 7) + sparkle(71, 65, 7), b)
    ] },
    { id: 'freckles', name: 'Tàn nhang', group: 'Làm đẹp', anchor: 'cheeks', scale: .97, parts: (a, b) => [
        p([[7, 48, 2], [14, 42, 2.7], [22, 50, 2.1], [30, 43, 2], [36, 53, 2.4], [43, 46, 1.5], [57, 46, 1.5], [64, 53, 2.4], [70, 43, 2], [78, 50, 2.1], [86, 42, 2.7], [93, 48, 2]].map(q => circle(q[0], q[1], q[2])).join(' '), a + 'bb'),
        p(circle(20, 57, 1.5) + circle(80, 57, 1.5), b)
    ] },
    { id: 'glitter', name: 'Glitter', group: 'Làm đẹp', anchor: 'cheeks', scale: 1.13, parts: (a, b) => [
        p(sparkle(8, 45, 6) + sparkle(23, 51, 9) + sparkle(37, 45, 5) + sparkle(63, 45, 5) + sparkle(77, 51, 9) + sparkle(92, 45, 6), a),
        p(circle(15, 63, 2) + circle(30, 35, 2) + circle(85, 63, 2) + circle(70, 35, 2), b)
    ] },
    { id: 'kiss', name: 'Dấu hôn', group: 'Làm đẹp', anchor: 'cheeks', scale: .92, parts: (a, b) => [
        p('M5 48 Q13 32 22 40 Q31 32 39 48 Q22 67 5 48Z M61 48 Q69 32 78 40 Q87 32 95 48 Q78 67 61 48Z', a),
        p('M7 48 Q22 43 37 48 M63 48 Q78 43 93 48', 'none', b, 2)
    ] },
    { id: 'heartglasses', name: 'Kính trái tim', group: 'Phụ kiện', anchor: 'eyes', scale: 1.08, parts: (a, b) => [
        p('M25 71 C8 59 0 49 4 37 C9 25 20 28 25 36 C30 28 41 25 46 37 C50 49 42 59 25 71Z M75 71 C58 59 50 49 54 37 C59 25 70 28 75 36 C80 28 91 25 96 37 C100 49 92 59 75 71Z', b + '88', a, 3),
        p('M46 43 Q50 39 54 43', 'none', a, 3)
    ] },
];

// Two distinct colorways per motif = 40 locally bundled vector presets, no external images.
const colors: Record<string, [[string, string], [string, string]]> = {
    bow: [['#f066a2', '#a53568'], ['#9c7be9', '#5d3d9e']],
    cat: [['#705663', '#ffa9c8'], ['#f6e5d7', '#ea94b5']],
    rabbit: [['#fff5f2', '#f6a8bd'], ['#c8b3fa', '#f3ccfa']],
    hearts: [['#f36ba1', '#a93768'], ['#bfa5f7', '#7154bd']],
    blush: [['#f77d9f', '#f65183'], ['#f3ae89', '#c97956']],
    glasses: [['#3b304a', '#eac5ee'], ['#b68042', '#f5deb7']],
    sun: [['#272333', '#514358'], ['#e9a4b6', '#773b50']],
    crown: [['#ffd368', '#c18a26'], ['#c4ccf2', '#8895ca']],
    flower: [['#f2a2bf', '#fff4d0'], ['#b59cf0', '#f6cee6']],
    hat: [['#b74762', '#773448'], ['#6554ad', '#3e306e']],
    whiskers: [['#55404c', '#f7a0b9'], ['#ffffff', '#da8eae']],
    clown: [['#e83d5b', '#a82d49'], ['#f9a64b', '#c87733']],
    moustache: [['#342a31', '#1e1821'], ['#9d6a43', '#593c2e']],
    horns: [['#e94a70', '#8a2442'], ['#9571c9', '#503783']],
    halo: [['#ffdd78', '#d19b3a'], ['#f3f3ff', '#b8b8ed']],
    stars: [['#ffcf68', '#fff7df'], ['#c9a5fb', '#fff3ff']],
    freckles: [['#a5654d', '#804837'], ['#bc788a', '#ad536a']],
    glitter: [['#fff0b1', '#fffaf4'], ['#e5bbff', '#fff2fb']],
    kiss: [['#ed608e', '#a83862'], ['#c98ac3', '#98529a']],
    heartglasses: [['#ec6298', '#f4a7be'], ['#9466d8', '#ddc1f3']]
};

export const FACE_PRESETS = motifs.flatMap(m => colors[m.id].map(([a, b], i) => ({
    id: `${m.id}-${i + 1}`, name: `${m.name} ${i === 0 ? 'I' : 'II'}`,
    group: m.group, anchor: m.anchor, scale: m.scale, parts: m.parts(a, b)
})));

export type Preset = typeof FACE_PRESETS[number];
export const getPreset = (id: string) => FACE_PRESETS.find(p => p.id === id);
export const readFaceSticker = (value: string) => value.startsWith('face:') ? getPreset(value.slice(5)) : undefined;

const finite = (v: number) => Number.isFinite(v);

export const validFace = (f: Face): boolean => {
    const b = f?.boundingBox;
    if (!b || !Number.isSafeInteger(f.faceIndex) || f.faceIndex < 0) {
        return false;
    }
    return (
        [b.x, b.y, b.width, b.height].every(finite) &&
        b.width > 0 && b.height > 0 && b.width <= 1.1 && b.height <= 1.1 &&
        b.x >= -0.1 && b.y >= -0.1 && b.x + b.width <= 1.1 && b.y + b.height <= 1.1
    );
};

const rot = (p: Point, a: number): Point => ({
    x: p.x * Math.cos(a) - p.y * Math.sin(a),
    y: p.x * Math.sin(a) + p.y * Math.cos(a)
});
const clamp = (n: number, lo: number, hi: number, f: number) => finite(n) ? Math.max(lo, Math.min(hi, n)) : f;

export type Placement = {
    x: number;
    y: number;
    width: number;
    rotation: number;
    faceIndex: number;
    value: string;
    name: string;
    opacity: number;
};

export function placeStickers(d: FaceDraft, photo: Photo, aspect: number, isBase: boolean): Placement[] {
    const preset = getPreset(d.presetId), sw = d.imageWidth, sh = d.imageHeight;
    if (!preset || !finite(aspect) || aspect <= 0 || !finite(sw) || !finite(sh) || sw <= 0 || sh <= 0) return [];

    const angle = (photo.rotation ?? 0) * Math.PI / 180, flip = photo.flipped ? -1 : 1;
    const g = isBase ? cropGeometry(sw, sh, aspect, 1, photo) : null;
    const dw = g?.drawWidth ?? (photo.width / 100 * aspect), dh = g?.drawHeight ?? (dw * sh / sw);
    const cx = g ? aspect / 2 : photo.x / 100 * aspect + dw / 2, cy = g ? .5 : photo.y / 100 + dh / 2;

    const map = (pt: Point) => {
        const q = rot({
            x: ((pt.x - .5) * dw + (g?.offsetX ?? 0)) * flip,
            y: (pt.y - .5) * dh + (g?.offsetY ?? 0)
        }, angle);
        return { x: cx + q.x, y: cy + q.y };
    };

    const size = clamp(d.size, 40, 220, 100) / 100, shiftX = clamp(d.dx, -100, 100, 0) / 100, shiftY = clamp(d.dy, -100, 100, 0) / 100;

    return d.faces.filter(validFace).flatMap(f => {
        const b = f.boundingBox, get = (i: number): Point | undefined => {
            const v = f.landmarks?.[i];
            return v && finite(v.x) && finite(v.y) && v.x >= -.3 && v.x <= 1.3 && v.y >= -.3 && v.y <= 1.3 ? v : undefined;
        };
        const toPx = (q: Point) => ({ x: q.x * sw, y: q.y * sh }), norm = (q: Point) => ({ x: q.x / sw, y: q.y / sh });

        const e0 = get(33);
        const e1 = get(263);
        const validEyes = e0 && e1 && Math.hypot((e0.x - e1.x) * sw, (e0.y - e1.y) * sh) > b.width * sw * 0.05;
        const left = validEyes ? (e0.x <= e1.x ? e0 : e1) : { x: b.x + b.width * 0.25, y: b.y + b.height * 0.38 };
        const right = validEyes ? (e0.x <= e1.x ? e1 : e0) : { x: b.x + b.width * 0.75, y: b.y + b.height * 0.38 };
        const le = toPx(left), re = toPx(right), eyes = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 }, roll = Math.atan2(re.y - le.y, re.x - le.x);

        const cheek0 = get(234), cheek1 = get(454), fw = cheek0 && cheek1 ? Math.hypot((cheek0.x - cheek1.x) * sw, (cheek0.y - cheek1.y) * sh) : b.width * sw;
        const faceW = clamp(fw, b.width * sw * .5, b.width * sw * 1.6, b.width * sw);
        const off = (x: number, y: number) => {
            const q = rot({ x: x * faceW, y: y * faceW }, roll);
            return { x: eyes.x + q.x, y: eyes.y + q.y };
        };

        const forehead = get(10), nose = get(1), mouth = get(13);
        let anchor: Point = eyes;
        switch (preset.anchor) {
            case 'top': {
                const q = rot({ x: 0, y: -faceW * 0.16 }, roll);
                const top = forehead ? toPx(forehead) : off(0, -0.45);
                anchor = { x: top.x + q.x, y: top.y + q.y };
                break;
            }
            case 'eyes': {
                anchor = eyes;
                break;
            }
            case 'cheeks': {
                anchor = off(0, 0.28);
                break;
            }
            case 'nose': {
                anchor = nose ? toPx(nose) : off(0, 0.25);
                break;
            }
            case 'mouth': {
                anchor = mouth ? toPx(mouth) : off(0, 0.48);
                const offset = rot({ x: 0, y: -faceW * 0.065 }, roll);
                anchor = { x: anchor.x + offset.x, y: anchor.y + offset.y };
                break;
            }
        }

        const center = map(norm(anchor)), faceSize = faceW * dw / sw, side = Math.min(aspect * 1.8, Math.max(aspect * .012, faceSize * preset.scale * size));
        const theta = angle + roll * flip + clamp(d.angle, -180, 180, 0) * Math.PI / 180, delta = rot({ x: side / 2, y: side / 2 }, theta);
        const mx = center.x + shiftX * faceSize, my = center.y + shiftY * faceSize;
        if (mx + side < 0 || mx - side > aspect || my + side < 0 || my - side > 1) return [];

        return [{
            x: (mx - delta.x) / aspect * 100,
            y: (my - delta.y) * 100,
            width: side / aspect * 100,
            rotation: theta * 180 / Math.PI,
            faceIndex: f.faceIndex,
            value: `face:${preset.id}`,
            name: preset.name,
            opacity: clamp(d.opacity, 10, 100, 100)
        }];
    });
}
