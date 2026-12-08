/* LUMINA_V64_CLEAN_WORKSPACE */
/* LUMINA_UI_V6 */
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, PointerEvent, WheelEvent, DragEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Layers3, Lock, Trash2, Unlock, Type, Sticker, Shapes, PanelRightClose, PanelRightOpen, Copy, ChevronsUp, ChevronsDown } from 'lucide-react';
import { assetApi } from '../services/assetApi';
import { editorStateApi } from '../services/editorStateApi';
import './layers-workspace.css';
import { frameId, frameLabel, migrateFrame, setFrameLayer } from './frame-layer';
import { drawFrameLayer } from './frame-layer-render';
import FrameLayerPreview from './FrameLayerPreview';
import { CREATIVE_MIME, readCreativeDrop, dropPosition } from './creative-drop';
import type { CreativeDrop } from './creative-drop';
import { shapePath } from './shape-path-v6';
import { photoFilter, readInk, inkPath, makeInk, eraseInkSegments } from './creative-geometry';
import type { InkPoint, InkSettings } from './creative-geometry';
import InkOverlay from './InkOverlay';
import { placeStickers, readFaceSticker } from './face-sticker-geometry';
import type { FaceDraft } from './face-sticker-geometry';
import { FaceStickerArt } from './FaceStickerPanel';
import type { TextFormatting } from '../features/editor/creative/text/TextFormattingControls';
// LUMINA_V51_FACE_STICKER
// LUMINA_V5_CREATIVE_COMPLETION
import { FILTER_MAP } from './editor-presets';
import { readHistory, packHistory } from './editor-history';
import { cropAspect, cropGeometry, cropOutput, clampCrop } from './crop-geometry';
import CropDialog from './CropDialog';
import { isQuarterTurn } from './crop-frame';
import { applyEditableCommands } from '../features/gemini/editorToolAdapter';
import type { Step } from '../features/gemini/geminiJobsApi';
import { geminiJobsApi } from '../features/gemini/geminiJobsApi';
import type { ShapeFormatting } from '../features/editor/creative/shapes/ShapeFormattingControls';
import {
  resizeFromCorner,
  rotateVector,
  type ResizeCorner,
  type TransformBox
} from '../features/editor/creative/transform-geometry';
import SelectionOverlay from '../features/editor/creative/selection/SelectionOverlay';
import MaskOverlay from '../features/editor/creative/mask/MaskOverlay';
import { exportSourceMaskPng } from '../features/editor/creative/mask/mask-source-geometry';
import type { FaceData } from '../services/n4LocalAiApi';
import FaceSelectionOverlay from './FaceSelectionOverlay';
import { createFaceSelectionBoxes } from './face-selection-geometry';
import type { MaskSettings } from '../features/editor/creative/mask/MaskTool';

import type {
  MaskData,
  MaskStroke
} from '../features/editor/creative/mask/mask-geometry';

import type {
  SelectionMode,
  SelectionRegion
} from '../features/editor/creative/selection/selection-geometry';

import TransformControls from '../features/editor/creative/TransformControls';
export type ImageLayer = {
  z?: number;
  id: string; assetId: number; url: string; name: string;
  visible: boolean; locked: boolean; opacity: number;
  cropX?: number; cropY?: number; cropZoom?: number; cropRatio?: string;
  x: number; y: number; width: number; rotation?: number; flipped?: boolean; preset?: string; brightness?: number; contrast?: number; saturation?: number; lux?: number; blur?: number; temperature?: number; highlights?: number;
};
export type Composition = { version: 1; layers: ImageLayer[] };
export type N5LayerBridge = {
  flush: () => Promise<void>;
  prepare: () => Promise<void>;
  resume: () => void;
  renderPng: () => Promise<Blob>;
  getMaskSourceKey?: () => string | null;
  exportSourceMask?: (mask: MaskData, expectedKey: string) => Promise<{
  blob: Blob;
  projectId: number;
  assetId: number;
  layerId: string;
  width: number;
  height: number;
  sourceKey: string;
}>;
  pickImage: () => void;
  addFaceStickers?: (draft: FaceDraft) => boolean;
  addExistingImage?: (a: { assetId: number; url: string; originalFileName?: string | null; projectId: number }) => void;
  replaceExistingImage?: (a: { assetId: number; url: string; originalFileName?: string | null; projectId: number }, sourceId: number, layerId: string) => boolean;
  pickBackground: () => void;
  applyCommands: (steps: Step[], expectedStateVersion: number) => Promise<void>;
  previewCommands: (steps: Step[]) => Promise<Blob>;
};
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
export function readComposition(doc: Record<string, unknown>): ImageLayer[] {
  const data = doc.n1Composition;
  if (!isObj(data) || !Array.isArray(data.layers)) return [];
  return (data.layers as unknown[]).filter(isObj).filter(v => Number.isSafeInteger(v.assetId) && Number(v.assetId) > 0 && typeof v.url === 'string')
    .map(v => ({
      id: String(v.id), z: typeof v.z === 'number' && Number.isFinite(v.z) ? v.z : undefined, assetId: Number(v.assetId), url: String(v.url), name: String(v.name || 'Layer'),
      visible: v.visible !== false, locked: v.locked === true, opacity: Math.min(100, Math.max(0, Number(v.opacity ?? 100))),
      x: Number(v.x ?? 0), y: Number(v.y ?? 0), width: Math.max(5, Math.min(200, Number(v.width ?? 100))),
      cropX: clampCrop(Number(v.cropX ?? .5), 0, 1, .5), cropY: clampCrop(Number(v.cropY ?? .5), 0, 1, .5), cropZoom: clampCrop(Number(v.cropZoom ?? 1), 1, 100, 1), cropRatio: typeof v.cropRatio === 'string' ? v.cropRatio : undefined,
      rotation: Number(v.rotation ?? 0), flipped: v.flipped === true, preset: String(v.preset ?? 'original'), brightness: Number(v.brightness ?? 100), contrast: Number(v.contrast ?? 100), saturation: Number(v.saturation ?? 100), lux: Number(v.lux ?? 100), blur: Number(v.blur ?? 0), temperature: Number(v.temperature ?? 0), highlights: Number(v.highlights ?? 100)
    }));
}

export type CreativeLayer = Partial<TextFormatting & ShapeFormatting> & {
  z?: number;
  id: string;
  kind: 'text' | 'sticker' | 'shape';
  value: string;
  name: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  color: string;
  rotation: number;
  flipped?: boolean;
  visible: boolean;
  locked: boolean;
  opacity: number;
  fontFamily?: string;
};
export const TEXT_FONT_STYLES = [{ "name": "Tiêu chuẩn", "font": "Arial", "sample": "Aa" }, { "name": "Thanh lịch", "font": "Georgia", "sample": "Aa" }, { "name": "Bìa tạp chí", "font": "Times New Roman", "sample": "EDITORIAL" }, { "name": "Tiêu đề đậm", "font": "Impact", "sample": "POSTER" }, { "name": "Máy chữ", "font": "Courier New", "sample": "TYPE" }, { "name": "Tươi sáng", "font": "Trebuchet MS", "sample": "Creative" }, { "name": "Dễ đọc", "font": "Verdana", "sample": "Design" }, { "name": "Gọn gàng", "font": "Tahoma", "sample": "Minimal" }, { "name": "Cổ điển", "font": "Garamond", "sample": "Luxury" }, { "name": "Sang trọng", "font": "Palatino Linotype", "sample": "Classic" }, { "name": "Vui nhộn", "font": "Comic Sans MS", "sample": "Fun!" }, { "name": "Hiện đại", "font": "Segoe UI", "sample": "MODERN" }, { "name": "Trình bày", "font": "Cambria", "sample": "Serif" }, { "name": "Trẻ trung", "font": "Calibri", "sample": "Fresh" }, { "name": "Code", "font": "Consolas", "sample": "CODE" }, { "name": "Viết tay", "font": "Brush Script MT", "sample": "Script" }, { "name": "Tiêu đề nét đậm", "font": "Arial Black", "sample": "BOLD" }, { "name": "Mềm mại", "font": "Candara", "sample": "Softer" }, { "name": "Thư tín", "font": "Book Antiqua", "sample": "Letters" }, { "name": "Trang báo", "font": "Baskerville", "sample": "The News" }, { "name": "Tạp chí mới", "font": "Century Gothic", "sample": "Vogue" }, { "name": "Bền vững", "font": "Constantia", "sample": "Classic" }, { "name": "Đậm cổ điển", "font": "Franklin Gothic Medium", "sample": "STRONG" }, { "name": "Kỹ thuật", "font": "Lucida Console", "sample": "MONO" }] as const;

// V6 unified layer stack, bottom to top. Old documents retain their visual order.
type StackEntry = { kind: 'image'; layer: ImageLayer } | { kind: 'creative'; layer: CreativeLayer };
function stackOrder(images: ImageLayer[], objects: CreativeLayer[]): StackEntry[] {
  const all: StackEntry[] = [...images.map((layer): StackEntry => ({ kind: 'image', layer })), ...objects.map((layer): StackEntry => ({ kind: 'creative', layer }))];
  const max = all.reduce((n, e) => typeof e.layer.z === 'number' && Number.isFinite(e.layer.z) ? Math.max(n, e.layer.z) : n, -1);
  return all.map((entry, i) => ({ entry, z: typeof entry.layer.z === 'number' && Number.isFinite(entry.layer.z) ? entry.layer.z : max + 1 + i })).sort((a, b) => a.z - b.z).map(x => x.entry);
}
const presets: Record<string, string> = FILTER_MAP;
const imageFilter = (l: ImageLayer) => photoFilter(l, presets);
const imageTransform = (l: ImageLayer) => `rotate(${l.rotation ?? 0}deg) scaleX(${l.flipped ? -1 : 1})`;

function newLayer(asset: { assetId: number; url: string; originalFileName: string | null }, size = 50): ImageLayer {
  return {
    id: `layer-${asset.assetId}-${Date.now()}`, assetId: asset.assetId, url: asset.url,
    name: asset.originalFileName || `Ảnh #${asset.assetId}`, visible: true, locked: false, opacity: 100,
    x: size === 100 ? 0 : 25, y: size === 100 ? 0 : 25, width: size
  };
}
const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => resolve(im); im.onerror = () => reject(new Error('Không đọc được ảnh: kiểm tra CORS Cloudinary.')); im.src = src;
});

// Match canvas export wrapping to on-screen word wrapping; preserve Vietnamese words.
function wrapCreativeLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    if (!paragraph.trim()) { lines.push(''); continue; }
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
      if (line) { lines.push(line); line = ''; }
      if (ctx.measureText(word).width <= maxWidth) { line = word; continue; }
      // An unbroken word wider than the text box must wrap rather than overlap.
      for (const char of Array.from(word)) {
        if (line && ctx.measureText(line + char).width > maxWidth) { lines.push(line); line = ''; }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export default function LayersWorkspace(props: {
  regionSelection?: {
    mode: SelectionMode;
    region: SelectionRegion | null;
    onChange: (region: SelectionRegion | null) => void;
    disabled?: boolean;
  };
  makeupFaceSelection?: {
    assetId: number;
    layerId: string;
    faces: FaceData[];
    selectedFaceIndex: number | null;
    disabled: boolean;
    onSelect: (faceIndex: number) => void;
  } | null;
  maskOverlay?: {
    settings: MaskSettings;
    mask: MaskData | null;
    onStroke: (stroke: MaskStroke) => void;
    disabled?: boolean;
  };
  projectId: number; ready: boolean; originalAssetId: number | null; originalUrl: string | null; originalName: string; makeupPreview?: { assetId: number; url: string } | null; canvasWidth: number; canvasHeight: number; sourceDocument: Record<string, unknown> | null; active: boolean; panelOpen: boolean; onRequestOriginalImage: () => void; onStatus: (message: string) => void; projectName: string; ratio: string; cropMode: boolean; cropControlsHost: HTMLDivElement | null; drawingSettings: InkSettings | null; faceStickerDraft: FaceDraft | null; selectionMode: boolean; onSelectionHost: (node: HTMLDivElement | null) => void; onCropClose: () => void; onCropRatioChange: (ratio: string) => void; zoom: number; exportCommand: number; historyCommand: { seq: number; action: 'undo' | 'redo' } | null; frameCommand: { seq: number; frame: string } | null; backgroundCommand: { seq: number; type: 'transparent' | 'color' | 'image'; color?: string } | null; groupFilterCommand: { seq: number; filter: string } | null; onHistoryAvailability: (undo: boolean, redo: boolean) => void; onZoomChange: (zoom: number) => void; layerBridgeRef: { current: N5LayerBridge }; editCommand: { seq: number; patch: object } | null; creativeCommand: { seq: number; kind: 'text' | 'sticker' | 'shape'; value: string; fontFamily?: string } | null; creativeEditCommand: { seq: number; id: string; patch: Partial<CreativeLayer> } | null; imageLayerEditCommand: { seq: number; id: string; patch: Partial<ImageLayer> } | null; onSelectImageLayer: (value: { id: string; name: string; width: number; opacity: number; locked: boolean; isBase: boolean } | null) => void; onSelectCreativeLayer: (value: ({
    id: string;
    kind: 'text' | 'sticker' | 'shape';
    value: string;
    fontFamily: string;
    color: string;
    fontSize: number;
    width: number;
    rotation: number;
    flipped: boolean;
    opacity: number;
    locked: boolean;
  } & TextFormatting & ShapeFormatting) | null) => void; onSelectBackground: (value: { type: 'transparent' | 'color' | 'image'; color: string; url?: string }) => void; onSelectGroupFilter: (filter: string) => void; onSelectImageEdits: (value: Record<string, number | string | boolean>, asset: { assetId: number; url: string; name: string }) => void
}) {
  const { projectId, ready, originalAssetId, originalUrl, originalName, canvasWidth, canvasHeight, sourceDocument, active, panelOpen, onRequestOriginalImage, onStatus, projectName, ratio, cropMode, cropControlsHost, drawingSettings, faceStickerDraft, selectionMode, onSelectionHost, onCropClose, onCropRatioChange, zoom, exportCommand, historyCommand, frameCommand, backgroundCommand, groupFilterCommand, onHistoryAvailability, onZoomChange, layerBridgeRef, editCommand, creativeCommand, creativeEditCommand, imageLayerEditCommand, onSelectImageLayer, onSelectCreativeLayer, onSelectBackground, onSelectGroupFilter, onSelectImageEdits } = props;
  const [layers, setLayers] = useState<ImageLayer[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [creative, setCreative] = useState<CreativeLayer[]>([]);
  const [frame, setFrame] = useState('none');
  // Non-destructive group filter. Render/Export treat the whole composition as one image.
  const [groupFilter, setGroupFilter] = useState('original');
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);

  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: 'above' | 'below';
  } | null>(null);
  const [editingInline, setEditingInline] = useState<string | null>(null);
  const inlineRef = useRef<HTMLTextAreaElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const makeupPreviousView = useRef<{
    zoom: number;
    pan: { x: number; y: number };
  } | null>(null);
  const lastMakeupFace = useRef<{
    assetId: number;
    layerId: string;
    faceIndex: number;
  } | null>(null);
  const panning = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const spaceDown = useRef(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const nativeResolution = true;
  const [nativePixels, setNativePixels] = useState<{ width: number; height: number } | null>(null);
  const resizeRef = useRef<{
    id: string;
    kind: 'image' | 'creative';
    corner: ResizeCorner;
    clientX: number;
    clientY: number;
    width: number;
    fontSize?: number;
    stageWidth: number;
    stageHeight: number;
    scaleX: number;
    scaleY: number;
    box: TransformBox;
    recorded?: boolean;
  } | null>(null);
  const rotateRef = useRef<{
    id: string;
    kind: 'image' | 'creative';
    centerX: number;
    centerY: number;
    halfWidth: number;
    halfHeight: number;
    stageWidth: number;
    stageHeight: number;
    startAngle: number;
    rotation: number;
    recorded?: boolean;
  } | null>(null);
  const [historyPast, setHistoryPast] = useState<string[]>([]);
  const [historyFuture, setHistoryFuture] = useState<string[]>([]);
  const lastHistory = useRef({ key: '', time: 0 });
  const [creativeSelected, setCreativeSelected] = useState<string | null>(null);
  const currentCreative = creative.find(c => c.id === creativeSelected) || null;
  useEffect(() => {
    if (currentCreative && !frameId(currentCreative)) {
      onSelectCreativeLayer({
        id: currentCreative.id,
        kind: currentCreative.kind,
        value: currentCreative.value,
        fontFamily: currentCreative.fontFamily || 'Arial',
        color: currentCreative.color,
        fontSize: currentCreative.fontSize,
        width: currentCreative.width,
        rotation: currentCreative.rotation,
        flipped: currentCreative.flipped ?? false,
        opacity: currentCreative.opacity,
        locked: currentCreative.locked,
        bold: currentCreative.bold ?? true,
        italic: currentCreative.italic ?? false,
        underline: currentCreative.underline ?? false,
        textAlign: currentCreative.textAlign ?? 'left',
        fillColor: currentCreative.fillColor ?? '#7850eb',
        fillEnabled: currentCreative.fillEnabled ?? false,
        strokeWidth: currentCreative.strokeWidth ?? 3
      });
    } else {
      onSelectCreativeLayer(null);
    }
  }, [
    currentCreative?.id,
    currentCreative?.kind,
    currentCreative?.value,
    currentCreative?.fontFamily,
    currentCreative?.color,
    currentCreative?.fontSize,
    currentCreative?.width,
    currentCreative?.rotation,
    currentCreative?.flipped,
    currentCreative?.opacity,
    currentCreative?.locked,
    currentCreative?.bold,
    currentCreative?.italic,
    currentCreative?.underline,
    currentCreative?.textAlign,
    currentCreative?.fillColor,
    currentCreative?.fillEnabled,
    currentCreative?.strokeWidth
  ]);
  const lastEditSeq = useRef<number | null>(null);
  const lastCreativeSeq = useRef<number | null>(null);
  const lastCreativeEditSeq = useRef<number | null>(null);
  const lastImageEditSeq = useRef<number | null>(null);
  const lastHistorySeq = useRef<number | null>(null);
  const lastFrameSeq = useRef<number | null>(null);
  const lastBackgroundSeq = useRef<number | null>(null);
  const lastGroupFilterSeq = useRef<number | null>(null);
  const lastExportSeq = useRef(0);
  const [busy, setBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [hydrated, setHydrated] = useState(false);
  // Keep filter gallery selection synchronized with layer-history Undo/Redo.
  useEffect(() => {
    if (hydrated) onSelectGroupFilter(groupFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupFilter, hydrated]);


  const fileRef = useRef<HTMLInputElement>(null);
  const backgroundRef = useRef<HTMLInputElement>(null);
  const [background, setBackground] = useState<{ type: 'transparent' | 'color' | 'image'; color: string; url: string; assetId: number | null }>({ type: 'transparent', color: '#ffffff', url: '', assetId: null });

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  useEffect(() => { onSelectBackground({ type: background.type, color: background.color, url: background.url }); }, [background.type, background.color, background.url]);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; x: number; y: number; startX: number; startY: number; recorded?: boolean } | null>(null);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const suspended = useRef(false);
  const pendingSaveTimer = useRef<number | null>(null);
  const prevFingerprint = useRef('');
  const prevHistory = useRef('');
  const prevBg = useRef('');
  const prevCreative = useRef('');
  const prevFrame = useRef('none');
  const prevGroupFilter = useRef('original');
  const current = layers.find(l => l.id === selected) || null;
  useEffect(() => { if (!hydrated || selected || creativeSelected || !layers.length) return; const target = layers.find(l => l.visible && !l.locked) ?? layers.find(l => l.visible); if (target) setSelected(target.id); }, [hydrated, layers, selected, creativeSelected]);
  const stack = stackOrder(layers, creative);
  const rank = (id: string) => stack.findIndex(e => e.layer.id === id) + 1;
  useEffect(() => {
    onSelectImageLayer(current ? { id: current.id, name: current.name, width: current.width, opacity: current.opacity, locked: current.locked, isBase: current.x === 0 && current.y === 0 && current.width === 100 } : null);
  }, [current?.id, current?.name, current?.width, current?.opacity, current?.locked]);
  // Layer snapshots are local to the composition, preserving N3 objects/history.
  const currentSnapshot = JSON.stringify({ layers, creative, background, frame, groupFilter });
  const snapshotRef = useRef(currentSnapshot); snapshotRef.current = currentSnapshot;
  const recordHistory = (key: string) => {
    const now = Date.now();
    // Treat consecutive slider/text input changes as one user operation.
    if (lastHistory.current.key === key && now - lastHistory.current.time < 650) { lastHistory.current.time = now; return; }
    lastHistory.current = { key, time: now };
    const previous = snapshotRef.current;
    setHistoryPast(p => p.at(-1) === previous ? p : [...p.slice(-39), previous]); setHistoryFuture([]);
  };
  const restoreSnapshot = (json: string) => {
    try {
      const data = JSON.parse(json) as { layers: ImageLayer[]; creative: CreativeLayer[]; background: typeof background; frame: string; groupFilter?: string };
      setLayers(data.layers); setCreative(migrateFrame(data.layers, data.creative, data.frame)); setBackground(data.background); setFrame('none'); setGroupFilter(data.groupFilter ?? 'original');
      setSelected(prev => data.layers.some(l => l.id === prev) ? prev : (data.layers.find(l => l.visible && l.x === 0 && l.y === 0 && l.width === 100)?.id ?? null)); setCreativeSelected(null); setEditingInline(null);
    } catch (err) { console.error('Cannot restore layer snapshot', err); }
  };
  const undoLayer = () => {
    if (!historyPast.length) return;
    setHistoryFuture(v => [...v.slice(-39), snapshotRef.current]);
    restoreSnapshot(historyPast[historyPast.length - 1]); setHistoryPast(v => v.slice(0, -1)); lastHistory.current = { key: '', time: 0 };
    onStatus('Đã hoàn tác.');
  };
  const redoLayer = () => {
    if (!historyFuture.length) return;
    setHistoryPast(v => [...v.slice(-39), snapshotRef.current]);
    restoreSnapshot(historyFuture[historyFuture.length - 1]); setHistoryFuture(v => v.slice(0, -1)); lastHistory.current = { key: '', time: 0 };
    onStatus('Đã làm lại.');
  };
  useEffect(() => { onHistoryAvailability(historyPast.length > 0, historyFuture.length > 0); }, [historyPast.length, historyFuture.length, onHistoryAvailability]);
  useEffect(() => {
    if (!historyCommand || historyCommand.seq === lastHistorySeq.current) return; lastHistorySeq.current = historyCommand.seq;
    if (historyCommand.action === 'undo') undoLayer(); else redoLayer();
    // History is command-driven: react only to new command sequence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyCommand]);
  useEffect(() => {
    if (!frameCommand || frameCommand.seq === lastFrameSeq.current || !hydrated) return;
    lastFrameSeq.current = frameCommand.seq;
    try {
      const next=setFrameLayer(layers,creative,frameCommand.frame);
      if(next===creative)return;
      recordHistory('frame-' + Date.now()); setCreative(next); setFrame('none');
      const selectedFrame=next.find(l=>frameId(l));
      if(selectedFrame){setSelected(null);setCreativeSelected(selectedFrame.id);setEditingInline(null);}
      else if(frameId(currentCreative))setCreativeSelected(null);
      onStatus(selectedFrame?'Đã thêm khung dưới dạng lớp. Kéo thả trong bảng Các lớp để đổi thứ tự.':'Đã bỏ khung ảnh.');
    }catch(e){onStatus(e instanceof Error?e.message:'Không thể đổi khung ảnh.');}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameCommand, hydrated]);
  useEffect(() => {
    if (!backgroundCommand || backgroundCommand.seq === lastBackgroundSeq.current || !hydrated) return;
    lastBackgroundSeq.current = backgroundCommand.seq;
    if (backgroundCommand.type === 'image' && !background.url) { backgroundRef.current?.click(); return; }
    recordHistory('background'); setBackground(b => ({ ...b, type: backgroundCommand.type, color: backgroundCommand.color ?? b.color }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backgroundCommand, hydrated]);
  useEffect(() => {
    if (!groupFilterCommand || groupFilterCommand.seq === lastGroupFilterSeq.current || !hydrated) return;
    lastGroupFilterSeq.current = groupFilterCommand.seq;
    if (groupFilterCommand.filter !== groupFilter) { recordHistory('group-filter'); setGroupFilter(groupFilterCommand.filter); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupFilterCommand, hydrated]);
  useEffect(() => { if (!editingInline) return; inlineRef.current?.focus(); inlineRef.current?.select(); }, [editingInline]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as HTMLElement | null)?.closest('input,textarea,[contenteditable="true"]')) return;
      e.preventDefault(); spaceDown.current = true; setSpaceHeld(true);
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') { spaceDown.current = false; setSpaceHeld(false); panning.current = null; } };
    const blur = () => { spaceDown.current = false; setSpaceHeld(false); panning.current = null; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);
  const startPan = (e: PointerEvent<HTMLDivElement>) => {
    if (!spaceDown.current && e.button !== 1) return;
    e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    panning.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };
  const movePan = (e: PointerEvent<HTMLDivElement>) => {
    const v = panning.current; if (!v) return;
    setPan({ x: v.panX + e.clientX - v.x, y: v.panY + e.clientY - v.y });
  };
  const wheelZoom = (e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault(); onZoomChange(Math.min(1600, Math.max(50, zoom + (e.deltaY < 0 ? 4 : -4))));
  };
  const startResize = (
    e: PointerEvent<HTMLButtonElement>,
    id: string,
    kind: 'image' | 'creative',
    width: number,
    corner: ResizeCorner = 'ne'
  ) => {
    e.stopPropagation();
    e.preventDefault();

    const stage = stageRef.current;

    const creativeLayer = kind === 'creative'
      ? creative.find(l => l.id === id)
      : undefined;

    const layer = kind === 'image'
      ? layers.find(l => l.id === id)
      : creativeLayer;

    if (!stage || !layer || layer.locked || !layer.visible) return;

    const element = Array.from(
      stage.querySelectorAll<HTMLElement>('[data-n2-layer-id]')
    ).find(el => el.dataset.n2LayerId === id);

    if (!element) return;

    const rect = stage.getBoundingClientRect();
    const stageWidth = stage.clientWidth;
    const stageHeight = stage.clientHeight;

    if (!stageWidth || !stageHeight || !rect.width || !rect.height) return;
    if (!element.offsetWidth || !element.offsetHeight) return;

    e.currentTarget.setPointerCapture(e.pointerId);

    resizeRef.current = {
      id,
      kind,
      corner,
      clientX: e.clientX,
      clientY: e.clientY,
      width,
      fontSize: creativeLayer?.fontSize,
      stageWidth,
      stageHeight,
      scaleX: rect.width / stageWidth,
      scaleY: rect.height / stageHeight,
      box: {
        x: layer.x * stageWidth / 100,
        y: layer.y * stageHeight / 100,
        width: element.offsetWidth,
        height: element.offsetHeight,
        rotation: layer.rotation ?? 0,
        originX: kind === 'image' ? 0.5 : 0,
        originY: kind === 'image' ? 0.5 : 0
      }
    };
  };

  const moveResize = (e: PointerEvent<HTMLButtonElement>) => {
    const value = resizeRef.current;

    if (!value) return;

    const deltaX = (e.clientX - value.clientX) / value.scaleX;
    const deltaY = (e.clientY - value.clientY) / value.scaleY;

    if (!value.recorded) {
      if (Math.hypot(deltaX, deltaY) < 1) return;

      recordHistory('resize-' + value.id + '-' + Date.now());

      value.recorded = true;
    }

    const result = resizeFromCorner(
      value.box,
      value.corner,
      deltaX,
      deltaY,
      5 / value.width,
      200 / value.width
    );

    const patch = {
      x: result.x / value.stageWidth * 100,
      y: result.y / value.stageHeight * 100,
      width: value.width * result.scale
    };

    if (value.kind === 'image') {
      setLayers(items => items.map(l =>
        l.id === value.id && !l.locked
          ? { ...l, ...patch }
          : l
      ));
    } else {
      setCreative(items => items.map(l =>
        l.id === value.id && !l.locked
          ? {
            ...l,
            ...patch,
            ...((l.kind === 'text' || l.kind === 'sticker')
              && value.fontSize !== undefined
              ? {
                fontSize: Math.max(
                  1,
                  value.fontSize * result.scale
                )
              }
              : {})
          }
          : l
      ));
    }
  };
  // V4.7: one authoritative photo for aspect ratio, native resolution and PNG export.
  // Previously preview selected the first 100% image while export selected the last:
  // in multi-layer projects this could use the wrong source dimensions.
  const startRotate = (
    e: PointerEvent<HTMLButtonElement>,
    id: string,
    kind: 'image' | 'creative'
  ) => {
    e.stopPropagation();
    e.preventDefault();

    const stage = stageRef.current;

    const layer = kind === 'image'
      ? layers.find(l => l.id === id)
      : creative.find(l => l.id === id);

    if (!stage || !layer || layer.locked || !layer.visible) return;

    const element = Array.from(
      stage.querySelectorAll<HTMLElement>('[data-n2-layer-id]')
    ).find(el => el.dataset.n2LayerId === id);

    if (!element) return;

    const rect = stage.getBoundingClientRect();
    const stageWidth = stage.clientWidth;
    const stageHeight = stage.clientHeight;

    if (!stageWidth || !stageHeight || !rect.width || !rect.height) return;

    const halfWidth = element.offsetWidth / 2;
    const halfHeight = element.offsetHeight / 2;
    const rotation = layer.rotation ?? 0;

    const offset = kind === 'creative'
      ? rotateVector(halfWidth, halfHeight, rotation)
      : { x: halfWidth, y: halfHeight };

    const centerX = layer.x * stageWidth / 100 + offset.x;
    const centerY = layer.y * stageHeight / 100 + offset.y;

    const pointerX = (e.clientX - rect.left) * stageWidth / rect.width;
    const pointerY = (e.clientY - rect.top) * stageHeight / rect.height;

    e.currentTarget.setPointerCapture(e.pointerId);

    rotateRef.current = {
      id,
      kind,
      centerX,
      centerY,
      halfWidth,
      halfHeight,
      stageWidth,
      stageHeight,
      startAngle: Math.atan2(
        pointerY - centerY,
        pointerX - centerX
      ),
      rotation
    };
  };

  const moveRotate = (e: PointerEvent<HTMLButtonElement>) => {
    const value = rotateRef.current;
    const rect = stageRef.current?.getBoundingClientRect();

    if (!value || !rect || !rect.width || !rect.height) return;

    const pointerX =
      (e.clientX - rect.left) * value.stageWidth / rect.width;

    const pointerY =
      (e.clientY - rect.top) * value.stageHeight / rect.height;

    const angle = Math.atan2(
      pointerY - value.centerY,
      pointerX - value.centerX
    );

    const delta = (angle - value.startAngle) * 180 / Math.PI;

    const rotation = Math.round(
      ((value.rotation + delta + 180) % 360 + 360) % 360 - 180
    );

    if (!value.recorded) {
      if (rotation === value.rotation) return;

      recordHistory('rotate-' + value.id + '-' + Date.now());
      value.recorded = true;
    }

    if (value.kind === 'image') {
      setLayers(items => items.map(l =>
        l.id === value.id && !l.locked
          ? { ...l, rotation }
          : l
      ));
    } else {
      const offset = rotateVector(
        value.halfWidth,
        value.halfHeight,
        rotation
      );

      setCreative(items => items.map(l =>
        l.id === value.id && !l.locked
          ? {
            ...l,
            rotation,
            x: (value.centerX - offset.x) / value.stageWidth * 100,
            y: (value.centerY - offset.y) / value.stageHeight * 100
          }
          : l
      ));
    }
  };

  const endTransform = () => {
    resizeRef.current = null;
    rotateRef.current = null;
  };
  const storedComposition = isObj(sourceDocument?.n1Composition) ? sourceDocument.n1Composition : {};
  const storedPrimary = Number(storedComposition.primaryAssetId);
  const lastUpscale = isObj(storedComposition.lastUpscale) ? storedComposition.lastUpscale : null;
  const fullFrame = (l: ImageLayer) => l.visible && l.x === 0 && l.y === 0 && l.width === 100;
  const primaryPhoto = layers.find(l => fullFrame(l) && Number.isSafeInteger(storedPrimary) && storedPrimary > 0 && l.assetId === storedPrimary)
    || layers.find(l => fullFrame(l) && l.assetId === originalAssetId)
    || [...layers].reverse().find(fullFrame)
    || layers.find(l => l.visible);
  const topImageUrl = primaryPhoto?.url || null;
  const hasBasePhoto = (l: ImageLayer) => primaryPhoto?.id === l.id && fullFrame(l);
  useEffect(() => {
    if (!topImageUrl) { setNativePixels(null); return; }
    let current = true; setNativePixels(null);
    void loadImage(topImageUrl).then(img => {
      if (!current) return;
      setNativePixels({ width: img.naturalWidth, height: img.naturalHeight });
    }).catch(() => { if (current) setNativePixels(null); });
    return () => { current = false; };
  }, [topImageUrl]);
  const effectiveRatio = primaryPhoto?.cropRatio ?? ratio;
  const aspect = nativePixels && primaryPhoto ? cropAspect(effectiveRatio, nativePixels.width, nativePixels.height, primaryPhoto.rotation) :
    cropAspect(effectiveRatio, canvasWidth || 1024, canvasHeight || 1024);
  const baseCropGeometry = nativePixels && primaryPhoto && hasBasePhoto(primaryPhoto) ? cropGeometry(nativePixels.width, nativePixels.height, aspect, 1, primaryPhoto) : null;
  useEffect(() => { if (hydrated && primaryPhoto) onCropRatioChange(effectiveRatio); }, [effectiveRatio, primaryPhoto?.id, hydrated]);
  const patchCrop = (patch: Partial<ImageLayer>, key: string) => {
    if (!primaryPhoto || !hasBasePhoto(primaryPhoto) || primaryPhoto.locked || !hydrated) return;
    if (Object.entries(patch).every(([k, v]) => primaryPhoto[k as keyof ImageLayer] === v)) return;
    recordHistory(key); setLayers(items => items.map(l => l.id === primaryPhoto.id ? { ...l, ...patch } : l));
  };
  const cropStyle = (l: ImageLayer) => {
    if (!baseCropGeometry) return {};
    const g = baseCropGeometry;
    return {
      left: '50%', top: '50%', width: `${g.drawWidth / aspect * 100}%`, height: `${g.drawHeight * 100}%`, objectFit: 'fill' as const,
      transform: `translate(-50%,-50%) ${imageTransform(l)} translate(${g.offsetX / g.drawWidth * 100}%,${g.offsetY / g.drawHeight * 100}%)`
    };
  };
  const selectImage = (l: ImageLayer) => { setCreativeSelected(null); setSelected(l.id); onSelectImageEdits({ rotation: l.rotation ?? 0, flipped: l.flipped ?? false, brightness: l.brightness ?? 100, contrast: l.contrast ?? 100, saturation: l.saturation ?? 100, lux: l.lux ?? 100, blur: l.blur ?? 0, temperature: l.temperature ?? 0, highlights: l.highlights ?? 100 }, { assetId: l.assetId, url: l.url, name: l.name }); };
  useEffect(() => {
    if (!hydrated || !current) return;
    onSelectImageEdits({ rotation: current.rotation ?? 0, flipped: current.flipped ?? false, brightness: current.brightness ?? 100, contrast: current.contrast ?? 100, saturation: current.saturation ?? 100, lux: current.lux ?? 100, blur: current.blur ?? 0, temperature: current.temperature ?? 0, highlights: current.highlights ?? 100 }, { assetId: current.assetId, url: current.url, name: current.name });
  }, [hydrated, current?.id, current?.assetId, current?.url, current?.name, current?.rotation, current?.flipped, current?.brightness, current?.contrast, current?.saturation, current?.lux, current?.blur, current?.temperature, current?.highlights]);
  useEffect(() => {
    if (!editCommand || lastEditSeq.current === editCommand.seq || !hydrated) return; lastEditSeq.current = editCommand.seq;
    const ratioPatch = (editCommand.patch as { ratio?: unknown }).ratio;
    if (typeof ratioPatch === 'string') {
      if (!primaryPhoto || !hasBasePhoto(primaryPhoto) || primaryPhoto.locked) { onStatus('Hãy chọn ảnh chính chưa khóa trước khi cắt.'); return; }
      patchCrop({ cropRatio: ratioPatch }, 'crop-ratio-' + Date.now()); return;
    }
    if (!selected) return;
    const patch = Object.fromEntries(Object.entries(editCommand.patch).filter(([key]) => ['rotation', 'flipped', 'preset', 'brightness', 'contrast', 'saturation', 'lux', 'blur', 'temperature', 'highlights'].includes(key)));
    if (current && !current.locked && Object.keys(patch).some(k => current[k as keyof ImageLayer] !== patch[k])) { recordHistory('image-edits-' + Object.keys(patch).sort().join(',')); setLayers(prev => prev.map(l => l.id === selected && !l.locked ? { ...l, ...patch } : l)); }
  }, [editCommand, selected, hydrated]);
  const addCreativeItem = (command: {seq:number; kind:'text'|'sticker'|'shape'; value:string; fontFamily?:string}, point?: {x:number;y:number}) => {
    if (!hydrated || !ready || busy) return;
    const item: CreativeLayer = { id: `creative-${command.seq}`, kind: command.kind, value: command.value, name: command.kind === 'text' ? 'Văn bản' : command.kind === 'shape' ? 'Hình khối' : 'Sticker', x: point?.x ?? 35, y: point?.y ?? 35, width: command.kind === 'text' ? 45 : 20, fontSize: command.kind === 'sticker' ? 64 : 42, color: '#22283b', rotation: 0, visible: true, locked: false, opacity: 100, fontFamily: command.fontFamily || 'Arial' };
    recordHistory('create-' + item.id); const order = stackOrder(layers, creative); const ranks = new Map(order.map((e, i) => [e.layer.id, i])); item.z = order.length; setLayers(v => v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z }))); setCreative(prev => [...prev.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z })), item]); setSelected(null); setCreativeSelected(item.id); setEditingInline(null); onStatus(item.kind === 'text' ? 'Đã thêm chữ. Kéo để di chuyển, nhấp đúp để sửa.' : 'Đã thêm lớp. Kéo để di chuyển.');
  };
  useEffect(() => {
    if (!creativeCommand || lastCreativeSeq.current === creativeCommand.seq || !hydrated || !ready || busy) return;
    lastCreativeSeq.current = creativeCommand.seq;
    addCreativeItem(creativeCommand);
  }, [creativeCommand, hydrated, ready, busy]);
  const canDropCreative = hydrated && ready && !busy && !selectionMode && !cropMode && !drawingSettings && !props.regionSelection && !props.maskOverlay && !props.makeupFaceSelection && !faceStickerDraft;
  const onCreativeDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!canDropCreative || !e.dataTransfer.types.includes(CREATIVE_MIME)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  };
  const onCreativeDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes(CREATIVE_MIME)) return;
    e.preventDefault(); e.stopPropagation();
    if (!canDropCreative || !stageRef.current) return;
    const payload: CreativeDrop | null = readCreativeDrop(e.dataTransfer.getData(CREATIVE_MIME));
    if (!payload) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const point = dropPosition(e.clientX, e.clientY, rect, payload.kind);
    if (!point) return;
    addCreativeItem({...payload, seq: Date.now() + Math.random()}, point);
  };

  const updateCreative = (id: string, patch: Partial<CreativeLayer>) => { if (creative.find(l => l.id === id)?.locked && patch.locked === undefined && patch.visible === undefined) return; recordHistory('creative-' + id); setCreative(prev => prev.map(l => l.id === id ? { ...l, ...patch } : l)); };
  useEffect(() => {
    if (!creativeEditCommand || lastCreativeEditSeq.current === creativeEditCommand.seq || !hydrated) return;
    lastCreativeEditSeq.current = creativeEditCommand.seq;
    const item = creative.find(l => l.id === creativeEditCommand.id);
    if (!item || item.locked) return;
    const permitted = [
      'value',
      'fontFamily',
      'color',
      'fontSize',
      'width',
      'rotation',
      'flipped',
      'opacity',
      'bold',
      'italic',
      'underline',
      'textAlign',
      'fillColor',
      'fillEnabled',
      'strokeWidth'
    ];
    const patch = Object.fromEntries(Object.entries(creativeEditCommand.patch).filter(([key]) => permitted.includes(key))) as Partial<CreativeLayer>;
    if (item.kind === 'sticker' && typeof patch.width === 'number') {
      patch.fontSize = Math.max(
        10,
        Math.min(
          500,
          item.fontSize * patch.width / Math.max(5, item.width)
        )
      );
    }

    if (Object.keys(patch).length) {
      updateCreative(item.id, patch);
    }
  }, [creativeEditCommand, hydrated]);
  useEffect(() => {
    if (!ready || !sourceDocument) return;
    const existing = readComposition(sourceDocument);
    const editor = isObj(sourceDocument.n1Editor) ? sourceDocument.n1Editor : {};
    const legacyEdits = isObj(editor.edits) ? editor.edits : {};
    const legacyRatio = typeof legacyEdits.ratio === 'string' ? legacyEdits.ratio : 'Tự do';
    const initial = (existing.length ? existing : (originalAssetId && originalUrl ? [newLayer({ assetId: originalAssetId, url: originalUrl, originalFileName: originalName }, 100)] : [])).map(l => ({ ...l, cropRatio: l.cropRatio ?? legacyRatio }));
    setLayers(initial); setSelected(initial.find(l => l.assetId === originalAssetId)?.id || initial.at(-1)?.id || null); prevFingerprint.current = JSON.stringify(existing);
    const composition = isObj(sourceDocument.n1Composition) ? sourceDocument.n1Composition : {};
    const savedCreative = Array.isArray(composition.creative) ? composition.creative.filter(isObj).filter(v => ['text', 'shape', 'sticker'].includes(String(v.kind))).map(v => ({ ...v, id: String(v.id), kind: String(v.kind), value: String(v.value ?? ''), name: String(v.name ?? ''), x: Number(v.x ?? 25), y: Number(v.y ?? 25), width: Number(v.width ?? 35), fontSize: Number(v.fontSize ?? 42), color: String(v.color ?? '#ffffff'), rotation: Number(v.rotation ?? 0), visible: v.visible !== false, locked: v.locked === true, opacity: Number(v.opacity ?? 100), fontFamily: String(v.fontFamily ?? 'Arial') }) as CreativeLayer) : [];
    const legacyFrame=typeof composition.frame === 'string' ? composition.frame : 'none';
    setCreative(migrateFrame(initial,savedCreative,legacyFrame)); prevCreative.current = JSON.stringify(savedCreative); setFrame('none'); prevFrame.current=legacyFrame;
    const restoredGroupFilter = typeof composition.groupFilter === 'string' && Object.prototype.hasOwnProperty.call(FILTER_MAP, composition.groupFilter) ? composition.groupFilter : 'original';
    setGroupFilter(restoredGroupFilter); prevGroupFilter.current = restoredGroupFilter; onSelectGroupFilter(restoredGroupFilter);
    const bg = isObj(sourceDocument.n1Composition) ? sourceDocument.n1Composition.background : null;
    if (isObj(bg)) setBackground({ type: bg.type === 'color' || bg.type === 'image' ? bg.type : 'transparent', color: typeof bg.color === 'string' ? bg.color : '#ffffff', url: typeof bg.url === 'string' ? bg.url : '', assetId: typeof bg.assetId === 'number' ? bg.assetId : null });

    prevBg.current = JSON.stringify(isObj(sourceDocument.n1Composition) ? sourceDocument.n1Composition.background ?? null : null);
    const savedHistory = isObj(composition.editorHistory) ? composition.editorHistory : {};
    const savedPast = readHistory(savedHistory.past), savedFuture = readHistory(savedHistory.future);
    setHistoryPast(savedPast); setHistoryFuture(savedFuture); prevHistory.current = JSON.stringify(packHistory(savedPast, savedFuture)); setPan({ x: 0, y: 0 }); setHydrated(true);
    // Hydrate only when opening a different project, not every time n1Editor autosaves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, ready]);
  const persistComposition = async () => {
    if (!ready || !hydrated) return;
    const snapshot = layers.map(l => ({ ...l })), bg = { ...background }, cre = creative.map(c => ({ ...c }));
    const history = packHistory(historyPast, historyFuture);
    const fp = JSON.stringify(snapshot), bgFp = JSON.stringify(bg), creFp = JSON.stringify(cre), histFp = JSON.stringify(history);
    const next = writeQueue.current.catch(() => { }).then(async () => {
      if (fp === prevFingerprint.current && bgFp === prevBg.current && creFp === prevCreative.current && frame === prevFrame.current && groupFilter === prevGroupFilter.current && histFp === prevHistory.current) return;
      await editorStateApi.update(projectId, latest => ({ ...latest, n1Composition: { ...(isObj(latest.n1Composition) ? latest.n1Composition : {}), version: 1, layers: snapshot, background: bg, creative: cre, frame, groupFilter, editorHistory: history } }));
      prevFingerprint.current = fp; prevBg.current = bgFp; prevCreative.current = creFp; prevFrame.current = frame; prevGroupFilter.current = groupFilter; prevHistory.current = histFp;
    });
    writeQueue.current = next; await next;
  };
  const latestPersist = useRef(persistComposition); latestPersist.current = persistComposition;
  useEffect(() => {
    if (!ready || !hydrated || suspended.current) return;
    if (JSON.stringify(layers) === prevFingerprint.current && JSON.stringify(background) === prevBg.current && JSON.stringify(creative) === prevCreative.current && frame === prevFrame.current && groupFilter === prevGroupFilter.current && JSON.stringify(packHistory(historyPast, historyFuture)) === prevHistory.current) return;
    setSaveStatus('Đang chờ lưu...');
    const timer = window.setTimeout(() => { pendingSaveTimer.current = null; if (suspended.current) return; setSaveStatus('Đang lưu...'); void latestPersist.current().then(() => setSaveStatus('Đã lưu thay đổi')).catch(() => setSaveStatus('Chưa lưu được các lớp — hãy thử lại')); }, 850);
    pendingSaveTimer.current = timer;
    return () => { window.clearTimeout(timer); if (pendingSaveTimer.current === timer) pendingSaveTimer.current = null; };
  }, [layers, background, creative, frame, groupFilter, historyPast, historyFuture, projectId, ready, hydrated]);
  const flushLayers = async () => {
    if (!ready || !hydrated) return;
    if (pendingSaveTimer.current) { window.clearTimeout(pendingSaveTimer.current); pendingSaveTimer.current = null; }
    await latestPersist.current();
  };
  /** N5 Tool Adapter: one atomic N1 composition write, retaining editable layers and Undo. */
  const applyN5Commands = async (steps: Step[], expectedStateVersion: number) => {
    if (!ready || !hydrated) throw new Error('Editor chưa tải xong. Hãy chờ ảnh hiện ra.');
    // Fully validate/prepare all operations before mutating either React state or MySQL.
    const next = applyEditableCommands({ layers, creative, background, frame, groupFilter }, steps, selected);
    await flushLayers();
    const version = await geminiJobsApi.context(projectId);
    if (version.stateVersion !== expectedStateVersion)
      throw new Error('Project đã thay đổi kể từ lúc tạo bản xem trước. Hãy nhập lại lệnh để tránh ghi đè.');
    const latest = await editorStateApi.load(projectId);
    const composition = isObj(latest.n1Composition) ? latest.n1Composition : {};
    await editorStateApi.save(projectId, {
      ...latest, n1Composition: {
        ...composition, version: 1,
        layers: next.layers, creative: next.creative, background: next.background,
        frame: next.frame, groupFilter: next.groupFilter, editorHistory: packHistory([...historyPast, snapshotRef.current], [])
      }
    }, expectedStateVersion);
    // The persisted write succeeded; now publish one undoable N1 editor operation.
    recordHistory('n5-' + Date.now()); prevHistory.current = JSON.stringify(packHistory([...historyPast, snapshotRef.current], []));
    setLayers(next.layers); setCreative(next.creative); setBackground(next.background);
    setFrame(next.frame); setGroupFilter(next.groupFilter);
    prevFingerprint.current = JSON.stringify(next.layers);
    prevBg.current = JSON.stringify(next.background);
    prevCreative.current = JSON.stringify(next.creative);
    prevFrame.current = next.frame;
    prevGroupFilter.current = next.groupFilter;
    onStatus(`Đã thực hiện ${steps.length} thao tác bằng công cụ Editor, giữ nguyên các layer và Undo/Redo.`);
  };
  const facePlacementFor = (draft: FaceDraft | null) => {
    if (!draft || !hydrated || !ready || !current || current.locked || !current.visible || draft.projectId !== projectId || draft.assetId !== current.assetId || draft.layerId !== current.id) return [];
    return placeStickers(draft, current, aspect, hasBasePhoto(current));
  };
  const facePlacements = facePlacementFor(faceStickerDraft);
  const makeupSelection = props.makeupFaceSelection;

  const makeupSourceUrl = makeupSelection && current
    && current.id === makeupSelection.layerId
    && current.assetId === makeupSelection.assetId
    && current.visible && !current.locked
    ? current.url : null;

  const [makeupImageSize, setMakeupImageSize] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    setMakeupImageSize(null);
    if (!makeupSourceUrl) return;

    let cancelled = false;
    const img = new window.Image();

    img.onload = () => {
      if (cancelled) return;
      setMakeupImageSize({
        url: makeupSourceUrl,
        width: img.naturalWidth,
        height: img.naturalHeight
      });
    };

    img.onerror = () => {
      if (!cancelled) setMakeupImageSize(null);
    };

    img.src = makeupSourceUrl;

    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [makeupSourceUrl]);

  const makeupFaceBoxes = hydrated && ready && makeupSelection
    && current && makeupSourceUrl && makeupImageSize
    && makeupImageSize.url === makeupSourceUrl
    ? createFaceSelectionBoxes(
      makeupSelection.faces,
      current,
      makeupImageSize.width,
      makeupImageSize.height,
      aspect,
      hasBasePhoto(current)
    )
    : [];
  const addFaceStickers = (draft: FaceDraft) => {
    const placements = facePlacementFor(draft); if (!placements.length) return false;
    const ranks = new Map(stack.map((entry, i) => [entry.layer.id, i]));
    const next: CreativeLayer[] = placements.map((v, i) => ({ id: `face-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`, kind: 'shape', value: v.value, name: `${v.name} · Mặt ${v.faceIndex + 1}`, x: v.x, y: v.y, width: v.width, rotation: v.rotation, opacity: v.opacity, color: '#ffffff', fontSize: 42, visible: true, locked: false, z: stack.length + i }));
    recordHistory('face-sticker-' + Date.now());
    setLayers(v => v.map(l => ({ ...l, z: ranks.get(l.id) ?? l.z })));
    setCreative(v => [...v.map(l => ({ ...l, z: ranks.get(l.id) ?? l.z })), ...next]);
    onStatus(`Đã thêm ${next.length} hiệu ứng khuôn mặt.`); return true;
  };
  const getMaskSourceKey = (): string | null => {
    if (
      !hydrated ||
      !ready ||
      !current ||
      current.locked ||
      !current.visible ||
      !current.assetId ||
      !current.url ||
      current.url.startsWith('blob:')
    ) {
      return null;
    }

    return JSON.stringify([
      projectId,
      current.id,
      current.assetId,
      current.url,
      current.x,
      current.y,
      current.width,
      current.rotation ?? 0,
      current.flipped ?? false,
      current.cropX ?? .5,
      current.cropY ?? .5,
      current.cropZoom ?? 1,
      current.cropRatio,
      aspect,
      hasBasePhoto(current)
    ]);
  };
    const exportSourceMask = async (
    mask: MaskData,
    expectedKey: string
  ) => {
    const sourceKey = getMaskSourceKey();

    if (!current || !sourceKey || sourceKey !== expectedKey) {
      throw new Error('Layer ảnh đã thay đổi hoặc không khả dụng.');
    }

    const photo = { ...current };
    const sourceAspect = aspect;
    const isBase = hasBasePhoto(current);

    const image = await loadImage(photo.url);

    if (
      isBase &&
      (
        nativePixels?.width !== image.naturalWidth ||
        nativePixels?.height !== image.naturalHeight
      )
    ) {
      throw new Error('Kích thước ảnh nguồn chưa đồng bộ.');
    }

    const blob = await exportSourceMaskPng(
      mask,
      photo,
      image.naturalWidth,
      image.naturalHeight,
      sourceAspect,
      isBase
    );

    if (
      layerBridgeRef.current.getMaskSourceKey?.() !== sourceKey
    ) {
      throw new Error('Layer ảnh đã thay đổi trong khi xuất Mask.');
    }

    return {
      blob,
      projectId,
      assetId: photo.assetId,
      layerId: photo.id,
      width: image.naturalWidth,
      height: image.naturalHeight,
      sourceKey
    };
  };
  layerBridgeRef.current = {
    getMaskSourceKey,
    exportSourceMask,
    addFaceStickers, flush: flushLayers, prepare: async () => { suspended.current = true; await flushLayers(); }, resume: () => { suspended.current = false; }, renderPng: () => exportPng(false), pickImage: () => fileRef.current?.click(), pickBackground: () => backgroundRef.current?.click(), applyCommands: applyN5Commands,
    addExistingImage: a => { if (!hydrated || !ready || a.projectId !== projectId) return; const l = newLayer({ assetId: a.assetId, url: a.url, originalFileName: a.originalFileName ?? null }, layers.length ? 50 : 100); recordHistory('library-' + Date.now()); const ranks = new Map(stack.map((e, i) => [e.layer.id, i])); l.z = stack.length; setLayers(v => [...v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z })), l]); setCreative(v => v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z }))); selectImage(l); onStatus('Đã thêm ảnh từ thư viện.'); },
    replaceExistingImage: (a, sourceId, layerId) => { if (!hydrated || a.projectId !== projectId || !current || current.locked || !current.visible || current.assetId !== sourceId || current.id !== layerId) return false; const l = { ...current, assetId: a.assetId, url: a.url, name: a.originalFileName ?? current.name }; recordHistory('face-reshape-' + Date.now()); setLayers(v => v.map(x => x.id === l.id ? l : x)); selectImage(l); return true; },
    previewCommands: (steps) => exportPng(false, applyEditableCommands({ layers, creative, background, frame, groupFilter }, steps, selected))
  };
  // When the first image is uploaded after an initially empty Project, seed the canvas.
  useEffect(() => {
    if (!hydrated || !ready || !originalAssetId || !originalUrl) return;
    setLayers(items => items.length ? items : [{ ...newLayer({ assetId: originalAssetId, url: originalUrl, originalFileName: originalName }, 100), cropRatio: 'Tự do' }]);
  }, [hydrated, ready, originalAssetId, originalUrl, originalName]);
  const update = (id: string, patch: Partial<ImageLayer>) => { if (layers.find(l => l.id === id)?.locked && patch.locked === undefined && patch.visible === undefined) return; recordHistory('layer-' + id); setLayers(items => items.map(l => l.id === id ? { ...l, ...patch } : l)); };
  useEffect(() => {
    if (!imageLayerEditCommand || lastImageEditSeq.current === imageLayerEditCommand.seq || !hydrated) return;
    lastImageEditSeq.current = imageLayerEditCommand.seq;
    const photo = layers.find(x => x.id === imageLayerEditCommand.id);
    if (!photo || photo.locked) return;
    const patch = Object.fromEntries(Object.entries(imageLayerEditCommand.patch).filter(([key]) => ['name', 'width', 'opacity'].includes(key))) as Partial<ImageLayer>;
    if (photo.x === 0 && photo.y === 0 && photo.width === 100) delete patch.width;
    if (Object.keys(patch).length) update(photo.id, patch);
  }, [imageLayerEditCommand, hydrated]);
  const addFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file || !ready) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) { onStatus('Chỉ hỗ trợ ảnh JPG, PNG, WebP tối đa 20 MB'); return; }
    setBusy(true);
    try {
      const uploaded = await assetApi.upload(projectId, file, 'IMAGE');
      const l = newLayer(uploaded); recordHistory('add-image'); const order = stackOrder(layers, creative); const ranks = new Map(order.map((e, i) => [e.layer.id, i])); l.z = order.length; setLayers(v => [...v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z })), l]); setCreative(v => v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z }))); selectImage(l);
      onStatus('Đã thêm lớp ảnh.');
    } catch (err) { console.error(err); onStatus('Thêm layer thất bại. Kiểm tra quyền Project hoặc Cloudinary.'); }
    finally { setBusy(false); }
  };
  const addBackgroundFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file || !ready) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) { onStatus('Nền chỉ hỗ trợ JPG, PNG, WebP tối đa 20 MB'); return; }
    setBusy(true);
    try { const uploaded = await assetApi.upload(projectId, file, 'IMAGE'); recordHistory('new-background'); setBackground({ type: 'image', color: '#ffffff', url: uploaded.url, assetId: uploaded.assetId }); onStatus('Đã tải ảnh nền vào Project. Nếu chưa nhìn thấy nền mới, hãy xóa nền ảnh chính bằng AI và áp dụng kết quả để lộ nền bên dưới.'); }
    catch (err) { console.error(err); onStatus('Không tải được ảnh nền lên Project.'); } finally { setBusy(false); }
  };
  const deleteLayer = (id: string) => { recordHistory('delete-layer'); setLayers(v => v.filter(l => l.id !== id)); setSelected(v => v === id ? null : v); setDeleteTarget(null); };
  const onDragStart = (e: PointerEvent<HTMLElement>, layer: ImageLayer) => {
    if (layer.locked) { selectImage(layer); return; } if (hasBasePhoto(layer)) { selectImage(layer); return; } e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: layer.id, x: e.clientX, y: e.clientY, startX: layer.x, startY: layer.y }; selectImage(layer);
  };
  const onDragMove = (e: PointerEvent<HTMLElement>) => {
    const d = dragRef.current, rect = stageRef.current?.getBoundingClientRect(); if (!d || !rect || rect.width <= 0 || rect.height <= 0) return;
    if (!d.recorded) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 1) return; recordHistory('drag-image-' + Date.now()); d.recorded = true; }
    setLayers(items => items.map(l => l.id === d.id ? { ...l, x: d.startX + (e.clientX - d.x) / rect.width * 100, y: d.startY + (e.clientY - d.y) / rect.height * 100 } : l));
  };
  const creativeDragRef = useRef<{ id: string; x: number; y: number; startX: number; startY: number; recorded?: boolean } | null>(null);
  const dragCreativeStart = (e: PointerEvent<HTMLDivElement>, l: CreativeLayer) => { if (e.button !== 0 || spaceHeld) return; if (l.locked) { setSelected(null); setCreativeSelected(l.id); return; } setEditingInline(null); e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); creativeDragRef.current = { id: l.id, x: e.clientX, y: e.clientY, startX: l.x, startY: l.y }; setSelected(null); setCreativeSelected(l.id); };
  const dragCreativeMove = (e: PointerEvent<HTMLDivElement>) => { const d = creativeDragRef.current, rect = stageRef.current?.getBoundingClientRect(); if (!d || !rect || rect.width <= 0 || rect.height <= 0) return; if (!d.recorded) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 1) return; recordHistory('drag-creative-' + Date.now()); d.recorded = true; } setCreative(items => items.map(l => l.id === d.id ? { ...l, x: d.startX + (e.clientX - d.x) / rect.width * 100, y: d.startY + (e.clientY - d.y) / rect.height * 100 } : l)); };
  const move = (id: string, delta: number) => {
    const copy = stackOrder(layers, creative), index = copy.findIndex(e => e.layer.id === id), at = index + delta;
    if (index < 0 || at < 0 || at >= copy.length || copy[index].layer.locked) return;
    recordHistory('order-' + Date.now());[copy[index], copy[at]] = [copy[at], copy[index]];
    const ranks = new Map(copy.map((e, i) => [e.layer.id, i]));
    setLayers(v => v.map(l => ({ ...l, z: ranks.get(l.id) }))); setCreative(v => v.map(l => ({ ...l, z: ranks.get(l.id) })));
  };
  const startLayerDrag = (
    e: DragEvent<HTMLDivElement>,
    id: string
  ) => {
    const entry = stack.find(item => item.layer.id === id);

    if (!entry || entry.layer.locked) {
      e.preventDefault();
      return;
    }

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);

    setDraggingLayerId(id);
    setDropTarget(null);
  };

  const overLayerDrag = (
    e: DragEvent<HTMLDivElement>,
    id: string
  ) => {
    if (!draggingLayerId || draggingLayerId === id) {
      setDropTarget(null);
      return;
    }

    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const rect = e.currentTarget.getBoundingClientRect();

    setDropTarget({
      id,
      position: e.clientY < rect.top + rect.height / 2
        ? 'above'
        : 'below'
    });
  };

  const endLayerDrag = () => {
    setDraggingLayerId(null);
    setDropTarget(null);
  };

  const dropLayer = (
    e: DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const sourceId = draggingLayerId;

    endLayerDrag();

    if (!sourceId || sourceId === targetId) return;

    const order = stackOrder(layers, creative).reverse();

    const sourceIndex = order.findIndex(
      item => item.layer.id === sourceId
    );

    if (sourceIndex < 0 || order[sourceIndex].layer.locked) return;

    const [item] = order.splice(sourceIndex, 1);

    const targetIndex = order.findIndex(
      entry => entry.layer.id === targetId
    );

    if (targetIndex < 0) return;

    const rect = e.currentTarget.getBoundingClientRect();

    const above = e.clientY < rect.top + rect.height / 2;

    order.splice(
      above ? targetIndex : targetIndex + 1,
      0,
      item
    );

    const newOrder = order.reverse();

    if (newOrder.every((entry, i) =>
      entry.layer.id === stack[i]?.layer.id
    )) return;

    const ranks = new Map(
      newOrder.map((entry, i) => [entry.layer.id, i])
    );

    recordHistory('drag-layer-' + Date.now());

    setLayers(items => items.map(l => ({
      ...l,
      z: ranks.get(l.id)
    })));

    setCreative(items => items.map(l => ({
      ...l,
      z: ranks.get(l.id)
    })));

    onStatus('Đã thay đổi thứ tự lớp.');
  };
  const moveToEdge = (
    id: string,
    direction: 'top' | 'bottom'
  ) => {
    const order = stackOrder(layers, creative);
    const index = order.findIndex(e => e.layer.id === id);

    if (index < 0 || order[index].layer.locked) return;

    const target = direction === 'top' ? order.length - 1 : 0;

    if (index === target) return;

    recordHistory('order-edge-' + Date.now());

    const [item] = order.splice(index, 1);

    if (direction === 'top') {
      order.push(item);
    } else {
      order.unshift(item);
    }

    const ranks = new Map(
      order.map((e, i) => [e.layer.id, i])
    );

    setLayers(items => items.map(l => ({
      ...l,
      z: ranks.get(l.id)
    })));

    setCreative(items => items.map(l => ({
      ...l,
      z: ranks.get(l.id)
    })));
  };
  const duplicateCreative = (id: string) => {
    const source = creative.find(l => l.id === id);

    if (!source || source.locked || frameId(source)) return;

    const order = stackOrder(layers, creative);
    const index = order.findIndex(e => e.layer.id === id);

    if (index < 0) return;

    const duplicate: CreativeLayer = {
      ...source,
      id: `creative-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name: `${source.name} - Bản sao`,
      x: source.x + 3,
      y: source.y + 3,
      z: index + 1
    };

    const ranks = new Map(
      order.map((entry, i) => [
        entry.layer.id,
        i > index ? i + 1 : i
      ])
    );

    recordHistory('duplicate-' + duplicate.id);

    setLayers(items => items.map(l => ({
      ...l,
      z: ranks.get(l.id)
    })));

    setCreative(items => [
      ...items.map(l => ({
        ...l,
        z: ranks.get(l.id)
      })),
      duplicate
    ]);

    setEditingInline(null);
    setSelected(null);
    setCreativeSelected(duplicate.id);

    onStatus('Đã nhân bản lớp.');
  };
  const duplicateImage = (id: string) => {
    const source = layers.find(l => l.id === id);

    if (!source || source.locked) return;

    const order = stackOrder(layers, creative);
    const index = order.findIndex(e => e.layer.id === id);

    if (index < 0) return;

    const duplicate: ImageLayer = {
      ...source,
      id: `layer-${source.assetId}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name: `${source.name} - Bản sao`,
      x: source.x + 3,
      y: source.y + 3,
      z: index + 1
    };

    const ranks = new Map(
      order.map((entry, i) => [
        entry.layer.id,
        i > index ? i + 1 : i
      ])
    );

    recordHistory('duplicate-' + duplicate.id);

    setLayers(items => [
      ...items.map(l => ({
        ...l,
        z: ranks.get(l.id)
      })),
      duplicate
    ]);

    setCreative(items => items.map(l => ({
      ...l,
      z: ranks.get(l.id)
    })));

    setEditingInline(null);
    selectImage(duplicate);

    onStatus('Đã nhân bản lớp ảnh.');
  };
  const outputPixels = (() => {
    if (!nativePixels || !primaryPhoto) return null;
    if (!hasBasePhoto(primaryPhoto)) return { width: Math.max(1, canvasWidth || 1024), height: Math.max(1, Math.round((canvasWidth || 1024) / aspect)) };
    return cropOutput(nativePixels.width, nativePixels.height, aspect, primaryPhoto);
  })();
  const focusMakeupFace = (faceIndex: number) => {
    if (!makeupSelection || makeupSelection.disabled) return;

    const box = makeupFaceBoxes.find(b => b.faceIndex === faceIndex);
    const stage = stageRef.current;
    const shell = stage?.closest<HTMLElement>('.n1-layer-stage-shell');

    if (!box || !stage || !shell || zoom <= 0) return;

    const rect = stage.getBoundingClientRect();
    const shellRect = shell.getBoundingClientRect();

    const baseWidth = rect.width / (zoom / 100);
    const baseHeight = rect.height / (zoom / 100);

    const left = Math.max(0, Math.min(...box.corners.map(p => p.x)));
    const right = Math.min(1, Math.max(...box.corners.map(p => p.x)));
    const top = Math.max(0, Math.min(...box.corners.map(p => p.y)));
    const bottom = Math.min(1, Math.max(...box.corners.map(p => p.y)));

    const faceWidth = (right - left) * baseWidth;
    const faceHeight = (bottom - top) * baseHeight;

    if (faceWidth <= 0 || faceHeight <= 0) return;

    const centerX = (left + right) / 2;
    const centerY = (top + bottom) / 2;

    const nextZoom = Math.round(Math.min(
      1600,
      Math.max(100, Math.min(
        shellRect.width * .6 / faceWidth,
        shellRect.height * .6 / faceHeight
      ) * 100)
    ));

    const scale = nextZoom / 100;

    const stageCenterX = rect.left + rect.width / 2 - pan.x;
    const stageCenterY = rect.top + rect.height / 2 - pan.y;

    if (!makeupPreviousView.current) {
      makeupPreviousView.current = { zoom, pan: { ...pan } };
    }

    setPan({
      x: shellRect.left + shellRect.width / 2
        - stageCenterX - (centerX - .5) * baseWidth * scale,
      y: shellRect.top + shellRect.height / 2
        - stageCenterY - (centerY - .5) * baseHeight * scale
    });

    onZoomChange(nextZoom);
  };
  useEffect(() => {
    if (!makeupSelection || makeupSelection.selectedFaceIndex === null) {
      lastMakeupFace.current = null;
      return;
    }

    const faceIndex = makeupSelection.selectedFaceIndex;

    if (!makeupFaceBoxes.some(b => b.faceIndex === faceIndex)) return;

    const previous = lastMakeupFace.current;

    lastMakeupFace.current = {
      assetId: makeupSelection.assetId,
      layerId: makeupSelection.layerId,
      faceIndex
    };

    if (!previous || makeupSelection.disabled) return;

    if (
      previous.assetId === makeupSelection.assetId &&
      previous.layerId === makeupSelection.layerId &&
      previous.faceIndex !== faceIndex
    ) {
      focusMakeupFace(faceIndex);
    }
  });
  useEffect(() => {
    if (makeupSelection || !makeupPreviousView.current) return;

    const previous = makeupPreviousView.current;
    makeupPreviousView.current = null;
    lastMakeupFace.current = null;

    setPan(previous.pan);
    onZoomChange(previous.zoom);
  }, [makeupSelection, onZoomChange]);
  const showFullMakeupImage = () => {
    if (!makeupPreviousView.current) {
      makeupPreviousView.current = {
        zoom,
        pan: { ...pan }
      };
    }

    setPan({ x: 0, y: 0 });
    onZoomChange(100);
  };
  const zoomToNativePixels = () => {
    if (!nativePixels || !stageRef.current) { onStatus('Chưa đọc được pixel gốc để xem tỷ lệ 1:1.'); return; }
    const shownWidth = stageRef.current.getBoundingClientRect().width / (zoom / 100);
    if (shownWidth < 1) return;
    // 100% pixel means one native image pixel per CSS pixel, not "fit to view".
    onZoomChange(Math.min(1600, Math.max(50, Math.round(nativePixels.width / shownWidth * 100))));
    onStatus(`Xem pixel thật 1:1: ${nativePixels.width}×${nativePixels.height}. Giữ Space để kéo ảnh.`);
  };
  const exportPng = async (download = true, preview?: { layers: ImageLayer[]; creative: CreativeLayer[]; background: typeof background; frame: string; groupFilter: string }): Promise<Blob> => {
    const renderLayers = preview?.layers ?? layers, renderCreative = preview?.creative ?? creative;
    const renderBackground = preview?.background ?? background, renderFrame = preview?.frame ?? frame;
    const renderGroupFilter = preview?.groupFilter ?? groupFilter;
    if (!renderLayers.length && !renderCreative.length) throw new Error('Không có lớp ảnh để kết xuất'); setBusy(true);
    try {
      let w = Math.max(1, canvasWidth || 1024), h = Math.max(1, Math.round(w / aspect));
      const renderPhoto = renderLayers.find(l => l.id === primaryPhoto?.id && fullFrame(l));
      if (nativeResolution && renderPhoto) {
        const actual = await loadImage(renderPhoto.url);
        const renderAspect = cropAspect(renderPhoto.cropRatio ?? effectiveRatio, actual.naturalWidth, actual.naturalHeight, renderPhoto.rotation);
        ({ width: w, height: h } = cropOutput(actual.naturalWidth, actual.naturalHeight, renderAspect, renderPhoto));
      }
      if (w * h > 80000000) throw new Error('Export size exceeds 80 megapixels');
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas unavailable');
      if (renderBackground.type === 'color') { ctx.fillStyle = renderBackground.color; ctx.fillRect(0, 0, w, h); }
      if (renderBackground.type === 'image' && renderBackground.url) {
        const bg = await loadImage(renderBackground.url); const scale = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
        const bw = bg.naturalWidth * scale, bh = bg.naturalHeight * scale;
        ctx.drawImage(bg, (w - bw) / 2, (h - bh) / 2, bw, bh);
      }
      for (const entry of stackOrder(renderLayers, migrateFrame(renderLayers, renderCreative, renderFrame))) {
        if (!entry.layer.visible) continue;
        const template=entry.kind==='creative'?frameId(entry.layer):null;
        if(template){drawFrameLayer(ctx,template,w,h,entry.layer.opacity/100);continue;}
        if (entry.kind === 'image') {
          const l = entry.layer;
          const img = await loadImage(l.url); ctx.globalAlpha = l.opacity / 100;
          const dw = w * l.width / 100, dh = dw * img.naturalHeight / img.naturalWidth;
          ctx.save(); ctx.filter = imageFilter(l);
          if (l.id === renderPhoto?.id && hasBasePhoto(l)) {
            const g = cropGeometry(img.naturalWidth, img.naturalHeight, w, h, l);
            ctx.translate(w / 2, h / 2); ctx.rotate(g.angle); ctx.scale(l.flipped ? -1 : 1, 1);
            ctx.drawImage(img, g.offsetX - g.drawWidth / 2, g.offsetY - g.drawHeight / 2, g.drawWidth, g.drawHeight);
          } else {
            ctx.translate(w * l.x / 100 + dw / 2, h * l.y / 100 + dh / 2); ctx.rotate((l.rotation ?? 0) * Math.PI / 180); ctx.scale(l.flipped ? -1 : 1, 1);
            ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
          }
          ctx.restore();
        } else {
          const l = entry.layer; ctx.save(); ctx.globalAlpha = l.opacity / 100;
          ctx.translate(w * l.x / 100, h * l.y / 100); ctx.rotate(l.rotation * Math.PI / 180); ctx.fillStyle = l.color;
          if (l.kind === 'text' || l.kind === 'sticker') {
            const font = Math.max(1, Math.round(l.fontSize * w / 1024));
            const isText = l.kind === 'text';
            const bold = isText && (l.bold ?? true);
            const italic = isText && l.italic;
            const underline = isText && l.underline;
            const align = isText ? (l.textAlign ?? 'left') : 'left';

            const maxWidth = Math.max(10, w * l.width / 100);
            const lineHeight = font * 1.48;

            ctx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${font}px "${(l.fontFamily || 'Arial').replaceAll('"', '')}", sans-serif`;

            ctx.textBaseline = 'top';
            ctx.textAlign = align;

            const wrapped = wrapCreativeLines(ctx, l.value, maxWidth);

            const textX =
              align === 'center' ? maxWidth / 2 :
                align === 'right' ? maxWidth : 0;

            for (const [i, line] of wrapped.entries()) {
              const textY = i * lineHeight;

              if (l.kind === 'sticker' && l.flipped) {
                ctx.save();
                const lineWidth = ctx.measureText(line).width;
                ctx.translate(textX + lineWidth, textY);
                ctx.scale(-1, 1);
                ctx.fillText(line, 0, 0);
                ctx.restore();
              } else {
                ctx.fillText(line, textX, textY);
              }

              if (underline && line.length > 0) {
                const textWidth = ctx.measureText(line).width;

                const startX =
                  align === 'center' ? textX - textWidth / 2 :
                    align === 'right' ? textX - textWidth : textX;

                const underlineY = textY + font * 1.05;

                ctx.beginPath();
                ctx.strokeStyle = l.color;
                ctx.lineWidth = Math.max(1, font * 0.05);
                ctx.moveTo(startX, underlineY);
                ctx.lineTo(startX + textWidth, underlineY);
                ctx.stroke();
              }
            }
          }
          else {
            const size = w * l.width / 100; const ink = readInk(l.value); const face = readFaceSticker(l.value); ctx.scale(size / 100, size / 100); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
            if (face) { for (const part of face.parts) { const path = new Path2D(part.d); if (part.fill !== 'none') { ctx.fillStyle = part.fill; ctx.fill(path, 'evenodd'); } if (part.stroke && part.stroke !== 'none') { ctx.strokeStyle = part.stroke; ctx.lineWidth = part.sw ?? 2; ctx.stroke(path); } } }
            else {
              const path = new Path2D(
                ink ? inkPath(ink.points) : shapePath(l.value)
              );

              if (!ink && l.value !== 'line' && l.fillEnabled) {
                ctx.fillStyle = l.fillColor ?? '#7850eb';
                ctx.fill(path);
              }

              const strokeWidth = ink?.stroke ?? l.strokeWidth ?? 3;

              if (strokeWidth > 0) {
                ctx.strokeStyle = l.color;
                ctx.lineWidth = strokeWidth;
                ctx.lineJoin = 'round';
                ctx.lineCap = 'round';
                ctx.stroke(path);
              }
            }
          }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      // One global filter AFTER compositing: background, photos, text, stickers and frame.
      // Keep editable layer data; do not rasterize it into Project/Cloudinary.
      const groupCss = FILTER_MAP[renderGroupFilter] ?? 'none';
      if (groupCss !== 'none') {
        const merged = document.createElement('canvas'); merged.width = w; merged.height = h;
        const mergedCtx = merged.getContext('2d'); if (!mergedCtx) throw new Error('Group filter canvas unavailable');
        mergedCtx.filter = groupCss; mergedCtx.drawImage(canvas, 0, 0);
        ctx.clearRect(0, 0, w, h); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.drawImage(merged, 0, 0);
      }
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
      if (!blob) throw new Error('PNG export failed');
      if (download) {
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${projectName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'project'}.png`; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        onStatus(`Đã xuất ${w}×${h} PNG theo tên Project, gồm ảnh, chữ, sticker và nền.`);
      }
      return blob;
    } catch (err) { console.error(err); onStatus('Kết xuất ảnh ghép thất bại. Kiểm tra CORS của ảnh Cloudinary.'); throw err; }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!exportCommand || exportCommand === lastExportSeq.current || !hydrated) return; lastExportSeq.current = exportCommand; void exportPng().catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportCommand]);
  const addInk = (points: InkPoint[], width: number) => { if (!drawingSettings || !hydrated) return; const g = makeInk(points, drawingSettings.width, width, aspect); if (!g) return; const ranks = new Map(stack.map((e, i) => [e.layer.id, i])); const l: CreativeLayer = { ...g, id: `ink-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, kind: 'shape', name: 'Nét vẽ', color: drawingSettings.color, rotation: 0, fontSize: 42, visible: true, locked: false, opacity: drawingSettings.opacity * (drawingSettings.tool === 'highlighter' ? .35 : 1), z: stack.length }; recordHistory('ink-' + l.id); setLayers(v => v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z }))); setCreative(v => [...v.map(x => ({ ...x, z: ranks.get(x.id) ?? x.z })), l]); setSelected(null); setCreativeSelected(l.id); };
  const eraseInk = (points: InkPoint[], width: number) => {
    if (!drawingSettings || !hydrated || width <= 0) return;

    const radius = drawingSettings.width / 2 / width * 100;

    const replacements = new Map<string, CreativeLayer[]>();

    for (const layer of creative) {
      if (!layer.visible || layer.locked) continue;

      const parts = eraseInkSegments(
        layer,
        points,
        aspect,
        radius
      );

      if (parts === null) continue;

      replacements.set(
        layer.id,
        parts.map((value, index) => ({
          ...layer,
          id: index === 0
            ? layer.id
            : `ink-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          value
        }))
      );
    }

    if (!replacements.size) return;

    const ranks = new Map<string, number>();

    let z = 0;

    for (const entry of stack) {
      const parts = replacements.get(entry.layer.id);

      if (parts !== undefined) {
        for (const part of parts) {
          ranks.set(part.id, z++);
        }
      } else {
        ranks.set(entry.layer.id, z++);
      }
    }

    recordHistory('ink-erase-' + Date.now());

    setLayers(items => items.map(layer => ({
      ...layer,
      z: ranks.get(layer.id)
    })));

    setCreative(items => items.flatMap(layer =>
      (replacements.get(layer.id) ?? [layer]).map(part => ({
        ...part,
        z: ranks.get(part.id)
      }))
    ));

    setCreativeSelected(id =>
      id && replacements.get(id)?.length === 0
        ? null
        : id
    );

    onStatus('Đã tẩy phần nét vẽ được chọn.');
  };
  const cropReady = Boolean(cropMode && primaryPhoto && nativePixels && hasBasePhoto(primaryPhoto) && !primaryPhoto.locked && isQuarterTurn(primaryPhoto.rotation));
  return <>
    <input type="file" ref={fileRef} accept="image/png,image/jpeg,image/webp" hidden onChange={e => void addFile(e)} />
    <input type="file" ref={backgroundRef} accept="image/png,image/jpeg,image/webp" hidden onChange={e => void addBackgroundFile(e)} />
    {active && cropReady && primaryPhoto && nativePixels && <CropDialog key={`${primaryPhoto.id}-${primaryPhoto.assetId}-${primaryPhoto.rotation ?? 0}-${primaryPhoto.flipped ?? false}`} url={primaryPhoto.url} name={primaryPhoto.name} width={nativePixels.width} height={nativePixels.height} crop={{ ...primaryPhoto, cropRatio: effectiveRatio }} filter={imageFilter(primaryPhoto)} controlsHost={cropControlsHost} onClose={onCropClose} onApply={patch => { patchCrop(patch, 'crop-confirm-' + Date.now()); onCropClose(); }} />}
    {active && cropMode && !cropReady && primaryPhoto && <div className="lc-inline-message" role="status">{primaryPhoto?.locked ? 'Hãy mở khóa ảnh chính trước khi cắt.' : primaryPhoto && !isQuarterTurn(primaryPhoto.rotation) ? 'Crop kéo khung hiện hỗ trợ ảnh xoay theo góc 90°.' : 'Hãy mở ảnh chính và chờ tải kích thước.'} <button type="button" onClick={onCropClose}>Hủy</button></div>}
    {active && selectionMode && <div className="n5-selection-host" ref={onSelectionHost} />}
    {active && !selectionMode && (!cropMode || !primaryPhoto) && <div className={`n1-layer-stage-shell ${spaceHeld ? 'n1-pan-mode' : ''}`} onWheel={wheelZoom} onPointerDownCapture={startPan} onPointerMove={movePan} onPointerUp={() => { panning.current = null }} onPointerCancel={() => { panning.current = null }}>
      <div className="n1-native-resolution" role="status" aria-live="polite">
        {makeupSelection && makeupFaceBoxes.length > 0 && (
          <button
            type="button"
            onClick={showFullMakeupImage}
            title="Quay lại góc nhìn toàn bộ ảnh"
          >
            Xem toàn bộ ảnh
          </button>
        )}
        {nativePixels && outputPixels ? <>
          <span>Ảnh chính: <strong>{nativePixels.width} × {nativePixels.height} px</strong>{lastUpscale && Number(lastUpscale.assetId) === primaryPhoto?.assetId && [2, 4].includes(Number(lastUpscale.scale)) ? ` · AI ×${Number(lastUpscale.scale)} đã áp dụng` : ''}</span>
          <span>Xuất PNG: <strong>{outputPixels.width} × {outputPixels.height} px</strong>{effectiveRatio !== 'Tự do' || (primaryPhoto?.cropZoom ?? 1) > 1 ? ' (đã crop)' : ''}</span>
          <button type="button" onClick={zoomToNativePixels} title="Phóng đến kích thước pixel thật, Space + kéo để di chuyển">Xem 1:1 pixel</button>
        </> : <span>Đang đọc kích thước ảnh gốc…</span>}
      </div>
      {!layers.length && !creative.length && <div className="v43-photo-onboard"><ImagePlus size={32} /><h2>Chọn ảnh để bắt đầu chỉnh sửa</h2><p>Ảnh đầu tiên sẽ làm lớp ảnh gốc. Khung làm việc tự theo tỷ lệ ảnh, không ép nền trắng.</p><button type="button" onClick={onRequestOriginalImage} disabled={!ready || busy}>Chọn ảnh từ máy</button></div>}
      <div className="n1-stage-viewport" style={{ width: `min(100%, ${Math.max(10, Math.round(90 * aspect))}cqh)`, transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom / 100})`, visibility: !layers.length && !creative.length ? 'hidden' : undefined }}>
        <div ref={stageRef} className="n1-layer-stage" onDragOver={onCreativeDragOver} onDrop={onCreativeDrop} style={{ background: background.type === 'color' ? background.color : 'transparent', aspectRatio: String(aspect), filter: FILTER_MAP[groupFilter] ?? 'none' }}>
          {background.type === 'image' && background.url && <img className="n1-background-image" src={background.url} alt="Ảnh nền" draggable={false} />}
          {layers.filter(l => l.visible).map(l => <img key={l.id} data-n2-layer-id={l.id} draggable={false} alt={l.name} src={props.makeupPreview?.assetId === l.assetId && selected === l.id ? props.makeupPreview.url : l.url}
            className={`n1-layer-canvas-image ${selected === l.id ? 'selected' : ''}`} style={{ left: hasBasePhoto(l) ? '0%' : `${l.x}%`, top: hasBasePhoto(l) ? '0%' : `${l.y}%`, width: `${l.width}%`, height: hasBasePhoto(l) ? '100%' : undefined, objectFit: hasBasePhoto(l) ? 'cover' : undefined, opacity: l.opacity / 100, zIndex: rank(l.id), cursor: l.locked ? 'default' : 'grab', filter: imageFilter(l), transform: imageTransform(l), ...(hasBasePhoto(l) ? cropStyle(l) : {}) }}
            onPointerDown={e => onDragStart(e, l)} onPointerMove={onDragMove} onPointerUp={() => { dragRef.current = null }} onPointerCancel={() => { dragRef.current = null }} />)}


          {creative.filter(l => l.visible && !frameId(l)).map(l => <div key={l.id} data-n2-layer-id={l.id} className={`n1-creative-object ${creativeSelected === l.id ? 'selected' : ''}`} onPointerDown={e => dragCreativeStart(e, l)} onPointerMove={dragCreativeMove} onPointerUp={() => { creativeDragRef.current = null }} onPointerCancel={() => { creativeDragRef.current = null }}
            style={{
              left: `${l.x}%`, top: `${l.y}%`, width: `${l.width}%`, color: l.color, opacity: l.opacity / 100, fontSize: `${l.fontSize / 1024 * 100}cqw`, fontFamily: l.fontFamily || 'Arial', lineHeight: 1.48, overflowWrap: 'break-word', wordBreak: 'normal', transform: `rotate(${l.rotation}deg)`, transformOrigin: '0 0', fontWeight: l.kind === 'text' && (l.bold ?? true) ? 700 : 400,
              fontStyle: l.kind === 'text' && l.italic ? 'italic' : 'normal',
              textDecoration: l.kind === 'text' && l.underline ? 'underline' : 'none',
              textAlign: l.kind === 'text' ? (l.textAlign ?? 'left') : undefined, zIndex: rank(l.id), cursor: l.locked ? 'default' : 'grab'
            }} onDoubleClick={() => { if (!l.locked && l.kind === 'text') setEditingInline(l.id) }}>
            {editingInline === l.id && (l.kind === 'text' || l.kind === 'sticker') ?
              <textarea ref={inlineRef} className="n1-inline-editor" rows={l.kind === 'text' ? 3 : 1} value={l.value}
                onPointerDown={e => e.stopPropagation()} onChange={e => updateCreative(l.id, { value: e.target.value })}
                onBlur={() => setEditingInline(null)} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setEditingInline(null) } }} />
              : l.kind === 'text' ? <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'break-word', wordBreak: 'normal', lineHeight: 1.48 }}>{l.value}</span> : l.kind === 'sticker' ? (
                <span
                  style={{
                    display: 'inline-block',
                    transform: l.flipped ? 'scaleX(-1)' : 'none'
                  }}
                >
                  {l.value}
                </span>
              ) : readFaceSticker(l.value) ? <FaceStickerArt parts={readFaceSticker(l.value)!.parts} /> : <svg
                className="v6-vector-shape"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <path
                  d={
                    readInk(l.value)
                      ? inkPath(readInk(l.value)!.points)
                      : shapePath(l.value)
                  }
                  fill={
                    !readInk(l.value) &&
                      l.value !== 'line' &&
                      l.fillEnabled
                      ? (l.fillColor ?? '#7850eb')
                      : 'none'
                  }
                  stroke={l.color}
                  strokeWidth={
                    readInk(l.value)?.stroke ?? l.strokeWidth ?? 3
                  }
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>}
          </div>)}

          {creative.filter(l=>l.visible && frameId(l)).map(l=><FrameLayerPreview key={l.id} id={frameId(l)!} aspect={aspect} z={rank(l.id)} opacity={l.opacity}/>)}
          {facePlacements.map(p => { const preset = readFaceSticker(p.value); return preset ? <div key={`${p.faceIndex}-${p.value}`} className="n51-preview" style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.width}%`, opacity: p.opacity / 100, transform: `rotate(${p.rotation}deg)` }}><FaceStickerArt parts={preset.parts} /></div> : null; })}
          {drawingSettings && layers.length > 0 && !spaceHeld && <InkOverlay settings={drawingSettings} aspect={aspect} onStroke={addInk} onErase={eraseInk} />}
        </div>

        {makeupSelection && makeupFaceBoxes.length > 0 && !spaceHeld && (
          <FaceSelectionOverlay
            boxes={makeupFaceBoxes}
            aspect={aspect}
            selectedFaceIndex={makeupSelection.selectedFaceIndex}
            disabled={makeupSelection.disabled}
            onSelect={faceIndex => {
              if (faceIndex === makeupSelection.selectedFaceIndex) {
                focusMakeupFace(faceIndex);
              } else {
                makeupSelection.onSelect(faceIndex);
              }
            }}
          />
        )}
        {props.regionSelection && layers.length > 0 && !spaceHeld && (
          <SelectionOverlay
            mode={props.regionSelection.mode}
            region={props.regionSelection.region}
            onChange={props.regionSelection.onChange}
            disabled={props.regionSelection.disabled}
          />
        )}

        {props.maskOverlay && layers.length > 0 && !spaceHeld && (
          <MaskOverlay
            settings={props.maskOverlay.settings}
            mask={props.maskOverlay.mask}
            onStroke={props.maskOverlay.onStroke}
            disabled={props.maskOverlay.disabled}
          />
        )}

        {current && current.visible && !current.locked && !hasBasePhoto(current) && !spaceHeld && !drawingSettings && !props.regionSelection && !props.maskOverlay && (
          <TransformControls
            key={current.id}
            stageRef={stageRef}
            layerId={current.id}
            kind="image"
            x={current.x}
            y={current.y}
            rotation={current.rotation ?? 0}
            onResizeStart={(e, corner) =>
              startResize(e, current.id, 'image', current.width, corner)
            }
            onResizeMove={moveResize}
            onRotateStart={e =>
              startRotate(e, current.id, 'image')
            }
            onRotateMove={moveRotate}
            onEnd={endTransform}
          />
        )}

        {currentCreative && !frameId(currentCreative) && currentCreative.visible && !currentCreative.locked && !spaceHeld && !drawingSettings && !props.regionSelection && !props.maskOverlay && editingInline !== currentCreative.id && (
          <TransformControls
            key={currentCreative.id}
            stageRef={stageRef}
            layerId={currentCreative.id}
            kind="creative"
            x={currentCreative.x}
            y={currentCreative.y}
            rotation={currentCreative.rotation}
            onResizeStart={(e, corner) =>
              startResize(
                e,
                currentCreative.id,
                'creative',
                currentCreative.width,
                corner
              )
            }
            onResizeMove={moveResize}
            onRotateStart={e =>
              startRotate(e, currentCreative.id, 'creative')
            }
            onRotateMove={moveRotate}
            onEnd={endTransform}
          />
        )}

      </div></div>}
    <aside className={`n1-layers-panel ${panelCollapsed ? 'n1-panel-collapsed' : ''}`} aria-label="Bảng lớp" style={{ display: panelOpen ? undefined : 'none' }}>
      <div className="n1-layers-title"><strong><Layers3 size={17} /> <span>Các lớp</span></strong><small>{layers.length + creative.length} lớp</small><button className="n1-panel-toggle" type="button" onClick={() => setPanelCollapsed(v => !v)} title={panelCollapsed ? 'Mở bảng lớp' : 'Thu gọn bảng lớp'}>{panelCollapsed ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}</button></div>
      <div className="n1-layers-controls"><button onClick={() => { if (!layers.length) onRequestOriginalImage(); else fileRef.current?.click(); }} disabled={!ready || busy} title="Thêm ảnh vào Project"><ImagePlus size={16} /> Thêm ảnh</button></div>
      <div className="n1-layer-list-head">Danh sách lớp <small>Trên cùng → dưới cùng</small></div>
      <div className="n1-layer-items">{[...stack].reverse().map(entry => entry.kind === 'creative' ? ((l: CreativeLayer) => <div key={l.id} className={`n1-layer-item
  ${creativeSelected === l.id ? 'active' : ''}
  ${draggingLayerId === l.id ? 'n2-layer-dragging' : ''}
  ${dropTarget?.id === l.id ? `n2-drop-${dropTarget.position}` : ''}
`}
        draggable={!l.locked}
        onDragStart={e => startLayerDrag(e, l.id)}
        onDragOver={e => overLayerDrag(e, l.id)}
        onDrop={e => dropLayer(e, l.id)}
        onDragEnd={endLayerDrag} role="button" tabIndex={0} aria-pressed={creativeSelected === l.id} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setSelected(null); setCreativeSelected(l.id) } }} onClick={() => { setSelected(null); setCreativeSelected(l.id) }}>
        <span className="n1-creative-thumb">{frameId(l) ? <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/></svg> : l.kind === 'text' ? <Type size={18} /> : l.kind === 'shape' ? <Shapes size={18} /> : <Sticker size={18} />}</span><div className="n1-layer-info"><strong title={l.name}>{l.name}</strong><small title={frameId(l) ? frameLabel(frameId(l)!) : (readFaceSticker(l.value)?.name ?? (readInk(l.value) ? 'Nét vẽ tự do' : l.value))}>{frameId(l) ? frameLabel(frameId(l)!) : (readFaceSticker(l.value)?.name ?? (readInk(l.value) ? 'Nét vẽ tự do' : l.value))}</small></div>
        <button type="button" title="Ẩn/hiện" onClick={e => { e.stopPropagation(); updateCreative(l.id, { visible: !l.visible }) }}>{l.visible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
      </div>)(entry.layer) : ((l: ImageLayer) => <div key={l.id} className={`n1-layer-item
  ${selected === l.id ? 'active' : ''}
  ${draggingLayerId === l.id ? 'n2-layer-dragging' : ''}
  ${dropTarget?.id === l.id ? `n2-drop-${dropTarget.position}` : ''}
`}
        draggable={!l.locked}
        onDragStart={e => startLayerDrag(e, l.id)}
        onDragOver={e => overLayerDrag(e, l.id)}
        onDrop={e => dropLayer(e, l.id)}
        onDragEnd={endLayerDrag} role="button" tabIndex={0} aria-pressed={selected === l.id} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectImage(l) } }} onClick={() => selectImage(l)}>
        <img src={l.url} alt="" /><div className="n1-layer-info"><strong title={l.name}>{l.name}</strong><small>{l.locked ? 'Đã khóa' : 'Lớp ảnh'}</small></div>
        <button type="button" title={l.visible ? 'Ẩn layer' : 'Hiện layer'} onClick={e => { e.stopPropagation(); update(l.id, { visible: !l.visible }) }}>{l.visible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
      </div>)(entry.layer))}
        {background.type !== 'transparent' && <div className="n1-layer-item v46-background-layer" title="Nền nằm dưới tất cả các lớp ảnh">
          {background.type === 'image' && background.url ? <img src={background.url} alt="Nền đang dùng" /> : <span className="v46-background-swatch" style={{ background: background.color }} />}
          <div className="n1-layer-info"><strong>Nền {background.type === 'image' ? 'hình ảnh' : 'màu'}</strong><small>Dưới cùng · Toàn bố cục</small></div>
          <button type="button" onClick={() => backgroundRef.current?.click()} title="Thay nền bằng ảnh">Đổi</button>
        </div>}
      </div>
      {currentCreative && <div className="n1-layer-manager-actions">
        <label className="n2-layer-name">
          Tên lớp
          <input
            type="text"
            maxLength={90}
            value={currentCreative.name}
            disabled={currentCreative.locked}
            onChange={e => updateCreative(currentCreative.id, {
              name: e.target.value
            })}
          />
        </label>

        <label className="n64-layer-opacity">
          <span>Độ đục <b>{currentCreative.opacity}%</b></span>
          <input type="range" min="0" max="100" step="1" aria-label="Độ đục lớp"
            value={currentCreative.opacity} disabled={currentCreative.locked || busy || !ready || !hydrated}
            onChange={e => updateCreative(currentCreative.id, { opacity: Number(e.target.value) })} />
        </label>

        <div className="n1-layer-actions">
          <button
            type="button"
            title="Nhân bản lớp"
            aria-label="Nhân bản lớp"
            disabled={currentCreative.locked || !!frameId(currentCreative)}
            onClick={() => duplicateCreative(currentCreative.id)}
          >
            <Copy size={16} />
          </button>

          <button
            title="Đưa lên"
            disabled={currentCreative.locked || rank(currentCreative.id) === stack.length}
            onClick={() => move(currentCreative.id, 1)}
          >
            <ArrowUp size={16} />
          </button>

          <button
            title="Đưa xuống"
            disabled={currentCreative.locked || rank(currentCreative.id) === 1}
            onClick={() => move(currentCreative.id, -1)}
          >
            <ArrowDown size={16} />
          </button>

          <button
            type="button"
            title="Đưa lên trên cùng"
            disabled={currentCreative.locked || rank(currentCreative.id) === stack.length}
            onClick={() => moveToEdge(currentCreative.id, 'top')}
          >
            <ChevronsUp size={16} />
          </button>

          <button
            type="button"
            title="Đưa xuống dưới cùng"
            disabled={currentCreative.locked || rank(currentCreative.id) === 1}
            onClick={() => moveToEdge(currentCreative.id, 'bottom')}
          >
            <ChevronsDown size={16} />
          </button>

          <button
            type="button"
            title={currentCreative.locked ? 'Mở khóa' : 'Khóa'}
            onClick={() => updateCreative(currentCreative.id, {
              locked: !currentCreative.locked
            })}
          >
            {currentCreative.locked ? <Lock size={16} /> : <Unlock size={16} />}
          </button>

          <button
            type="button"
            title="Xóa lớp"
            disabled={currentCreative.locked}
            onClick={() => {
              recordHistory('delete-creative');
              setCreative(v => v.filter(x => x.id !== currentCreative.id));
              setCreativeSelected(null);
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>}

      {current && <div className="n1-layer-manager-actions">
        <label className="n2-layer-name">
          Tên lớp
          <input type="text" maxLength={90} value={current.name}
            title={current.name} aria-label="Tên lớp ảnh" disabled={current.locked || busy || !ready || !hydrated}
            onChange={e => update(current.id, { name: e.target.value })} />
        </label>
        <label className="n64-layer-opacity">
          <span>Độ đục <b>{current.opacity}%</b></span>
          <input type="range" min="0" max="100" step="1" aria-label="Độ đục lớp"
            value={current.opacity} disabled={current.locked || busy || !ready || !hydrated}
            onChange={e => update(current.id, { opacity: Number(e.target.value) })} />
        </label>


        <div className="n1-layer-actions">
          <button
            type="button"
            title="Nhân bản lớp ảnh"
            aria-label="Nhân bản lớp ảnh"
            disabled={current.locked}
            onClick={() => duplicateImage(current.id)}
          >
            <Copy size={16} />
          </button>

          <button
            title="Đưa lên"
            aria-label="Đưa lớp lên"
            disabled={current.locked || rank(current.id) === stack.length}
            onClick={() => move(current.id, 1)}
          >
            <ArrowUp size={16} />
          </button>

          <button
            title="Đưa xuống"
            aria-label="Đưa lớp xuống"
            disabled={current.locked || rank(current.id) === 1}
            onClick={() => move(current.id, -1)}
          >
            <ArrowDown size={16} />
          </button>

          <button
            type="button"
            title="Đưa lên trên cùng"
            disabled={current.locked || rank(current.id) === stack.length}
            onClick={() => moveToEdge(current.id, 'top')}
          >
            <ChevronsUp size={16} />
          </button>

          <button
            type="button"
            title="Đưa xuống dưới cùng"
            disabled={current.locked || rank(current.id) === 1}
            onClick={() => moveToEdge(current.id, 'bottom')}
          >
            <ChevronsDown size={16} />
          </button>

          <button
            title={current.locked ? 'Mở khóa' : 'Khóa lớp'}
            onClick={() => update(current.id, {
              locked: !current.locked
            })}
          >
            {current.locked ? <Lock size={16} /> : <Unlock size={16} />}
          </button>

          <button
            title="Xóa lớp khỏi bố cục"
            disabled={current.locked}
            onClick={() => setDeleteTarget(current.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>

        {deleteTarget === current.id && (
          <div className="n1-layer-confirm">
            Xóa lớp “{current.name}” khỏi bố cục? Asset gốc vẫn lưu trong Project.
            <div>
              <button onClick={() => setDeleteTarget(null)}>
                Hủy
              </button>
              <button
                className="danger"
                onClick={() => deleteLayer(current.id)}
              >
                Xóa lớp
              </button>
            </div>
          </div>
        )}
      </div>}

      <div className="n1-layer-footer">
        {saveStatus || 'Tự động lưu bố cục'}
        <br />
        Lọc chung: <strong>{groupFilter === 'original' ? 'Không lọc' : groupFilter}</strong>
      </div>
    </aside>
  </>;
}