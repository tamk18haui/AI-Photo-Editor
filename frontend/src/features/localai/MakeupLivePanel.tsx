/* LUMINA_V71_VISUAL_POLISH */
import { MakeupEffectIcon } from '../../components/VisualToolIcon';
import { Columns2, RotateCcw } from 'lucide-react';
/* LUMINA_UI_V6 */
import { useEffect, useRef, useState } from 'react';
import { n4LocalAiApi } from '../../services/n4LocalAiApi';
import type { FaceData, MakeupEffect, MakeupSetting } from '../../services/n4LocalAiApi';
import type { LocalAiJob } from '../../services/localAiApi';
import { apiClient } from '../../services/apiClient';
import './makeup-live.css';

type Preview = { assetId: number; url: string };
type Props = {
    group?: string;
    projectId: number;
    assetId: number;
    sourceUrl: string;
    disabled: boolean;
    onPreview: (p: Preview | null) => void;
    compare: boolean;
    onCompareChange: (open: boolean) => void;
    onApply: (j: LocalAiJob) => Promise<void>;
    onFacesDetected?: (faces: FaceData[]) => void;
    onFaceSelected?: (faceIndex: number | null) => void;
    faceSelectionRequest?: { faceIndex: number; seq: number } | null;
    onFaceSelectionBlocked?: (blocked: boolean) => void;
};
type Def = { id: MakeupEffect; name: string; group: string; color?: string; palette?: string[] };
const lips = ['#bc8a7b', '#bd746f', '#b6566a', '#cb755f', '#b34652', '#882f52', '#c85175', '#985244', '#925e70'];
const skin = ['#e7bba0', '#d2ae96', '#c79a7b', '#ac795b', '#8e624c', '#704a39'];
const pink = ['#d69a91', '#d48a84', '#c98293', '#c77b87', '#c58066', '#b37587'];
const eye = ['#967180', '#a08b6c', '#8a6c59', '#696b91', '#84577b', '#554b52', '#b6a493'];
const dark = ['#241c23', '#604434', '#82634e', '#a17b62', '#555052'];
const hair = ['#392b27', '#6d402d', '#85573a', '#b48b58', '#7e4143', '#634764', '#414854'];
const defs: Def[] = [
  { id: 'LIPSTICK', name: 'Son màu', group: 'Môi', color: '#b67a78', palette: lips }, { id: 'LIP_GLOSS', name: 'Son bóng', group: 'Môi', color: '#d27c92', palette: lips }, { id: 'LIP_MATTE', name: 'Son lì', group: 'Môi', color: '#a65d65', palette: lips },
  { id: 'FOUNDATION', name: 'Kem nền', group: 'Da', color: '#d2ae96', palette: skin }, { id: 'SKIN_SMOOTH', name: 'Mịn da', group: 'Da' }, { id: 'FACE_RELIGHT', name: 'Sáng da', group: 'Da' }, { id: 'UNDER_EYE_BRIGHTEN', name: 'Giảm thâm mắt', group: 'Da' },
  { id: 'BLUSH', name: 'Má hồng', group: 'Tạo khối', color: '#d69a91', palette: pink }, { id: 'CONTOUR', name: 'Tạo khối', group: 'Tạo khối' }, { id: 'HIGHLIGHT', name: 'Bắt sáng', group: 'Tạo khối' },
  { id: 'EYESHADOW', name: 'Phấn mắt', group: 'Mắt', color: '#967180', palette: eye }, { id: 'EYELINER', name: 'Kẻ mắt', group: 'Mắt', color: '#392c34', palette: dark }, { id: 'EYEBROW_COLOR', name: 'Lông mày', group: 'Mắt', color: '#604434', palette: dark }, { id: 'EYE_COLOR', name: 'Màu mắt', group: 'Mắt', color: '#728d83', palette: ['#728d83', '#795840', '#51798e', '#7f8173', '#68547d'] },
  { id: 'HAIR_COLOR', name: 'Màu tóc', group: 'Tóc', color: '#6d402d', palette: hair }, { id: 'TEETH_WHITEN', name: 'Trắng răng', group: 'Răng' },
];

const MAX_FACES = 5;
type Recipe = { name: string; effects: [MakeupEffect, number, string?][] };
const recipes: Recipe[] = [
  { name: 'Tự nhiên', effects: [['LIPSTICK', .32, '#b67a78'], ['BLUSH', .2, '#d69a91'], ['SKIN_SMOOTH', .25], ['FACE_RELIGHT', .15]] },
  { name: 'Hằng ngày', effects: [['LIPSTICK', .48, '#b6586d'], ['BLUSH', .33, '#d48a84'], ['FOUNDATION', .2], ['EYEBROW_COLOR', .18], ['SKIN_SMOOTH', .25]] },
  { name: 'Soft glam', effects: [['LIPSTICK', .62, '#a3526d'], ['EYESHADOW', .4], ['EYELINER', .35], ['BLUSH', .33], ['LIP_GLOSS', .24], ['HIGHLIGHT', .2]] },
  { name: 'Dạ tiệc', effects: [['LIPSTICK', .8, '#922f51'], ['EYESHADOW', .55, '#79566d'], ['EYELINER', .55], ['EYEBROW_COLOR', .3], ['CONTOUR', .3], ['HIGHLIGHT', .3]] },
  { name: 'Nude', effects: [['LIP_MATTE', .45, '#bc8a7b'], ['FOUNDATION', .2], ['BLUSH', .18, '#c58066']] },
  { name: 'Hồng đào', effects: [['LIPSTICK', .5, '#cb755f'], ['BLUSH', .35, '#d48a84'], ['LIP_GLOSS', .18], ['HIGHLIGHT', .18]] },
  { name: 'Trong trẻo', effects: [['LIP_GLOSS', .35, '#c85175'], ['FACE_RELIGHT', .25], ['UNDER_EYE_BRIGHTEN', .35], ['BLUSH', .25]] },
  { name: 'Cổ điển', effects: [['LIP_MATTE', .7, '#b34652'], ['EYELINER', .5], ['EYEBROW_COLOR', .25], ['FOUNDATION', .2]] },
  { name: 'Nâu ấm', effects: [['LIPSTICK', .5, '#985244'], ['EYESHADOW', .4, '#8a6c59'], ['CONTOUR', .25], ['BLUSH', .22, '#c58066']] },
  { name: 'Màu lạnh', effects: [['LIPSTICK', .55, '#925e70'], ['EYESHADOW', .4, '#696b91'], ['BLUSH', .24, '#b37587']] },
  { name: 'Tươi sáng', effects: [['UNDER_EYE_BRIGHTEN', .45], ['FACE_RELIGHT', .3], ['HIGHLIGHT', .25], ['TEETH_WHITEN', .25]] },
  { name: 'Sắc nét', effects: [['EYELINER', .4], ['EYEBROW_COLOR', .35], ['CONTOUR', .32], ['LIP_MATTE', .35]] },
];
const msg = (e: unknown) => { const r = (e as { response?: { status?: number; data?: { message?: string; code?: string } } })?.response; return r ? `HTTP ${r.status ?? ''} ${r.data?.code ?? ''} ${r.data?.message ?? ''}` : e instanceof Error ? e.message : 'Không xử lý được ảnh'; };
const setting = (id: MakeupEffect, patch: Partial<MakeupSetting>): MakeupSetting => { const d = defs.find(x => x.id === id)!; return { effect: id, intensity: 0, feather: .25, ...(d.color ? { color: d.color } : {}), ...patch }; };

// No dialog, no persisted preview job. Single-flight, latest-request-wins.
export default function MakeupLivePanel({ group="Phong cách", projectId, assetId, sourceUrl, disabled, onPreview, compare, onCompareChange, onApply, onFacesDetected, onFaceSelected, faceSelectionRequest, onFaceSelectionBlocked }: Props) {
  const [faces, setFaces] = useState<FaceData[]>([]), [face, setFace] = useState<number | null>(null), [detecting, setDetecting] = useState(true), [detectRetry, setDetectRetry] = useState(0);
  const [settings, setSettings] = useState<Partial<Record<MakeupEffect, MakeupSetting>>>({}), [preset, setPreset] = useState('');
  const [running, setRunning] = useState(false), [applying, setApplying] = useState(false), [error, setError] = useState(''), [rendered, setRendered] = useState(''), [previewUrl, setPreviewUrl] = useState<string | null>(null), [retry, setRetry] = useState(0);
  const mounted = useRef(false), flight = useRef(false), latest = useRef(''), attempt = useRef(''), url = useRef<string | null>(null), finalAbort = useRef<AbortController | null>(null);
  const [activeEffects, setActiveEffects] = useState<Partial<Record<string, MakeupEffect>>>({});
  const [renderedFace, setRenderedFace] = useState<number | null>(null);
  const activeEffect = activeEffects[group];
  const groupDefs=defs.filter(d=>d.group===group);
  const currentDef=groupDefs.find(d=>d.id===activeEffect)??groupDefs[0];
  const effects = defs.flatMap(d => { const v = settings[d.id]; return v && v.intensity > 0 ? [v] : []; });
  const requestKey = face !== null && effects.length ? JSON.stringify({ projectId, assetId, faceIndex: face, effects, outputMode: 'PREVIEW' }) : '';
  const requestId = requestKey ? `${retry}:${requestKey}` : '';
  latest.current = requestId;
  useEffect(() => {
    onFacesDetected?.(faces);
  }, [faces, onFacesDetected]);

  useEffect(() => {
    onFaceSelected?.(face);
  }, [face, onFaceSelected]);

  useEffect(() => {
    return () => {
      onFacesDetected?.([]);
      onFaceSelected?.(null);
    };
  }, [onFacesDetected, onFaceSelected]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; finalAbort.current?.abort(); onPreview(null); if (url.current) URL.revokeObjectURL(url.current); url.current = null; }; }, [onPreview]);
  useEffect(() => {
    let cancelled = false;
    setDetecting(true);
    setError('');
    setFace(null);
    setFaces([]);

    void n4LocalAiApi.detectFaces({ projectId, assetId }).then(r => {
      if (cancelled) return;
      if (r.assetId !== assetId || r.projectId !== projectId || !Array.isArray(r.faces)) throw Error('Dữ liệu nhận diện không hợp lệ.');

      const seen = new Set<number>();
      const usable = r.faces.filter(f => {
        const b = f?.boundingBox;
        if (!b || !Number.isSafeInteger(f.faceIndex) || f.faceIndex < 0 || seen.has(f.faceIndex)) return false;

        const valid = [b.x, b.y, b.width, b.height].every(Number.isFinite)
          && b.x >= 0 && b.y >= 0 && b.x < 1 && b.y < 1
          && b.width > 0 && b.height > 0
          && b.x + b.width <= 1.01 && b.y + b.height <= 1.01;

        if (valid) seen.add(f.faceIndex);
        return valid;
      }).slice(0, MAX_FACES);

      setFaces(usable);
      setFace(usable[0]?.faceIndex ?? null);

      if (!usable.length) setError('Không tìm thấy khuôn mặt phù hợp.');
    }).catch(e => {
      if (!cancelled) setError(msg(e));
    }).finally(() => {
      if (!cancelled) setDetecting(false);
    });

    return () => { cancelled = true; };
  }, [projectId, assetId, sourceUrl, detectRetry]);
  useEffect(() => {
    if (!requestId) { setRendered(''); setPreviewUrl(null); if (url.current) URL.revokeObjectURL(url.current); url.current = null; attempt.current = ''; return; } if (disabled || detecting || applying || flight.current || attempt.current === requestId) return;
    const t = window.setTimeout(() => {
      if (!mounted.current || flight.current || latest.current !== requestId) return; flight.current = true; attempt.current = requestId; setRunning(true); setError('');
      void apiClient.post<Blob>('/ai/local/makeup-live-preview', JSON.parse(requestKey), { responseType: 'blob', timeout: 120_000 })
        .then(async response => {
          if (!mounted.current || latest.current !== requestId) return;
          if (!(response.data instanceof Blob) || response.data.type !== 'image/png') throw Error('Preview không phải ảnh PNG');
          const next = URL.createObjectURL(response.data);
          const image = new Image();
          image.src = next;
          try {
            await image.decode();
            if (!mounted.current || latest.current !== requestId) return;
            url.current = next;
            setPreviewUrl(next);
            setRendered(requestId);
            setRenderedFace(face);
          } finally {
            if (url.current !== next) URL.revokeObjectURL(next);
          }
        }).catch(e => {
          if (mounted.current && latest.current === requestId) setError(msg(e));
        }).finally(() => {
          flight.current = false;
          if (mounted.current) setRunning(false);
        });
    }, 280); return () => window.clearTimeout(t);
  }, [requestId, requestKey, disabled, detecting, applying, running, face]);
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);
  const previewReady = !detecting && !!requestId && rendered === requestId && !!previewUrl;

  useEffect(() => {
    onPreview(!detecting && requestId && previewUrl && renderedFace === face ? { assetId, url: previewUrl } : null);
  }, [assetId, detecting, requestId, previewUrl, renderedFace, face, onPreview]);
  const update = (id: MakeupEffect, patch: Partial<MakeupSetting>) => { setPreset(''); setSettings(old => ({ ...old, [id]: setting(id, { ...old[id], ...patch }) })); };
  const resetEffect = (id: MakeupEffect) => {
    setPreset('');
    setSettings(old => {
      const next = { ...old };
      delete next[id];
      return next;
    });
  };
  const choose = (p: Recipe) => { const next: Partial<Record<MakeupEffect, MakeupSetting>> = {}; for (const [id, intensity, color] of p.effects) next[id] = setting(id, { intensity, ...(color ? { color } : {}) }); setSettings(next); setPreset(p.name); };
  const blocked = disabled || detecting || applying || face === null;
  const lastFaceRequest = useRef(faceSelectionRequest?.seq);

  useEffect(() => {
    onFaceSelectionBlocked?.(blocked);
    return () => onFaceSelectionBlocked?.(true);
  }, [blocked, onFaceSelectionBlocked]);

  useEffect(() => {
    if (!faceSelectionRequest || lastFaceRequest.current === faceSelectionRequest.seq) return;

    lastFaceRequest.current = faceSelectionRequest.seq;

    if (blocked || !faces.some(f => f.faceIndex === faceSelectionRequest.faceIndex)) return;

    setFace(faceSelectionRequest.faceIndex);
    onCompareChange(false);
  }, [faceSelectionRequest, faces, blocked, onCompareChange]);

  async function apply() { if (blocked || running || !requestId || rendered !== requestId || face === null || finalAbort.current) return; const c = new AbortController(); finalAbort.current = c; setApplying(true); setError(''); try { const receipt = await n4LocalAiApi.renderMakeup({ projectId, assetId, faceIndex: face, effects, outputMode: 'FINAL' }); const job = await n4LocalAiApi.waitForJob(receipt.jobId, { signal: c.signal, timeoutMs: 900_000 }); if (!mounted.current || c.signal.aborted) return; if (job.projectId !== projectId || (job.inputAssetId != null && job.inputAssetId !== assetId)) throw Error('Sai ảnh kết quả'); await onApply(job); } catch (e) { if (mounted.current && !c.signal.aborted) setError(msg(e)); } finally { finalAbort.current = null; if (mounted.current) setApplying(false); } }
  return <section className="ml-panel v7-makeup" data-group={group} aria-label="Makeup trực tiếp">
    <div className="ml-status" data-state={detecting||running||applying?'busy':face===null||error?'missing':'ready'} role="status">{detecting ? 'Đang nhận diện khuôn mặt…' : applying ? 'Đang áp dụng kết quả…' : running ? 'Đang cập nhật ảnh…' : face === null ? 'Chưa nhận diện được mặt' : error ? 'Kiểm tra thông báo bên dưới' : requestId && rendered !== requestId ? 'Đang chuẩn bị xem trước…' : `${faces.length} khuôn mặt · ${effects.length} hiệu ứng đang dùng`}</div>
    {!detecting && face === null && <button type="button" onClick={() => setDetectRetry(v => v + 1)}>Thử nhận diện lại</button>}
    {faces.length > 1 && <label className="ml-face">Khuôn mặt<select disabled={blocked} value={face ?? ''} onChange={e => {
      setFace(Number(e.target.value));
      onCompareChange(false);
    }}>{faces.map(f => <option key={f.faceIndex} value={f.faceIndex}>Khuôn mặt {f.faceIndex + 1}</option>)}</select></label>}

    {group === 'Phong cách' ? <div className="ml-presets v9-makeup-recipes" role="group" aria-label="Phong cách trang điểm">{recipes.map(recipe => {
      const colors = recipe.effects.map(([id, , color]) => color ?? defs.find(def => def.id === id)?.color).filter(Boolean).slice(0, 3);
      return <button key={recipe.name} type="button" disabled={blocked} aria-pressed={preset === recipe.name} onClick={() => choose(recipe)}>
        <span className="v9-recipe-preview" aria-hidden="true">
          <MakeupEffectIcon id={recipe.effects[0][0]} />
          <span className="v9-recipe-palette">{[...colors, '#dfb59a'].map((color, index) => <i key={index} style={{ background: color }} />)}</span>
        </span>
        <span>{recipe.name}</span>
      </button>;
    })}</div> : <div className="v7-effect-controls">
      {groupDefs.length>1&&<nav className="v7-effect-tabs v71-effect-grid" aria-label="Chọn hiệu ứng" data-count={groupDefs.length}>{groupDefs.map(d=><button type="button" key={d.id} data-effect={d.id} title={d.name} aria-label={(settings[d.id]?.intensity ?? 0) > 0 ? d.name + ' · đang dùng' : d.name} aria-pressed={currentDef?.id===d.id} onClick={()=>setActiveEffects(previous => ({ ...previous, [group]: d.id }))}><span className="v71-effect-art"><MakeupEffectIcon id={d.id}/></span><span className="v71-effect-label">{d.id==='UNDER_EYE_BRIGHTEN'?'Giảm thâm':d.name}</span>{(settings[d.id]?.intensity??0)>0&&<i className="v71-active-dot" aria-hidden="true"/>}</button>)}</nav>}
      {currentDef&&(()=>{const d=currentDef,v=settings[d.id],amount=Math.round((v?.intensity??0)*100);return <section key={d.id} className="v7-effect-card" data-effect={d.id}>
        <div className="v7-effect-title v71-effect-title" data-effect={d.id}>{groupDefs.length===1?<><span className="v71-effect-art"><MakeupEffectIcon id={d.id}/></span><strong>{d.name}</strong></>:<strong>Điều chỉnh</strong>}<button type="button" className="v7-reset-effect" disabled={blocked||!v} onClick={()=>resetEffect(d.id)} title="Đặt lại hiệu ứng" aria-label={'Đặt lại '+d.name}><RotateCcw size={15} /></button></div>
        {d.color&&<><div className="v7-palette-head"><span>{d.id==='FOUNDATION'?'Tông da':d.group==='Môi'?'Màu son':'Màu sắc'}</span><label className="v7-custom-color" title="Chọn màu tùy chỉnh"><span style={{background:v?.color??d.color}}/>Tùy chỉnh<input type="color" aria-label={'Màu '+d.name} value={v?.color??d.color} disabled={blocked} onChange={ev=>update(d.id,{color:ev.target.value,intensity:v?.intensity||.45})}/></label></div>
        <div className="ml-swatches v7-swatches">{d.palette?.map(c=><button key={c} type="button" aria-label={d.name+' '+c} title={c} aria-pressed={(v?.color??d.color)===c} disabled={blocked} style={{background:c}} onClick={()=>update(d.id,{color:c,intensity:v?.intensity||.45})}/>)}</div></>}
        <div className="v7-strength-head"><span>Cường độ</span><b>{amount}%</b></div><input className="v7-strength" style={{background:'linear-gradient(to right,var(--effect) '+amount+'%,#e1e2e9 '+amount+'%)'}} aria-label={d.name} type="range" min="0" max="100" value={amount} disabled={blocked} onChange={ev=>update(d.id,{intensity:Number(ev.target.value)/100})}/>

      </section>})()}
    </div>}
    {error && <div className="ml-error" role="alert">{error}{requestId && face !== null && <button type="button" disabled={running || applying} onClick={() => setRetry(v => v + 1)}>Thử lại</button>}</div>}
    <div className="v7-makeup-footer">
      <div className="ml-actions">
        <button type="button" disabled={disabled || !previewUrl || renderedFace !== face || applying} aria-pressed={compare} onClick={() => onCompareChange(!compare)}><Columns2 size={14} /> So sánh</button>
        <button type="button" disabled={applying || !Object.keys(settings).length} onClick={() => { setSettings({}); setPreset(''); onCompareChange(false); setError(''); }}><RotateCcw size={14} /> Đặt lại tất cả</button>
      </div>
    <button className="ml-primary" type="button" disabled={blocked || running || !previewReady} onClick={() => void apply()}>Áp dụng vào ảnh</button></div></section>;
}
