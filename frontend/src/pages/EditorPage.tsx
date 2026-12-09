/* LUMINA_V71_VISUAL_POLISH */
/* LUMINA_V7_WORKSPACE */
/* LUMINA_V64_CLEAN_WORKSPACE */
/* LUMINA_UI_V6 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';


import type { CanvasComparison } from '../features/localai/CanvasCompare';
import type { ChangeEvent, CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { editorStateApi } from '../services/editorStateApi';
import { projectVersionsApi } from '../services/projectVersionsApi';
import type { ProjectVersion } from '../services/projectVersionsApi';
import { assetApi } from '../services/assetApi';
import { authSession } from '../services/authSession';
import { useDialogKeyboard } from '../components/useDialogKeyboard';
import EditorRailNav from '../features/editor/EditorRailNav';
import {
  ArrowLeft, ChevronLeft, ChevronRight,
  Cloud, Crop, Download,
  FlipHorizontal, FolderOpen, Image as ImageIcon,
  ImagePlus, Layers3, LayoutTemplate, Move, Palette,
  Redo2, RotateCw, SlidersHorizontal, History, BookmarkPlus,
  Sparkles, Sticker, Type, Undo2, WandSparkles, ZoomIn, ZoomOut,
  Eraser, ScanLine, Smile,
} from 'lucide-react';
import { readInk } from '../layouts/creative-geometry';
import { readFaceSticker } from '../layouts/face-sticker-geometry';
import GeminiChat from '../features/gemini/GeminiFullChat';
import type { Step } from '../features/gemini/geminiJobsApi';
import LocalAiPanel from '../features/localai/LocalAiPanel';
import RemovalMaskPanel from '../features/localai/RemovalMaskPanel';
import MakeupLivePanel from '../features/localai/MakeupLivePanel';
import LayersWorkspace, { readComposition, TEXT_FONT_STYLES } from '../layouts/LayersWorkspace';
import type { N5LayerBridge } from '../layouts/LayersWorkspace';
import { localAiApi } from '../services/localAiApi';
import { FILTER_PRESETS, FRAME_PRESETS } from '../layouts/editor-presets';
import type { LocalAiJob, LocalAiOperation } from '../services/localAiApi';
import './editor-modern.css';
import './editor-v4.css';
import './editor-versions-n1.css';
import './studio-refresh.css';
import './editor-v6-fixes.css';
import './editor-v5-creative.css';
import AssetLibrary from '../features/asset-library/components/AssetLibrary';
import DrawingTool from '../features/editor/creative/drawing/DrawingTool';
import SelectionTool from '../features/editor/creative/selection/SelectionTool';
import MaskTool from '../features/editor/creative/mask/MaskTool';
import type { MaskSettings } from '../features/editor/creative/mask/MaskTool';

import {
  maskFromSelection,
  invertMask,
  exportMaskPng,
  addMaskStroke
} from '../features/editor/creative/mask/mask-geometry';

import type { MaskData } from '../features/editor/creative/mask/mask-geometry';
import { Scan as MaskIcon } from 'lucide-react';
import type {
  SelectionMode,
  SelectionRegion
} from '../features/editor/creative/selection/selection-geometry';
import { SquareDashed as SelectionIcon } from 'lucide-react';
import type { InkSettings } from '../layouts/creative-geometry';
import FaceReshape from '../layouts/FaceReshape';
import FaceStickerPanel from '../layouts/FaceStickerPanel';
import type { FaceDraft } from '../layouts/face-sticker-geometry';
import './face-sticker.css';
import './editor-ux-final.css';
import './editor-v7.css';
import './editor-v71.css';
import './editor-v8.css';
import './editor-motion.css';
import { ToolDetailIcon } from '../components/VisualToolIcon';
import { beginCreativeDrag } from '../layouts/creative-drop';
import { FaceFeatureIcon } from '../components/FaceFeatureIcon';
import ShapeFormattingControls from '../features/editor/creative/shapes/ShapeFormattingControls';
import type { ShapeFormatting } from '../features/editor/creative/shapes/ShapeFormattingControls';
import '../features/editor/creative/stickers/sticker-formatting.css';
import '../features/editor/creative/images/image-formatting.css';
import { n4LocalAiApi } from '../services/n4LocalAiApi';
import type { FaceData, LocalJob } from '../services/n4LocalAiApi';
// LUMINA_V51_FACE_STICKER
// LUMINA_V5_CREATIVE_COMPLETION
import TextFormattingControls from '../features/editor/creative/text/TextFormattingControls';
import type { TextFormatting } from '../features/editor/creative/text/TextFormattingControls';
import ShapeTool, { type ShapeType } from '../features/editor/creative/shapes/ShapeTool';
import StickerTool, { type StickerItem } from '../features/editor/creative/stickers/StickerTool';
type Category = 'template' | 'edit' | 'design' | 'filters' | 'adjust' | 'background' | 'ai' | 'face' | 'auto-adjust' | 'upscale' | 'denoise' | 'remove-object';
type ToolItem = { id: string; label: string; status?: 'soon'; icon?: typeof Sparkles };
type CategoryItem = { id: Category; label: string; icon: typeof Sparkles; children: ToolItem[] };

// LUMINA_V7: compact face categories and a custom image-enhancement icon.
const UpscaleIcon = (({size=24}:{size?:number|string}) => <svg viewBox="0 0 24 24" width={size} height={size} stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="16" height="15" rx="3"/><circle cx="8" cy="10" r="1.3"/><path d="m5 17 4-4 3 3 2-2 3 3M20 2v6m-3-3h6"/></svg>) as unknown as typeof Sparkles;
const FACE_GROUPS = [{label:'Phong cách',icon:'makeup'},{label:'Môi',icon:'lips'},{label:'Da',icon:'skin'},{label:'Tạo khối',icon:'nose'},{label:'Mắt',icon:'eye'},{label:'Tóc',icon:'hair'},{label:'Răng',icon:'teeth'},{label:'Thon mặt',icon:'contour'},{label:'Hiệu ứng',icon:'sticker'}];
const TEXT_PRESETS = [
  { label: 'Tiêu đề', fontSize: 72, sampleSize: 19, font: '' },
  { label: 'Tiêu đề phụ', fontSize: 48, sampleSize: 15, font: '' },
  { label: 'Nội dung', fontSize: 28, sampleSize: 13, font: '' },
  { label: 'Bìa tạp chí', fontSize: 74, sampleSize: 17, font: 'Georgia' },
  { label: 'Nét viết tay', fontSize: 64, sampleSize: 18, font: 'Brush Script MT' },
];
const categories: CategoryItem[] = [
  {
    id: 'edit', label: 'Cắt & xoay', icon: Crop, children: [
      { id: 'move', label: 'Di chuyển', icon: Move }, { id: 'crop', label: 'Cắt ảnh', icon: Crop }, { id: 'rotate', label: 'Xoay 90°', icon: RotateCw }, { id: 'flip', label: 'Lật ngang', icon: FlipHorizontal }]
  },
  { id: 'adjust', label: 'Ánh sáng & màu', icon: SlidersHorizontal, children: [{ id: 'brightness', label: 'Điều chỉnh' }] },
  {
    id: 'filters', label: 'Bộ lọc', icon: Palette, children: [
      { id: 'original', label: 'Ảnh gốc' }, { id: 'bw', label: 'Đen trắng' }, { id: 'vintage', label: 'Vintage' }, { id: 'warm', label: 'Ấm áp' },
      { id: 'cool', label: 'Lạnh' }, { id: 'vivid', label: 'Rực rỡ' }, { id: 'soft', label: 'Mềm mại' }, { id: 'dramatic', label: 'Điện ảnh' }]
  },
  {
    id: 'background', label: 'Xóa & thay nền', icon: ImageIcon, children: [
      { id: 'n4-removeBg', label: 'Xóa nền AI', icon: WandSparkles },
      { id: 'bg-color', label: 'Nền màu' }, { id: 'bg-image', label: 'Nền hình ảnh' },
      { id: 'bg-transparent', label: 'Nền trong suốt', icon: ImageIcon }]
  },
  {
    id: 'design', label: 'Chữ & đồ họa', icon: Type, children: [
      { id: 'text', label: 'Văn bản', icon: Type }, { id: 'sticker', label: 'Sticker', icon: Sticker },
      { id: 'shape', label: 'Hình khối', icon: Layers3 }, { id: 'add-image', label: 'Chèn ảnh', icon: ImagePlus }, { id: 'drawing', label: 'Vẽ tự do', icon: Palette }, { id: 'n2-selection', label: 'Chọn vùng', icon: SelectionIcon },
      { id: 'n2-mask', label: 'Mặt nạ', icon: MaskIcon }, { id: 'assets', label: 'Thư viện ảnh', icon: ImageIcon }]
  },
  { id: 'template', label: 'Khung ảnh', icon: LayoutTemplate, children: [{ id: 'frame-none', label: 'Không khung' }] },
  { id: 'face', label: 'Chỉnh khuôn mặt', icon: Smile, children: [
    { id: 'n4-makeup', label: 'Trang điểm & làm đẹp', icon: Palette },
    { id: 'face-slim', label: 'Chỉnh thon mặt', icon: Smile },
    { id: 'face-sticker', label: 'Hiệu ứng khuôn mặt', icon: Sticker }] },
  { id: 'auto-adjust', label: 'Căn chỉnh tự động', icon: SlidersHorizontal, children: [{ id: 'n4-enhance', label: 'Căn chỉnh tự động', icon: SlidersHorizontal }] },
  { id: 'upscale', label: 'Làm nét ảnh AI', icon: UpscaleIcon, children: [{ id: 'n4-upscale2', label: 'Làm nét ảnh AI', icon: UpscaleIcon }] },
  { id: 'denoise', label: 'Khử nhiễu', icon: ScanLine, children: [{ id: 'n4-denoise', label: 'Khử nhiễu', icon: ScanLine }] },
  { id: 'remove-object', label: 'Xóa vật thể', icon: Eraser, children: [{ id: 'n4-removeObject', label: 'Xóa vật thể', icon: Eraser }] },
  { id: 'ai', label: 'Trợ lý AI', icon: WandSparkles, children: [{ id: 'prompt', label: 'Chỉnh bằng câu lệnh', icon: WandSparkles }] },
];

// Only verified N4 endpoints are directly selectable here. Mask-dependent operations remain pending N2 canvas integration.
const N4_TOOLS: Record<string, LocalAiOperation> = {
  'n4-upscale2': 'upscale2',
  'n4-denoise': 'denoise', 'n4-enhance': 'enhance',
  'n4-removeBg': 'removeBg',
};

const presets = FILTER_PRESETS;

type Edits = { brightness: number; contrast: number; saturation: number; lux: number; highlights: number; temperature: number; blur: number; rotation: number; flipped: boolean; zoom: number; ratio: string; preset: string };
const initial: Edits = { brightness: 100, contrast: 100, saturation: 100, lux: 100, highlights: 100, temperature: 0, blur: 0, rotation: 0, flipped: false, zoom: 100, ratio: 'Tự do', preset: 'original' };
const MAX_BYTES = 20 * 1024 * 1024;

type PositionedItem = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};
export default function EditorPage() {
  const navigate = useNavigate();
  const { projectId: projectIdRaw } = useParams();
  const projectId = Number(projectIdRaw);
  const [projectName, setProjectName] = useState('Đang tải dự án...');
  const [projectReady, setProjectReady] = useState(false);
  const [projectState, setProjectState] = useState<Record<string, unknown> | null>(null);
  const [projectBusy, setProjectBusy] = useState(false);
  const [assetBusy, setAssetBusy] = useState(false);
  const [activeAssetId, setActiveAssetId] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // V6: keep workspace preferences per project across AI reload and F5.
  const uiKey = `lumina.workspace.v6.${projectId}`;
  const readUi = (): { active?: Category; selected?: string; sidebarOpen?: boolean; layersOpen?: boolean; toolboxCollapsed?: boolean } => {
    try { return JSON.parse(sessionStorage.getItem(uiKey) || '{}') || {}; } catch { return {}; }
  };
  const [sidebarOpen, setSidebarOpen] = useState(() => readUi().sidebarOpen ?? window.innerWidth > 1450);
  const [active, setActive] = useState<Category>(() => {
    const saved = readUi();
    const migrated: Record<string, Category> = { 'n4-enhance': 'auto-adjust', 'n4-upscale2': 'upscale', 'n4-upscale4': 'upscale', 'n4-denoise': 'denoise', 'n4-removeObject': 'remove-object', 'n4-faceRestore': 'face' };
    if (saved.selected && migrated[saved.selected]) return migrated[saved.selected];
    return categories.some(c => c.id === saved.active) ? saved.active! : 'edit';
  });
  const [selected, setSelected] = useState(() => {
    const saved = readUi().selected;
    if (saved === 'n4-upscale4') return 'n4-upscale2';
    if (saved === 'n4-faceRestore') return 'n4-makeup';
    const group = categories.find(c => c.id === active);
    if (typeof saved === 'string' && (group?.children.some(t => t.id === saved) || (active === 'template' && saved.startsWith('frame-')) || (active === 'adjust' && saved === 'auto') || (active === 'filters' && presets.some(p => p.id === saved)))) return saved;
    return group?.children[0]?.id || 'crop';
  });
  const [faceGroup,setFaceGroup]=useState('Phong cách');
  const [aiComparison,setAiComparison]=useState<CanvasComparison|null>(null);
  const [liveCompare,setLiveCompare]=useState(false);
  const [fontQuery,setFontQuery]=useState('');
  const matchingFonts = TEXT_FONT_STYLES.filter(font => `${font.name} ${font.font}`.toLocaleLowerCase().includes(fontQuery.trim().toLocaleLowerCase()));
  const [makeupPreview, setMakeupPreview] = useState<{ assetId: number; url: string } | null>(null);
  const [reshapePreview, setReshapePreview] = useState<typeof makeupPreview>(null);
  const facePreview = selected === 'face-slim' ? reshapePreview : selected === 'n4-makeup' ? makeupPreview : null;
  const [removalComparison, setRemovalComparison] = useState<CanvasComparison | null>(null);
  const [makeupFaces, setMakeupFaces] = useState<FaceData[]>([]);
  const [makeupFaceIndex, setMakeupFaceIndex] = useState<number | null>(null);
  const [makeupFaceRequest, setMakeupFaceRequest] = useState<{ faceIndex: number; seq: number } | null>(null);
  const [makeupFaceBlocked, setMakeupFaceBlocked] = useState(true);
  const [image, setImage] = useState<string | null>(null);
  const [cropControlsHost, setCropControlsHost] = useState<HTMLDivElement | null>(null);
  const [selectionHost, setSelectionHost] = useState<HTMLDivElement | null>(null);
  const [faceStickerDraft, setFaceStickerDraft] = useState<FaceDraft | null>(null);
  const [inkSettings, setInkSettings] = useState<InkSettings>({
    tool: 'pen',
    color: '#282638',
    width: 4,
    opacity: 100,
    enabled: true
  });

  const [regionMode, setRegionMode] =
    useState<SelectionMode>('rectangle');

  const [selectionRegion, setSelectionRegion] =
    useState<SelectionRegion | null>(null);

  const [maskSettings, setMaskSettings] = useState<MaskSettings>({
    tool: 'brush',
    width: 30,
    overlayOpacity: 50
  });

  const [maskData, setMaskData] =
    useState<MaskData | null>(null);

  const [maskExportBusy, setMaskExportBusy] =
    useState(false);

  const maskSourceKeyRef = useRef<string | null>(null);
  const selectionSourceKeyRef = useRef<string | null>(null);
  const maskAiRunningRef = useRef(false);

  const [maskAiPreview, setMaskAiPreview] = useState<{
    job: LocalJob;
    sourceKey: string;
    mask: MaskData;
  } | null>(null);
  const [layersOpen, setLayersOpen] = useState(() => readUi().layersOpen ?? window.innerWidth > 1100);
  const [layerCommand, setLayerCommand] = useState<{ seq: number; patch: Partial<Edits> } | null>(null);
  const [historyCommand, setHistoryCommand] = useState<{ seq: number; action: 'undo' | 'redo' } | null>(null);
  const [exportCommand, setExportCommand] = useState(0);
  const [frameCommand, setFrameCommand] = useState<{ seq: number; frame: string } | null>(null);
  const [groupFilterCommand, setGroupFilterCommand] = useState<{ seq: number; filter: string } | null>(null);
  const [backgroundCommand, setBackgroundCommand] = useState<{ seq: number; type: 'color' | 'image' | 'transparent'; color?: string } | null>(null);
  const [backgroundSelection, setBackgroundSelection] = useState<{ type: 'color' | 'image' | 'transparent'; color: string; url?: string }>({ type: 'transparent', color: '#ffffff' });
  const layersBridgeRef = useRef<N5LayerBridge>({ flush: async () => { }, prepare: async () => { }, resume: () => { }, renderPng: async () => { throw new Error('Canvas chưa sẵn sàng'); }, pickImage: () => { }, pickBackground: () => { }, applyCommands: async () => { throw new Error('Editor chưa sẵn sàng'); }, previewCommands: async () => { throw new Error('Editor chưa sẵn sàng'); } });
  const [layerCanUndo, setLayerCanUndo] = useState(false);
  const [layerCanRedo, setLayerCanRedo] = useState(false);
  const [toolboxCollapsed, setToolboxCollapsed] = useState(() => readUi().toolboxCollapsed ?? window.innerWidth <= 760);
  const toolbox = useRef<HTMLElement>(null);
  const toolboxBody = useRef<HTMLDivElement>(null);
  const toolScroll = useRef(new Map<string, number>());
  const lastToolForGroup = useRef<Partial<Record<Category, string>>>({});
  const toolKey = active + '/' + selected + (active === 'face' ? '/' + faceGroup : '');
  useLayoutEffect(() => {
    const panel = toolbox.current;
    const content = toolboxBody.current;
    if (toolboxCollapsed || !panel || !content) return;
    panel.scrollTop = toolScroll.current.get(toolKey) ?? 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const tokens = getComputedStyle(content);
    const animation = content.animate([{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }], {
      duration: Number.parseFloat(tokens.getPropertyValue('--motion-pane')) || 190,
      easing: tokens.getPropertyValue('--motion-ease-out').trim(),
    });
    return () => { animation.cancel(); };
  }, [toolKey, toolboxCollapsed]);
  useEffect(() => { lastToolForGroup.current[active] = selected; }, [active, selected]);

  function openToolGroup(category: Category) {
    if (category === active) setToolboxCollapsed(previous => !previous);
    else {
      const group = categories.find(item => item.id === category)!;
      setActive(category);
      setSelected(lastToolForGroup.current[category] ?? group.children[0]?.id ?? '');
      setToolboxCollapsed(false);
    }
    if (window.innerWidth <= 760) setLayersOpen(false);
  }
  useEffect(() => { try { sessionStorage.setItem(uiKey, JSON.stringify({ active, selected, sidebarOpen, layersOpen, toolboxCollapsed })); } catch {/* storage unavailable */ } }, [uiKey, active, selected, sidebarOpen, layersOpen, toolboxCollapsed]);
  const [creativeCommand, setCreativeCommand] = useState<{ seq: number; kind: 'text' | 'sticker' | 'shape'; value: string; fontFamily?: string; fontSize?: number } | null>(null);
  const [selectedCreativeLayer, setSelectedCreativeLayer] = useState<({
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
  } & TextFormatting & ShapeFormatting) | null>(null);
  const [creativeEditCommand, setCreativeEditCommand] = useState<{
    seq: number;
    id: string;
    patch: Partial<{
      value: string;
      fontFamily: string;
      color: string;
      fontSize: number;
      width: number;
      rotation: number;
      flipped: boolean;
      opacity: number;
    } & TextFormatting & ShapeFormatting>;
  } | null>(null);
  const [newTextFont, setNewTextFont] = useState('Arial');
  const [selectedImageLayer, setSelectedImageLayer] = useState<{ id: string; name: string; width: number; opacity: number; locked: boolean; isBase: boolean } | null>(null);
  const [imageLayerEditCommand, setImageLayerEditCommand] = useState<{ seq: number; id: string; patch: Partial<{ name: string; width: number; opacity: number }> } | null>(null);
  const lastImageSelection = useRef<string | null>(null);
  const editImageLayer = (patch: Partial<{ name: string; width: number; opacity: number }>) => {
    if (!selectedImageLayer || selectedImageLayer.locked) return;
    setImageLayerEditCommand({ seq: Date.now() + Math.random(), id: selectedImageLayer.id, patch });
  };
  const handleImageLayerSelection = (value: typeof selectedImageLayer) => {
    setSelectedImageLayer(value);
    if (value?.id && value.id !== lastImageSelection.current) {
      lastImageSelection.current = value.id;
      // Image selection must not switch the current tool or reopen a closed panel.
    } else if (!value) { lastImageSelection.current = null; }
  };
  const lastCreativeSelection = useRef<string | null>(null);
  const isRegionEditing =
    active === 'design' &&
    (selected === 'n2-selection' || selected === 'n2-mask');
  const editCreative = (patch: Partial<{
    value: string;
    fontFamily: string;
    color: string;
    fontSize: number;
    width: number;
    rotation: number;
    flipped: boolean;
    opacity: number;
  } & TextFormatting & ShapeFormatting>) => {
    if (!selectedCreativeLayer || selectedCreativeLayer.locked) return;

    setCreativeEditCommand({
      seq: Date.now() + Math.random(),
      id: selectedCreativeLayer.id,
      patch
    });
  };
  const handleCreativeSelection = (value: typeof selectedCreativeLayer) => {
    setSelectedCreativeLayer(value);

    if (value?.id && value.id !== lastCreativeSelection.current) {
      lastCreativeSelection.current = value.id;

      if (isRegionEditing) return;

      if (
        !(
          active === 'design' &&
          selected === 'drawing' &&
          value.value.startsWith('ink:')
        )
      ) {
        setActive('design');
        setSelected(
          value.kind === 'text'
            ? 'text'
            : value.kind === 'shape'
              ? 'shape'
              : 'sticker'
        );
      }


      setToolboxCollapsed(false);
    } else if (!value) {
      lastCreativeSelection.current = null;
    }
  };
  const [canvasSize, setCanvasSize] = useState({ width: 1024, height: 1024 });
  const [geminiOpen, setGeminiOpen] = useState(false);
  const [projectRefresh, setProjectRefresh] = useState(0);
  const [fileName, setFileName] = useState('Chưa có ảnh');
  const [edits, setEdits] = useState<Edits>(initial);

  useEffect(() => {
    setSelectionRegion(null);
    setMaskData(null);
  }, [
    projectId,
    projectRefresh,
    edits.ratio,
    canvasSize.width,
    canvasSize.height
  ]);

  const [textItems] = useState<
    (PositionedItem & { text: string })[]
  >([]);

  const [shapeItems, setShapeItems] = useState<
    (PositionedItem & { shape: ShapeType })[]
  >([]);

  const [stickerItems, setStickerItems] = useState<
    (PositionedItem & { sticker: StickerItem })[]
  >([]);

  const [, setActiveObjectId] = useState<string | null>(null);
  const [past, setPast] = useState<Edits[]>([]);
  const [future, setFuture] = useState<Edits[]>([]);
  // N1_AUTOSAVE_V1: debounce, single-writer queue, and no blind overwrites.
  const [autosaveReady, setAutosaveReady] = useState(false);
  const [savePhase, setSavePhase] = useState<'idle' | 'pending' | 'saving' | 'saved' | 'error'>('idle');
  const lastSavedRef = useRef('');
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const latestSaveRef = useRef<() => Promise<void>>(async () => { });

  // N1_HISTORY_V1: preserve Undo/Redo stacks alongside edits in EditorState.

  const [status, setStatus] = useState('Sẵn sàng chỉnh sửa ảnh');
  const [isBusy, setBusy] = useState(false);

  // N1_VERSIONS_V1: manual checkpoints + explicit restore; no periodic snapshots.
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [versionsBusy, setVersionsBusy] = useState(false);
  const [versionsError, setVersionsError] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  useDialogKeyboard(versionsOpen, '.n1-versions-panel', () => { if (!versionsBusy) setVersionsOpen(false); });
  const currentCategory = categories.find(x => x.id === active)!;
  const faceTab=selected==='face-slim'?'Thon mặt':selected==='face-sticker'?'Hiệu ứng':faceGroup;
  const activeComparison = selected === 'n4-removeObject' && removalComparison?.assetId === activeAssetId ? removalComparison
    : N4_TOOLS[selected] && aiComparison?.assetId === activeAssetId && aiComparison?.operation === N4_TOOLS[selected] ? aiComparison
    : liveCompare && facePreview && facePreview.assetId === activeAssetId && image
      ? { assetId: facePreview.assetId, beforeUrl: image, afterUrl: facePreview.url }
      : null;
  useEffect(()=>{setLiveCompare(false);},[selected,activeAssetId,selectedImageLayer?.id]);

  // N1_PROJECT_EDITOR_BRIDGE_V1 - preserve shared EditorState objects from N2/N3.
  useEffect(() => {
    if (!authSession.isLoggedIn()) { navigate('/login', { replace: true }); return; }
    if (!Number.isSafeInteger(projectId) || projectId < 1) {
      setStatus('Project ID không hợp lệ. Hãy mở dự án từ thư viện.');
      navigate('/projects', { replace: true }); return;
    }
    let activeRequest = true;
    setProjectReady(false);
    setAutosaveReady(false);
    setProjectName('Đang tải dự án...');
    setImage(null); setFileName('Chưa có ảnh'); setEdits(initial); setPast([]); setFuture([]);
    Promise.all([editorStateApi.project(projectId), editorStateApi.load(projectId)])
      .then(async ([meta, document]) => {
        if (!activeRequest) return;
        setProjectName(meta.name);
        setCanvasSize({ width: Math.max(1, meta.canvasWidth || 1024), height: Math.max(1, meta.canvasHeight || 1024) });
        setProjectState(document);
        // N1_ASSET_CLOUDINARY_BRIDGE_V1
        const assetId = document.n1Editor && typeof document.n1Editor === 'object'
          ? (document.n1Editor as Record<string, unknown>).activeAssetId : null;
        if (typeof assetId === 'number' && Number.isSafeInteger(assetId) && assetId > 0) {
          try {
            const asset = await assetApi.get(projectId, assetId);
            if (!activeRequest) return;
            setImage(asset.url);
            setFileName(asset.originalFileName || 'Ảnh dự án');
            setActiveAssetId(asset.assetId);
            if (!meta.thumbnailUrl) {
              try { await assetApi.setProjectThumbnail(projectId, asset.assetId); }
              catch (err) { console.warn('Cannot backfill thumbnail', err); }
            }
          } catch {
            if (activeRequest) setStatus('Project đã tải nhưng ảnh lưu trước đó không khả dụng.');
          }
        } else setActiveAssetId(null);
        const stored = document.n1Editor;
        if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
          const d = stored as Record<string, unknown>;
          const e = d.edits;
          if (e && typeof e === 'object' && !Array.isArray(e)) {
            const patch = e as Partial<Edits>;
            setEdits({ ...initial, ...patch });
          }
          const readStack = (input: unknown): Edits[] => Array.isArray(input)
            ? input.filter(x => x && typeof x === 'object' && !Array.isArray(x))
              .slice(-40).map(x => ({ ...initial, ...(x as Partial<Edits>) })) : [];
          setPast(readStack(d.past));
          setFuture(readStack(d.future));
        }
        // Establish baseline from persisted data, so F5 does not write needlessly.
        const e0 = (stored && typeof stored === 'object' && !Array.isArray(stored))
          ? stored as Record<string, unknown> : {};
        const normalize = (v: unknown): Edits[] => Array.isArray(v)
          ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(-40)
            .map(x => ({ ...initial, ...(x as Partial<Edits>) })) : [];
        const initialEdits = {
          ...initial, ...(e0.edits && typeof e0.edits === 'object' && !Array.isArray(e0.edits)
            ? e0.edits as Partial<Edits> : {})
        };
        lastSavedRef.current = JSON.stringify({ edits: initialEdits, past: normalize(e0.past), future: normalize(e0.future), activeAssetId: typeof assetId === 'number' ? assetId : null });
        setStatus('Ảnh đã sẵn sàng.');
        setProjectReady(true);
        setAutosaveReady(true);
      })
      .catch(() => {
        if (activeRequest) { setProjectReady(false); setStatus('Không mở được dự án. Vui lòng kiểm tra kết nối và thử lại.'); }
      });
    return () => { activeRequest = false; };
  }, [projectId, navigate, projectRefresh]);

  const saveToProject = async () => {
    if (!projectReady || !autosaveReady || !projectState || assetBusy || !Number.isSafeInteger(projectId)) return;
    // Do not persist a local Gemini preview as if it were a durable project image.
    if (image?.startsWith('blob:') && activeAssetId === null) {
      setStatus('Ảnh Gemini đang ở bản xem trước, chưa upload lên Project; không thể tự lưu ảnh này.');
      return;
    }
    // Layer changes are also part of Save Project, not only the legacy CSS edits.
    // This is a no-op when the layer workspace has not loaded yet.
    try { await layersBridgeRef.current.flush(); } catch (err) {
      console.error('Cannot flush Layers before saving Project', err); setSavePhase('error'); setStatus('Chưa lưu được các lớp. Vui lòng thử lại trước khi tiếp tục.'); return;
    }
    const snapshot = { edits, past: past.slice(-40), future: future.slice(-40), activeAssetId };
    const fingerprint = JSON.stringify(snapshot);
    if (fingerprint === lastSavedRef.current) { setSavePhase('saved'); return; }
    setSavePhase('saving');
    // Serial writes: one save cannot race the previous save.
    const doSave = async () => {
      const updated = await editorStateApi.update(projectId, latest => {
        const previous = (latest.n1Editor && typeof latest.n1Editor === 'object' && !Array.isArray(latest.n1Editor)) ? latest.n1Editor as Record<string, unknown> : {};
        return { ...latest, n1Editor: { ...previous, ...snapshot, updatedAt: new Date().toISOString() } };
      });
      setProjectState(updated);
      lastSavedRef.current = fingerprint;
    };
    const job = saveQueueRef.current.catch(() => { }).then(doSave);
    saveQueueRef.current = job;
    try {
      setProjectBusy(true);
      await job;
      setSavePhase('saved');
      setStatus('Đã lưu thay đổi.');
    } catch (err) {
      console.error('N1 autosave failed', err);
      setSavePhase('error');
      setStatus('Chưa tự động lưu được. Bấm biểu tượng lưu để thử lại.');
    } finally { setProjectBusy(false); }
  };
  latestSaveRef.current = saveToProject;

  useEffect(() => {
    if (!autosaveReady || !projectReady || assetBusy) return;
    if (image?.startsWith('blob:') && activeAssetId === null) return;
    const fingerprint = JSON.stringify({ edits, past: past.slice(-40), future: future.slice(-40), activeAssetId });
    if (fingerprint === lastSavedRef.current) return;
    setSavePhase('pending');
    const timer = window.setTimeout(() => { void latestSaveRef.current(); }, 1800);
    return () => window.clearTimeout(timer);
  }, [edits, past, future, activeAssetId, autosaveReady, projectReady, assetBusy, image]);

  useEffect(() => () => { if (image?.startsWith('blob:')) URL.revokeObjectURL(image) }, [image]);
  const mutate = (patch: Partial<Edits>) => {
    if (projectReady) {
      if (patch.ratio === undefined && (!selectedImageLayer || selectedImageLayer.locked)) { setStatus('Hãy chọn lớp ảnh chưa khóa.'); return; }
      setLayerCommand({ seq: Date.now() + Math.random(), patch });
      // The composition owns all actual edits; its history is the sole undo stack.
      return;
    }
    setEdits(prev => {
      const next = { ...prev, ...patch };
      if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
      setPast(items => [...items.slice(-39), prev]); setFuture([]);
      return next;
    });
  };
  const undo = () => {
    if (projectReady) { if (layerCanUndo) setHistoryCommand({ seq: Date.now() + Math.random(), action: 'undo' }); return; }
    if (!past.length) return; const prev = past[past.length - 1]; setPast(x => x.slice(0, -1)); setFuture(x => [...x, edits]); setEdits(prev);
  };
  const redo = () => {
    if (projectReady) { if (layerCanRedo) setHistoryCommand({ seq: Date.now() + Math.random(), action: 'redo' }); return; }
    if (!future.length) return; const next = future[future.length - 1]; setFuture(x => x.slice(0, -1)); setPast(x => [...x, edits]); setEdits(next);
  };
  const undoCallback = useRef(undo), redoCallback = useRef(redo);
  undoCallback.current = undo; redoCallback.current = redo;
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (document.querySelector('.n2-asset-preview-dialog[open]')) {
        return;
      }

      const el = event.target as HTMLElement | null;
      if (el?.closest('input,textarea,[contenteditable="true"]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault(); if (event.shiftKey) redoCallback.current(); else undoCallback.current();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault(); redoCallback.current();
      }
    };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, []);
  const loadFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setStatus('Chỉ hỗ trợ JPG, PNG, WebP'); return; }
    if (file.size > MAX_BYTES) { setStatus('Ảnh vượt quá 20MB'); return; }
    if (!projectReady || assetBusy || projectBusy) { setStatus('Hãy chờ Project tải xong trước khi thêm ảnh.'); return; }
    setAssetBusy(true); setStatus('Đang tải ảnh lên…');
    try {
      // Upload FIRST; do not replace currently saved image on failure.
      const uploaded = await assetApi.upload(projectId, file, 'ORIGINAL');
      // Persist the asset reference before replacing the visible image.
      const latest = await editorStateApi.load(projectId);
      const previous = (latest.n1Editor && typeof latest.n1Editor === 'object' && !Array.isArray(latest.n1Editor))
        ? latest.n1Editor as Record<string, unknown> : {};
      const next = { ...latest, n1Editor: { ...previous, edits: initial, activeAssetId: uploaded.assetId, updatedAt: new Date().toISOString() } };
      await editorStateApi.save(projectId, next);
      setProjectState(next);
      lastSavedRef.current = JSON.stringify({ edits: initial, past: [], future: [], activeAssetId: uploaded.assetId });
      // N1_PROJECT_THUMBNAIL_V1
      let thumbnailUpdated = true;
      try { await assetApi.setProjectThumbnail(projectId, uploaded.assetId); }
      catch (err) { thumbnailUpdated = false; console.warn('Cannot set thumbnail', err); }
      setImage(uploaded.url);
      setActiveAssetId(uploaded.assetId);
      setFileName(uploaded.originalFileName || file.name);
      setEdits(initial); setPast([]); setFuture([]);
      setStatus(thumbnailUpdated ? 'Đã lưu ảnh và cập nhật ảnh bìa.' : 'Đã lưu ảnh, chưa cập nhật được ảnh bìa.');
    } catch (err) {
      setStatus('Chưa lưu được ảnh. Ảnh trước vẫn được giữ.');
      console.error('Asset upload/save failed', err);
    } finally { setAssetBusy(false); }
  };
  const adjustedFilter = () => {
    const p = presets.find(p => p.id === edits.preset)?.filter ?? 'none';
    return `brightness(${edits.brightness * edits.lux / 10000}) contrast(${edits.contrast}%) saturate(${edits.saturation}%) hue-rotate(${edits.temperature / 3}deg) ${p === 'none' ? '' : p} blur(${edits.blur}px)`;
  };
  const currentImageForGemini = async (): Promise<Blob> => {
    if (!image) throw new Error('Hãy chọn ảnh trước.');
    if (projectReady) return layersBridgeRef.current.renderPng();
    return new Promise<Blob>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const sideways = Math.abs(edits.rotation / 90) % 2 === 1;
        const canvas = document.createElement('canvas');
        canvas.width = sideways ? img.naturalHeight : img.naturalWidth;
        canvas.height = sideways ? img.naturalWidth : img.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) { reject(new Error('Không thể dựng ảnh')); return; }
        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate(edits.rotation * Math.PI / 180);
        context.scale(edits.flipped ? -1 : 1, 1);
        context.filter = adjustedFilter();
        context.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Không thể xuất ảnh hiện tại')), 'image/png');
      };
      img.onerror = () => reject(new Error('Không tải được ảnh hiện tại'));
      img.src = image;
    });
  };
  const openVersions = async () => {
    if (!projectReady || assetBusy || projectBusy) return;
    setVersionsOpen(true); setVersionsBusy(true); setVersionsError('');
    try { setVersions(await projectVersionsApi.list(projectId)); }
    catch (err) { console.error('Versions list failed', err); setVersionsError('Không tải được mốc lưu. Vui lòng thử lại.'); }
    finally { setVersionsBusy(false); }
  };
  const createVersion = async () => {
    if (!projectReady || assetBusy || projectBusy || versionsBusy) return;
    if (image?.startsWith('blob:') && activeAssetId === null) {
      setVersionsError('Ảnh Gemini vẫn là bản xem trước. Hãy upload ảnh lên Project trước khi tạo mốc.'); return;
    }
    setVersionsBusy(true); setVersionsError('');
    try {
      // A checkpoint must match persisted data, not unsaved screen changes.
      await latestSaveRef.current();
      await saveQueueRef.current;
      const expected = JSON.stringify({ edits, past: past.slice(-40), future: future.slice(-40), activeAssetId });
      if (lastSavedRef.current !== expected) throw new Error('Save did not reach latest changes');
      await projectVersionsApi.create(projectId, versionLabel.trim().slice(0, 150));
      setVersions(await projectVersionsApi.list(projectId));
      setVersionLabel(''); setStatus('Đã tạo mốc phiên bản của Project.');
    } catch (err) { console.error('Create version failed', err); setVersionsError('Chưa thể lưu phiên bản. Kiểm tra kết nối rồi thử lưu lại.'); }
    finally { setVersionsBusy(false); }
  };
  const restoreVersion = async (v: ProjectVersion) => {
    if (versionsBusy || projectBusy || assetBusy) return;
    if (!window.confirm(`Khôi phục phiên bản "${v.label || 'Không đặt tên'}"?\n\nTrạng thái đã lưu hiện tại sẽ được giữ thành một mốc an toàn trước khi khôi phục. Các chỉnh sửa chưa được lưu có thể mất.`)) return;
    setVersionsBusy(true); setVersionsError('');
    try {
      // Drain any in-flight autosave before restoring server state.
      setAutosaveReady(false);
      await saveQueueRef.current.catch(() => { });
      await layersBridgeRef.current.prepare();
      await projectVersionsApi.restore(projectId, v.versionId);
      window.location.reload();
    } catch (err) {
      console.error('Restore version failed', err);
      setVersionsError('Khôi phục thất bại. Trạng thái hiện tại chưa được thay thế; hãy thử lại.');
      layersBridgeRef.current.resume(); setAutosaveReady(true); setVersionsBusy(false);
    }
  };


  // N1_LOCAL_AI_BRIDGE_V1 - preserve N3 layers and persist N1 active image.
  const applyLocalAi = async (
    job: LocalAiJob,
    expectedMaskSourceKey?: string
  ) => {
    const isMaskApply = expectedMaskSourceKey !== undefined;
    if (isMaskApply && !selectedImageLayer?.isBase) {
      throw new Error('Hãy chọn lớp ảnh chính để áp dụng mặt nạ AI.');
    }
    const makeupLayerId = selectedImageLayer?.id;

    if (!makeupLayerId) {
      throw new Error('Hãy chọn lớp ảnh cần xử lý.');
    }

    if (
      isMaskApply &&
      (
        selected !== 'n2-mask' ||
        layersBridgeRef.current.getMaskSourceKey?.() !== expectedMaskSourceKey
      )
    ) {
      throw new Error('Lớp ảnh nguồn đã thay đổi.');
    }
    if (selectedImageLayer?.locked) throw new Error('Hãy mở khóa lớp ảnh trước khi áp dụng AI.');
    if (!job.resultAssetId || job.status !== 'COMPLETED' || job.projectId !== projectId) throw new Error('Invalid Local AI Job');
    if ('inputAssetId' in job && typeof job.inputAssetId === 'number' && job.inputAssetId !== activeAssetId) throw new Error('Kết quả này thuộc ảnh khác. Hãy chọn lại lớp ảnh đã xử lý.');
    setAutosaveReady(false);
    try {
      await saveQueueRef.current.catch(() => { });
      await layersBridgeRef.current.prepare();
      const resultAsset = await assetApi.get(projectId, job.resultAssetId);
      // Upscale MUST be a native-pixel change, not a CSS filter or canvas scale.
      // Fail closed if N4/Cloudinary returned the original resolution.
      if (selected === 'n4-upscale2' && image) {
        const factor = 2;
        const getPixels = (url: string) => new Promise<{ width: number; height: number }>((resolve, reject) => {
          const probe = new Image(); probe.onload = () => resolve({ width: probe.naturalWidth, height: probe.naturalHeight });
          probe.onerror = () => reject(new Error('Không đọc được pixel ảnh từ Cloudinary. Kiểm tra CORS/URL.')); probe.src = url;
        });
        const [before, after] = await Promise.all([getPixels(image), getPixels(resultAsset.url)]);
        if (Math.abs(after.width - before.width * factor) > 2 || Math.abs(after.height - before.height * factor) > 2) {
          throw new Error(`AI Upscale ${factor}× không hợp lệ: ảnh ${before.width}×${before.height}, kết quả ${after.width}×${after.height}; cần ${before.width * factor}×${before.height * factor}. Vui lòng thử lại.`);
        }
        setStatus(`Ảnh mới có kích thước ${after.width}×${after.height} pixel thực. Đang áp dụng…`);
      }
      // Validate native pixel dimensions BEFORE attaching the AI job or touching N3 state.
      if (makeupLayerId) {
        const state = await editorStateApi.load(projectId);
        const source = readComposition(state).find(l => l.id === makeupLayerId && l.assetId === activeAssetId);
        if (!source || source.locked || !source.visible || lastImageSelection.current !== makeupLayerId) {
          throw new Error('Lớp ảnh nguồn đã thay đổi, bị khóa hoặc bị ẩn.');
        }
      }
      if (
        isMaskApply &&
        layersBridgeRef.current.getMaskSourceKey?.() !== expectedMaskSourceKey
      ) {
        throw new Error('Ảnh nguồn đã thay đổi trong quá trình áp dụng.');
      }
      await localAiApi.attach(projectId, job.jobId);
      const latest = await editorStateApi.load(projectId);
      const previous = latest.n1Editor && typeof latest.n1Editor === 'object' && !Array.isArray(latest.n1Editor)
        ? latest.n1Editor as Record<string, unknown> : {};
      const existing = readComposition(latest);
      const base: ReturnType<typeof readComposition> = existing.length ? existing : (activeAssetId && image && !image.startsWith('blob:')
        ? [{
          id: `original-${activeAssetId}`, assetId: activeAssetId, url: image, name: fileName,
          visible: true, locked: false, opacity: 100, x: 0, y: 0, width: 100
        }] : []);
      // AI edits REPLACE the selected source photo in the composition, rather than
      // stacking a transparent cut-out over the old opaque image.
      // This does NOT delete the original Cloudinary asset or N3 history.
      const processedIndex = makeupLayerId
        ? existing.findIndex(l => l.id === makeupLayerId && l.assetId === activeAssetId)
        : base.findIndex(l => l.assetId === activeAssetId);

      if (makeupLayerId && (processedIndex < 0 || base[processedIndex].locked || !base[processedIndex].visible || lastImageSelection.current !== makeupLayerId)) {
        throw new Error('Không thể áp dụng kết quả AI vào lớp ảnh nguồn.');
      }

      const sourceIndex = processedIndex >= 0 ? processedIndex : base.findIndex(l => l.x === 0 && l.y === 0 && l.width === 100);
      const output = {
        id: sourceIndex >= 0 ? base[sourceIndex].id : `ai-${job.jobId}-${job.resultAssetId}`,
        assetId: job.resultAssetId, url: resultAsset.url,
        name: resultAsset.originalFileName || `AI ${job.jobId}`,
        visible: sourceIndex >= 0 ? base[sourceIndex].visible : true, locked: sourceIndex >= 0 ? base[sourceIndex].locked : false, opacity: sourceIndex >= 0 ? base[sourceIndex].opacity : 100,
        z: sourceIndex >= 0 ? base[sourceIndex].z : undefined,
        x: sourceIndex >= 0 ? base[sourceIndex].x : 0,
        y: sourceIndex >= 0 ? base[sourceIndex].y : 0,
        width: sourceIndex >= 0 ? base[sourceIndex].width : 100,
        cropX: sourceIndex >= 0 ? base[sourceIndex].cropX : undefined,
        cropY: sourceIndex >= 0 ? base[sourceIndex].cropY : undefined,
        cropZoom: sourceIndex >= 0 ? base[sourceIndex].cropZoom : undefined,
        cropRatio: sourceIndex >= 0 ? base[sourceIndex].cropRatio : edits.ratio,
        rotation: sourceIndex >= 0 ? base[sourceIndex].rotation ?? 0 : 0,
        flipped: sourceIndex >= 0 ? base[sourceIndex].flipped ?? false : false,
        preset: 'original', brightness: 100, contrast: 100, saturation: 100, lux: 100, blur: 0, temperature: 0, highlights: 100
      };
      const replacingBackground = selected === 'n4-removeBg';
      const resultLayers = sourceIndex < 0 ? [...base, output] : base.map((layer, index) => {
        if (index === sourceIndex) return output;
        // For background removal, hide old full-frame photo duplicates,
        // above OR below the output, so transparent pixels reveal no old photo.
        // Auxiliary objects, stickers and partial image layers are untouched.
        if (replacingBackground && layer.x === 0 && layer.y === 0 && layer.width === 100) {
          return { ...layer, visible: false };
        }
        return layer;
      });
      // Preserve N3 objects/history; only touch N1's separate composition slot.
      const oldComposition = typeof latest.n1Composition === 'object' && latest.n1Composition && !Array.isArray(latest.n1Composition)
        ? latest.n1Composition as Record<string, unknown> : {};
      const oldBackground = oldComposition.background && typeof oldComposition.background === 'object' && !Array.isArray(oldComposition.background)
        ? oldComposition.background as Record<string, unknown> : {};
      // Persist the authoritative primary asset. Canvas display dimensions are
      // intentionally viewport-fit, while export must use native AI pixels.
      const upscaleScale = selected === 'n4-upscale2' ? 2 : null;
      const oldHistory = oldComposition.editorHistory && typeof oldComposition.editorHistory === 'object' ? oldComposition.editorHistory as { past?: unknown[] } : {};
      const prior = { layers: base, creative: Array.isArray(oldComposition.creative) ? oldComposition.creative : [], background: { type: 'transparent', color: '#ffffff', url: '', assetId: null, ...oldBackground }, frame: typeof oldComposition.frame === 'string' ? oldComposition.frame : 'none', groupFilter: typeof oldComposition.groupFilter === 'string' ? oldComposition.groupFilter : 'original' };
      const pastHistory = [...(Array.isArray(oldHistory.past) ? oldHistory.past : []), prior].slice(-20);
      while (pastHistory.length && new TextEncoder().encode(JSON.stringify(pastHistory)).length > 160000) pastHistory.shift();
      const nextComposition = {
        ...oldComposition, version: 1, layers: resultLayers, editorHistory: { past: pastHistory, future: [] },
        primaryAssetId: job.resultAssetId,
        ...(upscaleScale ? { lastUpscale: { scale: upscaleScale, assetId: job.resultAssetId, jobId: job.jobId } } : {}),
        // Keep the user's chosen replacement background; only default to transparent
        // when they have not explicitly chosen a color/image background.
        ...(replacingBackground && (!oldBackground.type || oldBackground.type === 'transparent') ? { background: { ...oldBackground, type: 'transparent' } } : {})
      };
      await editorStateApi.save(projectId, {
        ...latest, n1Composition: nextComposition,
        n1Editor: {
          ...previous, activeAssetId: job.resultAssetId,
          edits: { ...initial, ratio: edits.ratio, zoom: edits.zoom }, past: [], future: [], updatedAt: new Date().toISOString()
        }
      });
      try { await assetApi.setProjectThumbnail(projectId, job.resultAssetId) }
      catch (err) { console.warn('Local AI thumbnail update failed', err) }
      window.location.reload();
    } catch (err) { layersBridgeRef.current.resume(); setAutosaveReady(true); setStatus(err instanceof Error ? err.message : 'Không thể áp dụng kết quả AI'); throw err }
  };

  const exportImage = () => {
    if (!image) { setStatus('Hãy chọn ảnh trước khi xuất'); return; }
    setBusy(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sideways = Math.abs(edits.rotation / 90) % 2 === 1;
      const canvas = document.createElement('canvas'); canvas.width = sideways ? img.naturalHeight : img.naturalWidth; canvas.height = sideways ? img.naturalWidth : img.naturalHeight;
      const context = canvas.getContext('2d'); if (!context) { setBusy(false); setStatus('Không tạo được ảnh xuất'); return; }
      context.translate(canvas.width / 2, canvas.height / 2); context.rotate(edits.rotation * Math.PI / 180); context.scale(edits.flipped ? -1 : 1, 1); context.filter = adjustedFilter(); context.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      canvas.toBlob(blob => {
        setBusy(false); if (!blob) { setStatus('Không thể xuất ảnh'); return; }
        const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${projectName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'project'}.png`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); setStatus('Đã xuất PNG về máy');
      }, 'image/png');
    };
    img.onerror = () => { setBusy(false); setStatus('Không đọc được ảnh để xuất; kiểm tra Cloudinary CORS.'); }; img.src = image;
  };
  const handleExportMask = async () => {
    if (
      !maskData ||
      !projectReady ||
      assetBusy ||
      projectBusy ||
      maskExportBusy
    ) return;

    setMaskExportBusy(true);
    setStatus('Đang xuất mặt nạ...');

    try {
      const source = await layersBridgeRef.current.renderPng();
      const bitmap = await createImageBitmap(source);

      try {
        const blob = await exportMaskPng(
          maskData,
          bitmap.width,
          bitmap.height
        );

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');

        anchor.href = url;
        anchor.download = `mask-${projectId}.png`;

        anchor.click();

        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);

        setStatus('Đã xuất mặt nạ PNG về máy.');
      } finally {
        bitmap.close();
      }
    } catch (error) {
      console.error('Mask export failed', error);
      setStatus('Không thể xuất mặt nạ. Vui lòng thử lại.');
    } finally {
      setMaskExportBusy(false);
    }
  };
  const handleApplyMaskAi = async () => {
    if (
      !maskAiPreview ||
      maskAiPreview.mask !== maskData ||
      maskExportBusy ||
      maskAiRunningRef.current ||
      assetBusy ||
      projectBusy ||
      !projectReady ||
      !autosaveReady
    ) return;

    const preview = maskAiPreview;

    if (
      layersBridgeRef.current.getMaskSourceKey?.() !==
      preview.sourceKey
    ) {
      setMaskAiPreview(null);
      setStatus('Ảnh nguồn đã thay đổi. Hãy xử lý lại mặt nạ.');
      return;
    }

    maskAiRunningRef.current = true;
    setMaskExportBusy(true);

    try {
      setStatus('Đang áp dụng kết quả AI...');

      await applyLocalAi(
        preview.job,
        preview.sourceKey
      );

      setMaskAiPreview(null);
      setMaskData(null);
      setSelectionRegion(null);

      maskSourceKeyRef.current = null;
      selectionSourceKeyRef.current = null;

      setStatus('Đã áp dụng kết quả xóa vật thể.');
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : 'Không thể áp dụng kết quả AI.'
      );
    } finally {
      maskAiRunningRef.current = false;
      setMaskExportBusy(false);
    }
  };
  const handleRemoveByMask = async () => {
    if (!selectedImageLayer?.isBase) {
      setStatus('Xóa vật thể bằng Mask hiện hỗ trợ lớp ảnh chính.');
      return;
    }
    if (
      !maskData ||
      !projectReady ||
      !activeAssetId ||
      !autosaveReady ||
      assetBusy ||
      projectBusy ||
      maskExportBusy ||
      maskAiRunningRef.current
    ) return;

    const bridge = layersBridgeRef.current;
    const sourceKey = bridge.getMaskSourceKey?.();

    if (!sourceKey || !bridge.exportSourceMask) {
      setStatus('Hãy chọn lớp ảnh đang hiển thị và chưa bị khóa.');
      return;
    }

    if (maskSourceKeyRef.current !== sourceKey) {
      setStatus('Ảnh nguồn đã thay đổi. Hãy tạo lại mặt nạ.');
      return;
    }

    const currentMask = maskData;

    const checkSource = () => {
      if (
        layersBridgeRef.current.getMaskSourceKey?.() !== sourceKey ||
        maskSourceKeyRef.current !== sourceKey
      ) {
        throw new Error('Ảnh nguồn đã thay đổi.');
      }
    };

    maskAiRunningRef.current = true;
    setMaskExportBusy(true);
    setMaskAiPreview(null);

    try {
      setStatus('Đang chuẩn bị mặt nạ ảnh nguồn...');

      const source = await bridge.exportSourceMask(
        currentMask,
        sourceKey
      );

      checkSource();

      if (
        source.projectId !== projectId ||
        source.assetId !== activeAssetId
      ) {
        throw new Error('Mặt nạ không thuộc ảnh hiện tại.');
      }

      const file = new File(
        [source.blob],
        `mask-${source.assetId}-${Date.now()}.png`,
        { type: 'image/png' }
      );

      setStatus('Đang tải mặt nạ lên hệ thống...');

      const uploaded = await assetApi.upload(
        projectId,
        file,
        'MASK'
      );

      checkSource();

      if (
        uploaded.width !== source.width ||
        uploaded.height !== source.height
      ) {
        throw new Error('Kích thước mặt nạ đã tải lên không hợp lệ.');
      }

      setStatus('AI đang xóa vật thể bằng LaMa...');

      const receipt = await n4LocalAiApi.removeObject(
        {
          projectId,
          assetId: source.assetId
        },
        uploaded.assetId
      );

      const result = await n4LocalAiApi.waitForJob(
        receipt.jobId,
        { timeoutMs: 900_000 }
      );

      checkSource();

      if (
        result.projectId !== projectId ||
        result.inputAssetId !== source.assetId ||
        !result.resultAssetId ||
        !result.resultUrl
      ) {
        throw new Error('Kết quả AI không thuộc ảnh nguồn.');
      }

      setMaskAiPreview({
        job: result,
        sourceKey,
        mask: currentMask
      });

      setStatus('Đã xóa vật thể. Hãy kiểm tra kết quả trước khi áp dụng.');
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : 'Không thể xóa vật thể bằng mặt nạ.'
      );
    } finally {
      maskAiRunningRef.current = false;
      setMaskExportBusy(false);
    }
  };
  const handleTool = (id: string) => {
    setSelected(id);
    if (id === 'add-image') { if (window.innerWidth > 760) setLayersOpen(true); layersBridgeRef.current.pickImage(); setStatus('Chọn ảnh để chèn lên ảnh chính. Các ảnh vẫn là layer chỉnh được.'); return; }
    if (id === 'bg-color' || id === 'bg-image' || id === 'bg-transparent') { if (id === 'bg-image') layersBridgeRef.current.pickBackground(); else setBackgroundCommand({ seq: Date.now() + Math.random(), type: id === 'bg-color' ? 'color' : 'transparent' }); return; }
    if (id.startsWith('frame-')) { setFrameCommand({ seq: Date.now() + Math.random(), frame: id.slice(6) }); return; }
    if (id === 'n4-makeup' || id === 'n4-removeObject') return;
    if (N4_TOOLS[id]) return;
    if (id === 'prompt') { if (projectReady && !assetBusy && !projectBusy) setGeminiOpen(true); else setStatus('Hãy chờ Project tải xong.'); return; }
    if (id === 'rotate') mutate({ rotation: (edits.rotation + 90) % 360 });
    if (id === 'flip') mutate({ flipped: !edits.flipped });
    if (id === 'auto') mutate({ brightness: 108, contrast: 108, saturation: 110, lux: 105 });
    if (id === 'crop') { setStatus('Kéo các góc, cạnh hoặc di chuyển ảnh, rồi bấm Áp dụng.'); }
    if (presets.some(p => p.id === id)) {
      setGroupFilterCommand({ seq: Date.now() + Math.random(), filter: id });
      setEdits(v => ({ ...v, preset: id }));
      setStatus('Đã áp dụng bộ lọc cho TOÀN BỘ bố cục: nền + ảnh + chữ + sticker. Các layer vẫn sửa riêng được.');
      return;
    }
    if (currentCategory.children.find(x => x.id === id)?.status === 'soon') setStatus('Công cụ này đang chờ module AI / Creative của nhóm tích hợp');
  };
  const slider = (label: string, key: keyof Edits, min: number, max: number, unit = '%') => (
    <label className="lv3-slider" key={key}><span>{label}<b>{edits[key]}{unit}</b></span>
      <input type="range" min={min} max={max} value={Number(edits[key])} onChange={e => mutate({ [key]: Number(e.target.value) } as Partial<Edits>)} disabled={!image || (projectReady && (!selectedImageLayer || selectedImageLayer.locked))} />
    </label>
  );
  const viewStyle: CSSProperties = { filter: adjustedFilter(), transform: `rotate(${edits.rotation}deg) scaleX(${edits.flipped ? -1 : 1}) scale(${edits.zoom / 100})` };
  return <div className="lv3-root lv3-ux-final lumina-v8" data-category={active}>
    <input ref={inputRef} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={loadFile} />
    <aside className={`lv3-rail ${sidebarOpen ? '' : 'lv3-rail-small'}`} aria-label="Các nhóm công cụ">
      <button className="lv3-rail-brand" title="Lumina Studio" onClick={() => navigate('/')}><Sparkles size={26} />{sidebarOpen && <strong>LUMINA <small>STUDIO</small></strong>}</button>
      <button className="lv3-rail-collapse" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(v => !v)} title={sidebarOpen ? 'Thu gọn' : 'Mở rộng'} aria-label={sidebarOpen ? 'Thu gọn thanh công cụ' : 'Mở rộng thanh công cụ'}>{sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}</button>
      <EditorRailNav items={categories} active={active} expanded={sidebarOpen} onSelect={openToolGroup} />
    </aside>
    <div className="lv3-main">
      <header className="lv3-topbar">
        <div className="lv3-top-left">
          <button className="lv3-icon-btn" aria-label="Về dự án" title="Về dự án" onClick={() => navigate('/projects')}><ArrowLeft size={18} /></button>
          <div className="lv3-project"><strong title={projectName}>{projectName}</strong><small title={fileName}>{fileName}</small></div>
          <button className="studio-checkpoints" onClick={() => void openVersions()} disabled={!projectReady || projectBusy || assetBusy} title="Tạo và khôi phục mốc lưu"><History size={16} /><span>Mốc lưu</span></button>
        </div>
        <div className="lv3-top-actions">
          <button onClick={undo} disabled={(active === 'edit' && selected === 'crop') || (projectReady ? !layerCanUndo : !past.length)} aria-label="Hoàn tác" title="Hoàn tác (Ctrl+Z)"><Undo2 size={18} /></button>
          <button onClick={redo} disabled={(active === 'edit' && selected === 'crop') || (projectReady ? !layerCanRedo : !future.length)} aria-label="Làm lại" title="Làm lại (Ctrl+Y)"><Redo2 size={18} /></button>
          <span className="lv3-split" />
          <button className="studio-save-state" onClick={() => void saveToProject()} disabled={!projectReady || projectBusy || assetBusy} title="Tự động lưu thay đổi. Bấm để lưu ngay." aria-live="polite"><Cloud size={16} /><span>{savePhase === 'error' ? 'Lưu lỗi · Thử lại' : projectBusy || savePhase === 'saving' ? 'Đang lưu…' : savePhase === 'pending' ? 'Chờ lưu…' : savePhase === 'saved' ? 'Đã lưu' : 'Tự động lưu'}</span></button>
          <button className="lv3-purple-button" onClick={() => { if (projectReady) setExportCommand(v => v + 1); else exportImage(); }} disabled={!image || isBusy || !!activeComparison || selected === 'n4-makeup' || selected === 'face-slim' || selected === 'n4-removeObject' || (selected === 'face-sticker' && !!faceStickerDraft) || (active === 'edit' && selected === 'crop')} title={selected === 'n4-makeup' ? 'Áp dụng makeup hoặc rời công cụ trước khi xuất ảnh' : undefined}><Download size={17} />Xuất ảnh</button>
        </div>
      </header>
      <div className="lv3-body">
        <section id="editor-toolbox" ref={toolbox} onScroll={event => { if (!toolboxCollapsed) toolScroll.current.set(toolKey, event.currentTarget.scrollTop); }} className={`lv3-toolbox ${toolboxCollapsed ? 'lv3-toolbox-collapsed' : ''}`} aria-label={`Công cụ ${currentCategory.label}`}>
          <div className="lv3-toolbox-title"><div><h2>{currentCategory.label}</h2></div><button className="lv3-icon-btn" aria-expanded={!toolboxCollapsed} aria-controls="editor-tool-content" title={toolboxCollapsed ? "Mở bảng công cụ" : "Thu gọn bảng công cụ"} aria-label={toolboxCollapsed ? "Mở bảng công cụ" : "Đóng bảng công cụ"} onClick={() => setToolboxCollapsed(v => !v)}>{toolboxCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button></div>
          {active==='face' && <nav className="v7-face-grid" aria-label="Chỉnh khuôn mặt">{FACE_GROUPS.map(g=><button type="button" key={g.label} data-face-group={g.label} title={g.label === 'Hiệu ứng' ? 'Hiệu ứng khuôn mặt' : g.label} aria-pressed={faceTab===g.label} onClick={()=>{if(g.label==='Thon mặt')handleTool('face-slim');else if(g.label==='Hiệu ứng')handleTool('face-sticker');else{setFaceGroup(g.label);handleTool('n4-makeup');}}}><FaceFeatureIcon name={g.icon}/><span>{g.label === 'Hiệu ứng' ? 'Hiệu ứng mặt' : g.label}</span></button>)}</nav>}
          <div className={`lv3-tool-grid${active === 'face' ? ' ux-face-tools-column' : ''}`} style={{ display: active === 'face' || active === 'filters' || active === 'adjust' || active === 'template' || currentCategory.children.length === 1 ? 'none' : undefined }}>{currentCategory.children.map(t => { const Icon = t.icon || WandSparkles; return <button key={t.id} data-tool-detail={t.id} className={`lv3-tool-item ${selected === t.id ? 'selected' : ''}`} onClick={() => handleTool(t.id)} aria-pressed={selected === t.id} title={t.label}><span className="lv3-tool-symbol">{active === 'face' ? <FaceFeatureIcon name={t.id === 'n4-makeup' ? 'makeup' : t.id === 'face-slim' ? 'contour' : 'sticker'} /> : <ToolDetailIcon id={t.id} fallback={<Icon size={21}/>}/>}</span><span>{t.label}</span>{t.status === 'soon' && <small>SAU</small>}</button> })}</div>
          <div id="editor-tool-content" className="v9-tool-content" ref={toolboxBody}>
          {active === 'edit' && selected === 'crop' && <div className="lv3-settings n64-crop-controls"><div ref={setCropControlsHost} /></div>}
          {active === 'design' && selected === 'drawing' && (
            <DrawingTool
              settings={inkSettings}
              onDrawingChange={setInkSettings}
              disabled={!projectReady || !image || assetBusy || projectBusy}
            />
          )}
          {active === 'design' && selected === 'n2-selection' && (
            <SelectionTool
              mode={regionMode}
              region={selectionRegion}
              disabled={!projectReady || !image || assetBusy || projectBusy}
              onModeChange={setRegionMode}
              onSelectionChange={setSelectionRegion}
            />
          )}
          {active === 'design' && selected === 'n2-mask' && (
            <>
              <MaskTool
                settings={maskSettings}
                hasMask={maskData !== null}
                hasSelection={selectionRegion !== null}
                disabled={
                  !projectReady ||
                  !image ||
                  assetBusy ||
                  projectBusy ||
                  maskExportBusy
                }
                onChange={setMaskSettings}
                onUseSelection={() => {
                  if (!selectionRegion) return;

                  maskSourceKeyRef.current =
                    selectionSourceKeyRef.current;

                  setMaskAiPreview(null);
                  setMaskData(maskFromSelection(selectionRegion));
                  setStatus('Đã tạo mặt nạ từ vùng chọn.');
                }}
                onInvert={() => {
                  setMaskAiPreview(null);
                  setMaskData(current =>
                    current ? invertMask(current) : null
                  );
                  setStatus('Đã đảo mặt nạ.');
                }}
                onClear={() => {
                  maskSourceKeyRef.current = null;
                  setMaskAiPreview(null);
                  setMaskData(null);
                  setStatus('Đã đặt lại mặt nạ.');
                }}
                onExport={() => void handleExportMask()}
              />

              <button
                type="button"
                className="lv3-purple-button"
                disabled={
                  !maskData ||
                  !projectReady ||
                  !activeAssetId ||
                  !autosaveReady ||
                  assetBusy ||
                  projectBusy ||
                  maskExportBusy ||
                  !!selectedImageLayer?.locked
                }
                onClick={() => void handleRemoveByMask()}
              >
                {maskExportBusy
                  ? 'Đang xử lý...'
                  : 'Xóa vật thể bằng Mask'}
              </button>

              {maskAiPreview && maskAiPreview.mask === maskData && (
                <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                  <strong>Kết quả xóa vật thể</strong>

                  <img
                    src={maskAiPreview.job.resultUrl ?? undefined}
                    alt="Kết quả xóa vật thể bằng AI"
                    style={{
                      width: '100%',
                      maxHeight: 260,
                      objectFit: 'contain',
                      borderRadius: 8
                    }}
                  />

                  <button
                    type="button"
                    className="lv3-purple-button"
                    disabled={
                      maskExportBusy ||
                      assetBusy ||
                      projectBusy ||
                      !autosaveReady ||
                      !!selectedImageLayer?.locked
                    }
                    onClick={() => void handleApplyMaskAi()}
                  >
                    Áp dụng vào ảnh
                  </button>

                  <button
                    type="button"
                    disabled={maskExportBusy}
                    onClick={() => setMaskAiPreview(null)}
                  >
                    Bỏ kết quả
                  </button>
                </div>
              )}
            </>
          )}
          {active === 'design' && selected === 'assets' && projectReady && (
            <AssetLibrary
              projectId={projectId}
              disabled={assetBusy || projectBusy || !autosaveReady}
              onAdd={asset => {
                layersBridgeRef.current.addExistingImage?.(asset);

                if (window.innerWidth > 760) {
                  setLayersOpen(true);
                }
              }}
            />
          )}
          {active === 'design' && selected === 'add-image' && (
            <div className="lv3-settings v8-insert-photo">
              <button
                type="button"
                className="v42-add-text"
                disabled={!projectReady || projectBusy || assetBusy}
                onClick={() => layersBridgeRef.current.pickImage()}
              >
                <ImagePlus size={17} /> Chọn ảnh từ máy
              </button>
              <p className="v44-hint">Ảnh được thêm vào một lớp riêng.</p>
            </div>
          )}
          {active === 'background' && !N4_TOOLS[selected] && <div className="lv3-settings v44-background-tools v46-background-panel">
            <div className="lv3-heading"><ImageIcon size={17} /> Thay nền ảnh</div>
            <p className="v44-hint">Chọn ảnh nền từ máy. Ảnh nền sẽ nằm <b>phía sau chủ thể</b>, được lưu cùng Project và tham gia bộ lọc khi xuất ảnh.</p>
            <button type="button" className="v46-background-primary" disabled={!projectReady || assetBusy} onClick={() => layersBridgeRef.current.pickBackground()}>
              <ImagePlus size={19} /> {backgroundSelection.type === 'image' ? 'Chọn ảnh nền khác' : 'Tải ảnh nền từ máy'}
            </button>
            {backgroundSelection.type === 'image' && backgroundSelection.url && <div className="v46-background-preview">
              <img src={backgroundSelection.url} alt="Xem trước nền hiện tại" />
              <span><strong>Đã chọn nền ảnh</strong><small>Đang nằm dưới ảnh chính, có thể đổi bất cứ lúc nào</small></span>
            </div>}
            <p className="v46-background-help">Nếu đã chọn nền mà <b>không thấy thay đổi</b>, ảnh chính đang che kín nền. Hãy vào <b>Xóa & thay nền → Xóa nền AI</b>, chờ hoàn tất rồi bấm <b>Áp dụng kết quả</b>.</p>
            <button type="button" className="v46-remove-bg-link" onClick={() => { setActive('background'); setSelected('n4-removeBg'); }}>Xóa nền bằng AI <ChevronRight size={15} /></button>
            <div className="v46-background-variants">
              <button type="button" className={backgroundSelection.type === 'transparent' ? 'chosen' : ''} onClick={() => setBackgroundCommand({ seq: Date.now() + Math.random(), type: 'transparent' })}>Trong suốt</button>
              <button type="button" className={backgroundSelection.type === 'color' ? 'chosen' : ''} onClick={() => setBackgroundCommand({ seq: Date.now() + Math.random(), type: 'color' })}>Nền màu</button>
            </div>
            {backgroundSelection.type === 'color' && <label className="v44-input-label">Màu nền <input type="color" value={backgroundSelection.color} onChange={ev => setBackgroundCommand({ seq: Date.now() + Math.random(), type: 'color', color: ev.target.value })} /></label>}
          </div>}
          {active === 'adjust' && <div className="lv3-settings"><div className="lv3-heading"><SlidersHorizontal size={17} /> Điều chỉnh ảnh đang chọn</div><p className="n5-adjust-hint">{selectedImageLayer ? (selectedImageLayer.locked ? 'Lớp ảnh đang khóa. Mở khóa để chỉnh.' : `Đang chỉnh: ${selectedImageLayer.name}`) : 'Chọn một lớp ảnh ở canvas hoặc bảng Các lớp.'}</p><button className="n1-reset-adjust" type="button" disabled={projectReady && (!selectedImageLayer || selectedImageLayer.locked)} onClick={() => mutate({ brightness: 100, contrast: 100, saturation: 100, lux: 100, blur: 0, temperature: 0, highlights: 100 })}>Đặt lại thông số</button>{slider('Độ sáng', 'brightness', 0, 200)}{slider('Tương phản', 'contrast', 0, 200)}{slider('Bão hòa', 'saturation', 0, 200)}{slider('Lux', 'lux', 0, 200)}{slider('Nhiệt độ màu', 'temperature', -100, 100, '°')}{slider('Độ chói', 'highlights', 0, 200)}{slider('Làm mờ', 'blur', 0, 20, 'px')}<div className="n1-adjust-actions"><button disabled={projectReady && (!selectedImageLayer || selectedImageLayer.locked)} onClick={() => handleTool('auto')}>Cân bằng màu nhanh</button></div></div>}
          {active === 'template' && <div className="n1-template-grid">{FRAME_PRESETS.map(({ id, name }) => <button key={id} onClick={() => handleTool('frame-' + id)}><span className={'n1-template-preview n1-frame-' + id}><span /></span><strong>{name}</strong></button>)}</div>}
          {active === 'filters' && <div className="v43-filter-sections v9-filter-groups">
            {[...new Set(presets.map(preset => preset.group))].map((group, index) => {
              const items = presets.filter(preset => preset.group === group);
              return <details key={group} open={index === 0 || items.some(preset => preset.id === edits.preset)}>
                <summary>{group}<span>{items.length}</span></summary>
                <div className="lv3-filters-grid">{items.map(preset => <button type="button" key={preset.id} onClick={() => handleTool(preset.id)}
                  aria-pressed={edits.preset === preset.id} className={edits.preset === preset.id ? 'chosen' : ''}>
                  <span className="lv3-filter-thumb">{image ? <img loading="lazy" src={image} alt="" style={{ filter: preset.filter }} /> : <Palette size={26} />}</span>
                  <span>{preset.name}</span>
                </button>)}</div>
              </details>;
            })}
          </div>}
          {selected === 'n4-removeObject' && <RemovalMaskPanel inlineHost={selectionHost} key={`${projectId}-${selected}-${activeAssetId}-${selectedImageLayer?.id ?? ''}`} projectId={projectId} assetId={activeAssetId} sourceUrl={image} disabled={!projectReady || assetBusy || projectBusy || !autosaveReady || !selectedImageLayer || selectedImageLayer.locked || !!(image?.startsWith('blob:'))} onApply={applyLocalAi} onComparison={setRemovalComparison} />}
          {selected === 'face-sticker' && (projectReady && activeAssetId && image && selectedImageLayer && !image.startsWith('blob:') ? <FaceStickerPanel key={`${projectId}-${activeAssetId}-${selectedImageLayer.id}`} projectId={projectId} assetId={activeAssetId} layerId={selectedImageLayer.id} disabled={assetBusy || projectBusy || !autosaveReady || selectedImageLayer.locked} onDraft={setFaceStickerDraft} onApply={d => layersBridgeRef.current.addFaceStickers?.(d) ?? false} /> : <p className="n5-adjust-hint">Chọn một lớp ảnh chân dung đã lưu để bắt đầu.</p>)}

          {selected === 'face-slim' && (activeAssetId && image && !image.startsWith('blob:') ? <FaceReshape key={`${projectId}-${activeAssetId}-${selectedImageLayer?.id ?? ''}`} projectId={projectId} assetId={activeAssetId} sourceUrl={image} disabled={!projectReady || assetBusy || projectBusy || !autosaveReady || !selectedImageLayer || selectedImageLayer.locked} onPreview={setReshapePreview} compare={liveCompare} onCompareChange={setLiveCompare} onApply={(a, id) => { const ok = layersBridgeRef.current.replaceExistingImage?.(a, id, selectedImageLayer?.id ?? ''); if (!ok) throw Error('Ảnh nguồn không còn được chọn hoặc đã khóa.'); setStatus('Đã áp dụng chỉnh thon mặt.'); }} /> : <p className="n5-adjust-hint">Chọn ảnh chân dung trước.</p>)}

          {active === 'face' && activeAssetId && image && !image.startsWith('blob:') ? <div hidden={selected !== 'n4-makeup'}>
            <MakeupLivePanel group={faceGroup} key={`${projectId}-${activeAssetId}-${selectedImageLayer?.id ?? ''}`} projectId={projectId} assetId={activeAssetId} sourceUrl={image} disabled={selected !== 'n4-makeup' || !projectReady || assetBusy || projectBusy || !autosaveReady || !selectedImageLayer || selectedImageLayer.locked} onPreview={setMakeupPreview} onApply={applyLocalAi} compare={liveCompare} onCompareChange={setLiveCompare} onFacesDetected={setMakeupFaces} onFaceSelected={setMakeupFaceIndex} faceSelectionRequest={makeupFaceRequest} onFaceSelectionBlocked={setMakeupFaceBlocked} />
          </div> : selected === 'n4-makeup' && <p className="n4c-entry">Hãy chọn ảnh đã lưu trong dự án.</p>}
          {N4_TOOLS[selected] && <LocalAiPanel key={`${projectId}-${selected}-${activeAssetId}-${selectedImageLayer?.id ?? ''}`} operation={N4_TOOLS[selected]} projectId={projectId} assetId={activeAssetId} sourceUrl={image} disabled={!projectReady || assetBusy || projectBusy || !autosaveReady || !selectedImageLayer || selectedImageLayer.locked || !!(image?.startsWith('blob:'))} onApply={applyLocalAi} onComparison={setAiComparison} />}

          {active === 'ai' && selected === 'prompt' && <div className="lv3-ai-box"><strong><Sparkles size={17} /> Lệnh chỉnh ảnh thông minh</strong>
            <p>Mô tả nội dung bạn muốn chỉnh sửa bằng tiếng Việt. AI sẽ lập các bước để bạn xem trước và xác nhận.</p><div className="ux-prompt-examples"><span>Ví dụ: Làm nét ảnh 2×</span><span>Thêm chữ ở góc dưới</span><span>Tăng sáng nhẹ và đổi nền</span></div>
            <button type="button" disabled={!projectReady || assetBusy || projectBusy} onClick={() => setGeminiOpen(true)}><WandSparkles size={17} /> Nhập câu lệnh</button></div>}

          {active === 'design' && selected === 'text' && (
            <div className="lv3-settings v44-text-tools">
              <div className="lv3-heading"><Type size={17} /> Văn bản</div>
              <p className="v44-hint">Chọn kiểu chữ hoặc kéo vào ảnh. Nhấp đúp để sửa nội dung.</p>
              <button type="button" className="v42-add-text ux-draggable" draggable={projectReady && !assetBusy && !projectBusy} onDragStart={e => beginCreativeDrag(e, {kind:'text', value:'Văn bản mới', fontFamily:newTextFont})} onClick={() => { setCreativeCommand({ seq: Date.now() + Math.random(), kind: 'text', fontFamily: selectedCreativeLayer?.kind === 'text' ? selectedCreativeLayer.fontFamily : newTextFont, value: 'Văn bản mới' }); if (window.innerWidth > 760) setLayersOpen(true); }}>+ Thêm chữ mới</button>
              <div className="v7-text-presets">{TEXT_PRESETS.map(preset => {
                const item = { kind: 'text' as const, value: preset.label, fontFamily: preset.font || newTextFont, fontSize: preset.fontSize };
                const ready = projectReady && !assetBusy && !projectBusy;
                return <button key={preset.label} type="button" disabled={!ready} draggable={ready}
                  style={{ fontFamily: item.fontFamily, fontSize: preset.sampleSize }}
                  onDragStart={event => beginCreativeDrag(event, item)}
                  onClick={() => setCreativeCommand({ ...item, seq: Date.now() + Math.random() })}>{preset.label}</button>;
              })}</div>
              {selectedCreativeLayer?.kind === 'text' ? <>
                <div className="v44-inspector-head"><strong>Đang chỉnh chữ đã chọn</strong><small>{selectedCreativeLayer.locked ? 'Đã khóa — mở khóa trong Layers' : 'Sửa ở đây hoặc nhấp đúp lên chữ'}</small></div>
                <label className="v44-input-label">Nội dung
                  <textarea rows={3} value={selectedCreativeLayer.value} disabled={selectedCreativeLayer.locked} onChange={ev => editCreative({ value: ev.target.value })} />
                </label>
                <label className="lv3-slider"><span>Giãn chữ <b>{selectedCreativeLayer.tracking}%</b></span>
                  <input type="range" min={-5} max={20} value={selectedCreativeLayer.tracking} disabled={selectedCreativeLayer.locked} onChange={event => editCreative({ tracking: Number(event.target.value) })} />
                </label>
                <label className="lv3-slider"><span>Giãn dòng <b>{selectedCreativeLayer.lineSpacing}%</b></span>
                  <input type="range" min={100} max={240} value={selectedCreativeLayer.lineSpacing} disabled={selectedCreativeLayer.locked} onChange={event => editCreative({ lineSpacing: Number(event.target.value) })} />
                </label>
              </> : null}
              <h3 className="v44-gallery-heading">Kiểu chữ <small>{matchingFonts.length} mẫu</small></h3><input type="search" className="v7-search" aria-label="Tìm phông chữ" placeholder="Tìm phông chữ…" value={fontQuery} onChange={ev=>setFontQuery(ev.target.value)}/>
              {matchingFonts.length === 0 && <p className="v8-search-empty" role="status">Không tìm thấy phông chữ.</p>}
              <div className="v44-font-gallery">{matchingFonts.map(font => <button type="button" key={font.name}
                className={`v44-font-card ${(selectedCreativeLayer?.kind === 'text' ? selectedCreativeLayer.fontFamily : newTextFont) === font.font ? 'active' : ''}`}
                disabled={selectedCreativeLayer?.locked === true}
                draggable={projectReady && !assetBusy && !projectBusy && !selectedCreativeLayer?.locked}
                onDragStart={e => beginCreativeDrag(e, {kind:'text', value:'Văn bản mới', fontFamily:font.font})}
                onClick={() => { setNewTextFont(font.font); if (selectedCreativeLayer?.kind === 'text') editCreative({ fontFamily: font.font }); else if(projectReady && !assetBusy && !projectBusy) setCreativeCommand({seq:Date.now()+Math.random(),kind:'text',value:'Văn bản mới',fontFamily:font.font}); }}
                title={`Kéo vào ảnh hoặc chọn ${font.name}`}>
                <span className="v44-font-preview" style={{ fontFamily: `"${font.font}", sans-serif` }}>{font.sample}</span><small>{font.name}</small>
              </button>)}</div>

            </div>
          )}

          {active === 'design' && selected === 'shape' && (
            <div className="lv3-settings">
              <div className="lv3-heading">Thư viện hình khối</div>
              <ShapeTool disabled={!projectReady || assetBusy || projectBusy}
                onAddShape={(shape) => {
                  const id = `${Date.now()}-${Math.random()}`;

                  setShapeItems((items) => [
                    ...items,
                    {
                      id,
                      shape,
                      x: 50,
                      y: 50,
                      width: 70,
                      height: 70,
                      rotation: 0,
                    },
                  ]);

                  setActiveObjectId(id);
                  setCreativeCommand({ seq: Date.now() + Math.random(), kind: 'shape', value: shape });
                  if (window.innerWidth > 760) setLayersOpen(true);
                  setStatus('Đã thêm hình khối. Có thể kéo, đổi màu và kích thước trên canvas.');
                }}
              />
            </div>
          )}

          {active === 'design' && selected === 'sticker' && (
            <div className="lv3-settings">
              <StickerTool
                canDrag={projectReady && !assetBusy && !projectBusy}
                onAddSticker={(sticker) => {
                  const id = `${Date.now()}-${Math.random()}`;

                  setStickerItems((items) => [
                    ...items,
                    {
                      id,
                      sticker,
                      x: 50,
                      y: 50,
                      width: 60,
                      height: 60,
                      rotation: 0,
                    },
                  ]);

                  setActiveObjectId(id);
                  setCreativeCommand({ seq: Date.now() + Math.random(), kind: 'sticker', value: sticker.emoji });
                  if (window.innerWidth > 760) setLayersOpen(true);
                  setStatus('Đã thêm sticker vào lớp riêng.');
                }}
              />
            </div>
          )}

          {active === 'design' &&
            !isRegionEditing &&
            selectedCreativeLayer?.kind === 'shape' &&
            (
              readInk(selectedCreativeLayer.value) ||
              readFaceSticker(selectedCreativeLayer.value)
            ) && (
              <div className="lv3-settings v44-text-properties v44-other-tools">
                <div className="lv3-heading">
                  Chỉnh đối tượng đã chọn
                </div>


                {selectedCreativeLayer.kind === 'shape' && (
                  <label>
                    Màu viền
                    <input
                      type="color"
                      value={selectedCreativeLayer.color}
                      disabled={selectedCreativeLayer.locked}
                      onChange={ev => editCreative({ color: ev.target.value })}
                    />
                  </label>
                )}

                <label>
                  Kích thước <b>{Math.round(selectedCreativeLayer.width)}%</b>
                  <input
                    type="range"
                    min="5"
                    max="120"
                    value={selectedCreativeLayer.width}
                    disabled={selectedCreativeLayer.locked}
                    onChange={ev => editCreative({ width: Number(ev.target.value) })}
                  />
                </label>

                <label>
                  Góc xoay <b>{selectedCreativeLayer.rotation}°</b>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    value={selectedCreativeLayer.rotation}
                    disabled={selectedCreativeLayer.locked}
                    onChange={ev => editCreative({ rotation: Number(ev.target.value) })}
                  />
                </label>

              </div>
            )}
          </div>
        </section>
        <section className="lv3-center">
          <div className="lv3-canvas-toolbar"><div className="lv3-toolbar-label"><Move size={16} /> Canvas</div><div className="lv3-toolbar-tools">{facePreview?.assetId===activeAssetId&&<button type="button" aria-pressed={liveCompare} onClick={()=>setLiveCompare(v=>!v)}>{liveCompare?'Đóng so sánh':'Trước / Sau'}</button>}<button type="button" aria-pressed={!toolboxCollapsed} onClick={() => { setToolboxCollapsed(v => !v); if (window.innerWidth <= 760) setLayersOpen(false); }}><SlidersHorizontal size={16} />{toolboxCollapsed ? 'Công cụ' : 'Ẩn công cụ'}</button><button type="button" onClick={() => { setLayersOpen(v => !v); if (window.innerWidth <= 760) setToolboxCollapsed(true); }}><Layers3 size={16} />{layersOpen ? 'Ẩn lớp' : 'Các lớp'}</button><button onClick={() => inputRef.current?.click()}><FolderOpen size={16} /> Mở ảnh</button></div></div>
          {active === 'design' && !isRegionEditing && selectedCreativeLayer?.kind === 'text' && (
            <div className="v44-text-properties n2-context-toolbar n2-text-toolbar">
              <label className="n2-font-select">
                Font chữ
                <select
                  value={selectedCreativeLayer.fontFamily}
                  disabled={selectedCreativeLayer.locked}
                  onChange={ev => {
                    setNewTextFont(ev.target.value);
                    editCreative({ fontFamily: ev.target.value });
                  }}
                >
                  {TEXT_FONT_STYLES.map(font => (
                    <option key={font.name} value={font.font}>
                      {font.name}
                    </option>
                  ))}
                </select>
              </label>
              <TextFormattingControls
                value={selectedCreativeLayer}
                disabled={selectedCreativeLayer.locked}
                onChange={editCreative}
              />

              <label>
                Màu chữ
                <input
                  type="color"
                  value={selectedCreativeLayer.color}
                  disabled={selectedCreativeLayer.locked}
                  onChange={ev => editCreative({ color: ev.target.value })}
                />
              </label>

              <label>
                Cỡ chữ <b>{selectedCreativeLayer.fontSize}px</b>
                <input
                  type="range"
                  min="10"
                  max="180"
                  value={selectedCreativeLayer.fontSize}
                  disabled={selectedCreativeLayer.locked}
                  onChange={ev => editCreative({ fontSize: Number(ev.target.value) })}
                />
              </label>

              <details className="v9-context-tools">
                <summary>Kích thước & xoay</summary>
                <div className="v9-context-fields">
                  <label>
                    Độ rộng <b>{Math.round(selectedCreativeLayer.width)}%</b>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={selectedCreativeLayer.width}
                      disabled={selectedCreativeLayer.locked}
                      onChange={ev => editCreative({ width: Number(ev.target.value) })}
                    />
                  </label>

                  <label>
                    Góc xoay <b>{selectedCreativeLayer.rotation}°</b>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={selectedCreativeLayer.rotation}
                      disabled={selectedCreativeLayer.locked}
                      onChange={ev => editCreative({ rotation: Number(ev.target.value) })}
                    />
                  </label>
                </div>
              </details>

            </div>
          )}
          {active === 'design' &&
            !isRegionEditing &&
            selectedCreativeLayer?.kind === 'shape' &&
            !readInk(selectedCreativeLayer.value) &&
            !readFaceSticker(selectedCreativeLayer.value) && (
              <div className="v44-text-properties n2-context-toolbar n2-shape-toolbar">
                <ShapeFormattingControls
                  value={selectedCreativeLayer}
                  disabled={selectedCreativeLayer.locked}
                  onChange={editCreative}
                />

                <details className="v9-context-tools">
                  <summary>Kích thước & xoay</summary>
                  <div className="v9-context-fields">
                    <label>
                      Kích thước <b>{Math.round(selectedCreativeLayer.width)}%</b>
                      <input
                        type="range"
                        min="5"
                        max="120"
                        value={selectedCreativeLayer.width}
                        disabled={selectedCreativeLayer.locked}
                        onChange={ev => editCreative({ width: Number(ev.target.value) })}
                      />
                    </label>

                    <label>
                      Góc xoay <b>{selectedCreativeLayer.rotation}°</b>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={selectedCreativeLayer.rotation}
                        disabled={selectedCreativeLayer.locked}
                        onChange={ev => editCreative({ rotation: Number(ev.target.value) })}
                      />
                    </label>
                  </div>
                </details>

              </div>
            )}
          {active === 'design' && !isRegionEditing && selectedCreativeLayer?.kind === 'sticker' && (
            <div className="v44-text-properties n2-context-toolbar n2-sticker-toolbar">
              <label>
                Sticker
                <input
                  type="text"
                  value={selectedCreativeLayer.value}
                  disabled={selectedCreativeLayer.locked}
                  onChange={ev => editCreative({ value: ev.target.value })}
                />
              </label>

              <details className="v9-context-tools">
                <summary>Kích thước & xoay</summary>
                <div className="v9-context-fields">
                  <label>
                    Kích thước <b>{Math.round(selectedCreativeLayer.width)}%</b>
                    <input
                      type="range"
                      min="5"
                      max="120"
                      value={selectedCreativeLayer.width}
                      disabled={selectedCreativeLayer.locked}
                      onChange={ev => editCreative({ width: Number(ev.target.value) })}
                    />
                  </label>

                  <label>
                    Góc xoay <b>{selectedCreativeLayer.rotation}°</b>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={selectedCreativeLayer.rotation}
                      disabled={selectedCreativeLayer.locked}
                      onChange={ev => editCreative({ rotation: Number(ev.target.value) })}
                    />
                  </label>
                </div>
              </details>
              <button
                type="button"
                aria-pressed={selectedCreativeLayer.flipped}
                disabled={selectedCreativeLayer.locked}
                onClick={() =>
                  editCreative({
                    flipped: !selectedCreativeLayer.flipped
                  })
                }
              >
                Lật ngang
              </button>
            </div>
          )}
          {active === 'design' && selected === 'add-image' && selectedImageLayer && (
            <div className="v44-text-properties n2-context-toolbar n2-image-toolbar">

              {!selectedImageLayer.isBase && (
                <label>
                  Kích thước <b>{Math.round(selectedImageLayer.width)}%</b>
                  <input
                    type="range"
                    min="5"
                    max="200"
                    value={selectedImageLayer.width}
                    disabled={selectedImageLayer.locked}
                    onChange={e => editImageLayer({
                      width: Number(e.target.value)
                    })}
                  />
                </label>
              )}

              <label>
                Góc xoay <b>{edits.rotation}°</b>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  value={edits.rotation}
                  disabled={selectedImageLayer.locked}
                  onChange={e => mutate({
                    rotation: Number(e.target.value)
                  })}
                />
              </label>

              <button
                type="button"
                aria-pressed={edits.flipped}
                disabled={selectedImageLayer.locked}
                onClick={() => mutate({
                  flipped: !edits.flipped
                })}
              >
                Lật ngang
              </button>

            </div>
          )}
          <div className="lv3-canvas-space n1-with-layers">
            {projectReady && <LayersWorkspace projectId={projectId} ready={projectReady} originalAssetId={activeAssetId} originalUrl={image}
              makeupFaceSelection={
                selected === 'n4-makeup' && activeAssetId && selectedImageLayer
                  ? {
                    assetId: activeAssetId,
                    layerId: selectedImageLayer.id,
                    faces: makeupFaces,
                    selectedFaceIndex: makeupFaceIndex,
                    disabled: makeupFaceBlocked || assetBusy || projectBusy || !autosaveReady || selectedImageLayer.locked,
                    onSelect: faceIndex => setMakeupFaceRequest(previous => ({
                      faceIndex,
                      seq: (previous?.seq ?? 0) + 1
                    }))
                  }
                  : null
              }
              originalName={fileName} makeupPreview={facePreview?.assetId === activeAssetId ? facePreview : null} comparison={activeComparison} canvasWidth={canvasSize.width} canvasHeight={canvasSize.height}
              sourceDocument={projectState} active={true} panelOpen={layersOpen} onRequestOriginalImage={() => inputRef.current?.click()} layerBridgeRef={layersBridgeRef} onZoomChange={next => setEdits(v => ({ ...v, zoom: next }))} onStatus={setStatus} projectName={projectName} ratio={edits.ratio} cropMode={active === 'edit' && selected === 'crop'} cropControlsHost={toolboxCollapsed ? null : cropControlsHost} drawingSettings={active === 'design' && selected === 'drawing' && inkSettings.enabled ? inkSettings : null} faceStickerDraft={selected === 'face-sticker' ? faceStickerDraft : null} regionSelection={active === 'design' && selected === 'n2-selection' ? { mode: regionMode, region: selectionRegion, disabled: !projectReady || !image || assetBusy || projectBusy || maskExportBusy, onChange: region => { selectionSourceKeyRef.current = region ? layersBridgeRef.current.getMaskSourceKey?.() ?? null : null; setSelectionRegion(region); } } : undefined} maskOverlay={
                active === 'design' && selected === 'n2-mask'
                  ? {
                    settings: maskSettings,
                    mask: maskData,
                    disabled:
                      !projectReady ||
                      !image ||
                      assetBusy ||
                      projectBusy ||
                      maskExportBusy,
                    onStroke: stroke => {
                      const key =
                        layersBridgeRef.current.getMaskSourceKey?.() ?? null;

                      const sameSource = maskSourceKeyRef.current === key;

                      maskSourceKeyRef.current = key;
                      setMaskAiPreview(null);

                      setMaskData(current =>
                        addMaskStroke(sameSource ? current : null, stroke)
                      );
                    }
                  }
                  : undefined
              }
              selectionMode={selected === 'n4-removeObject' && !activeComparison} onSelectionHost={setSelectionHost} onCropClose={() => setSelected('move')} onCropRatioChange={ratio => setEdits(v => v.ratio === ratio ? v : { ...v, ratio })} zoom={edits.zoom} exportCommand={exportCommand} historyCommand={historyCommand} frameCommand={frameCommand} backgroundCommand={backgroundCommand} groupFilterCommand={groupFilterCommand} onHistoryAvailability={(canUndo, canRedo) => { setLayerCanUndo(canUndo); setLayerCanRedo(canRedo); }}
              editCommand={layerCommand} creativeCommand={creativeCommand} creativeEditCommand={creativeEditCommand} imageLayerEditCommand={imageLayerEditCommand} onSelectCreativeLayer={handleCreativeSelection} onSelectImageLayer={handleImageLayerSelection} onSelectBackground={setBackgroundSelection} onSelectGroupFilter={filter => setEdits(v => v.preset === filter ? v : { ...v, preset: filter })}
              onSelectImageEdits={(v, asset) => { setEdits(old => ({ ...old, ...v } as Edits)); if (asset) { setActiveAssetId(asset.assetId); setImage(asset.url); setFileName(asset.name); } }} />}
            {!projectReady && (image ? (
              <div className="lv3-image-stage">
                <img
                  src={image}
                  alt="Ảnh đang chỉnh sửa"
                  style={viewStyle}
                />

                {textItems.map((item, index) => (
                  <div
                    key={item.id}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: `${35 + index * 8}%`,
                      transform: 'translate(-50%, -50%)',
                      color: '#ffffff',
                      fontSize: 28,
                      fontWeight: 700,
                      textShadow: '0 2px 5px #000000',
                      pointerEvents: 'none',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {item.text}
                  </div>
                ))}

                {shapeItems.map((item, index) => (
                  <div
                    key={item.id}
                    style={{
                      position: 'absolute',
                      left: `${35 + index * 8}%`,
                      top: '50%',
                      width: 70,
                      height: 70,
                      border: '3px solid #8b5cf6',
                      borderRadius:
                        item.shape === 'circle' ? '50%' :
                          item.shape === 'ellipse' ? '50%' :
                            item.shape === 'rounded-rectangle' ? '12px' : '0',
                      pointerEvents: 'none',
                    }}
                  />
                ))}

                {stickerItems.map((item, index) => (
                  <div
                    key={item.id}
                    style={{
                      position: 'absolute',
                      left: `${60 + index * 8}%`,
                      top: `${35 + index * 8}%`,
                      transform: 'translate(-50%, -50%)',
                      fontSize: 42,
                      pointerEvents: 'none',
                    }}
                  >
                    {item.sticker.emoji}
                  </div>
                ))}
              </div>
            ) : (
              <div className="lv3-empty">
                <div className="lv3-empty-orb">
                  <ImagePlus size={40} />
                </div>
                <h2>Bắt đầu với một bức ảnh</h2>
                <p>Thêm ảnh để sử dụng công cụ chỉnh sửa, bộ lọc và xem trước.</p>
                <button onClick={() => inputRef.current?.click()}>
                  <ImagePlus size={18} /> Chọn ảnh từ thiết bị
                </button>
                <small>JPG, PNG, WebP · Tối đa 20MB</small>
              </div>
            ))}
          </div>
          <div className="lv3-bottom"><span className="lv3-message" role="status" title={status}>{status}</span><div className="lv3-zoom"><button onClick={() => setEdits(v => ({ ...v, zoom: Math.max(50, v.zoom - 5) }))} title="Thu nhỏ"><ZoomOut size={17} /></button><b>{edits.zoom}%</b><button onClick={() => setEdits(v => ({ ...v, zoom: Math.min(1600, v.zoom + 5) }))} title="Phóng to"><ZoomIn size={17} /></button><button onClick={() => layersBridgeRef.current.fitView?.()} title="Vừa khung và căn giữa">Vừa khung</button></div></div>
        </section>
      </div>
    </div>
    {versionsOpen && <div className="n1-versions-overlay" onMouseDown={e => { if (e.target === e.currentTarget && !versionsBusy) setVersionsOpen(false) }}>
      <section className="n1-versions-panel" role="dialog" aria-modal="true" aria-label="Mốc lưu dự án">
        <header className="n1-versions-head"><div><small>LỊCH SỬ DỰ ÁN</small><h2>Mốc lưu của {projectName}</h2></div><button type="button" aria-label="Đóng" disabled={versionsBusy} onClick={() => setVersionsOpen(false)}>✕</button></header>
        <p className="n1-versions-hint">Tự động lưu giữ công việc hiện tại. Tạo mốc để giữ riêng một trạng thái và quay lại khi cần.</p>
        <div className="n1-versions-create"><input aria-label="Nhãn phiên bản" maxLength={150} value={versionLabel} placeholder="Ví dụ: Trước khi chỉnh màu" onChange={e => setVersionLabel(e.target.value)} disabled={versionsBusy} /><button type="button" onClick={() => void createVersion()} disabled={versionsBusy || assetBusy || projectBusy}><BookmarkPlus size={16} /> Tạo mốc</button></div>
        {versionsError && <p role="alert" className="n1-versions-error">{versionsError}</p>}
        <div className="n1-versions-list">{versionsBusy && versions.length === 0 ? <p>Đang tải phiên bản…</p> : versions.length === 0 ? <p>Chưa có mốc lưu. Đặt tên và tạo mốc đầu tiên để giữ lại trạng thái bạn thích.</p> : versions.map(v => <div className="n1-versions-item" key={v.versionId}><div><strong>{v.label || `Mốc #${v.versionId}`}</strong><small>{new Date(v.createdAt).toLocaleString('vi-VN')}</small></div><button type="button" disabled={versionsBusy || assetBusy || projectBusy} onClick={() => void restoreVersion(v)}>Khôi phục</button></div>)}</div>
      </section>
    </div>}
    {geminiOpen && projectReady && <GeminiChat projectId={projectId} originalPreview={image ?? ''} createSource={currentImageForGemini}
      onPreviewEditorTools={(steps: Step[]) => layersBridgeRef.current.previewCommands(steps)}
      onApplyEditorTools={(steps: Step[], version: number) => layersBridgeRef.current.applyCommands(steps, version)}
      onFlushEditor={() => layersBridgeRef.current.flush()}
      onApplied={() => { setGeminiOpen(false); setProjectRefresh(count => count + 1); }} onClose={() => setGeminiOpen(false)} />}
  </div>;
}
// LUMINA_V53_X2_ONLY
