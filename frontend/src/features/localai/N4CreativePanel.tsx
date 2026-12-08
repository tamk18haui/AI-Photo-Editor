/* LUMINA_UI_V6 */
import { useEffect, useId, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { n4LocalAiApi } from '../../services/n4LocalAiApi';
import type { FaceData, LocalJob, MakeupEffect, MakeupSetting, SamSelectionParams } from '../../services/n4LocalAiApi';
import type { LocalAiJob } from '../../services/localAiApi';
import './n4-creative.css';

type Point = { x: number; y: number };
type Box = [number, number, number, number];
type Tool = 'positive'|'negative'|'box'|'brush'|'erase'|'lasso';
type Props = {inlineMode?:boolean;inlineHost?:HTMLDivElement|null;mode:'makeup'|'remove';projectId:number;assetId:number|null;sourceUrl:string|null;disabled:boolean;onApply:(job:LocalAiJob)=>Promise<void>};
const EFFECTS: {id:MakeupEffect;name:string;color?:string}[] = [
  {id:'LIPSTICK',name:'Son môi',color:'#b43a55'}, {id:'LIP_GLOSS',name:'Son bóng',color:'#d27c92'},
  {id:'BLUSH',name:'Má hồng',color:'#e58e9a'}, {id:'FOUNDATION',name:'Kem nền',color:'#e8bc9e'},
  {id:'EYESHADOW',name:'Phấn mắt',color:'#926988'}, {id:'EYELINER',name:'Kẻ mắt',color:'#392c34'},
  {id:'EYEBROW_COLOR',name:'Màu lông mày',color:'#604434'}, {id:'HAIR_COLOR',name:'Màu tóc',color:'#6d402d'},
  {id:'EYE_COLOR',name:'Màu mắt',color:'#728d83'}, {id:'SKIN_SMOOTH',name:'Mịn da'},
  {id:'TEETH_WHITEN',name:'Trắng răng'}, {id:'FACE_RELIGHT',name:'Ánh sáng mặt'},
];
// MAKEUP_PRO_V2: curated palettes and non-destructive style recipes.
const STYLE_PRESETS: {name:string;description:string;effects:MakeupSetting[]}[] = [
 {name:'Tự nhiên',description:'Da nhẹ, môi hồng nude',effects:[{effect:'LIPSTICK',intensity:.32,color:'#b67a78'},{effect:'BLUSH',intensity:.20,color:'#d69a91'},{effect:'SKIN_SMOOTH',intensity:.25},{effect:'FACE_RELIGHT',intensity:.15}]},
 {name:'Hằng ngày',description:'Môi rose, má đào',effects:[{effect:'LIPSTICK',intensity:.48,color:'#b6586d'},{effect:'BLUSH',intensity:.33,color:'#d48a84'},{effect:'FOUNDATION',intensity:.2,color:'#d2ae96'},{effect:'EYEBROW_COLOR',intensity:.18,color:'#705345'},{effect:'SKIN_SMOOTH',intensity:.25}]},
 {name:'Soft glam',description:'Mắt nâu hồng, môi mauve',effects:[{effect:'LIPSTICK',intensity:.62,color:'#a3526d'},{effect:'EYESHADOW',intensity:.40,color:'#967180'},{effect:'EYELINER',intensity:.35,color:'#382c33'},{effect:'BLUSH',intensity:.33,color:'#c98293'},{effect:'LIP_GLOSS',intensity:.24},{effect:'SKIN_SMOOTH',intensity:.28}]},
 {name:'Dạ tiệc',description:'Môi berry, mắt đậm vừa',effects:[{effect:'LIPSTICK',intensity:.80,color:'#922f51'},{effect:'EYESHADOW',intensity:.55,color:'#79566d'},{effect:'EYELINER',intensity:.55,color:'#30252e'},{effect:'EYEBROW_COLOR',intensity:.30,color:'#62483b'},{effect:'BLUSH',intensity:.38,color:'#c77b87'},{effect:'LIP_GLOSS',intensity:.30}]},
];
const LIP_COLORS = ['#bc8a7b','#bd746f','#b6566a','#cb755f','#b34652','#882f52'];
const MAKEUP_GROUPS: {name:string;ids:MakeupEffect[]}[] = [
 {name:'Môi',ids:['LIPSTICK','LIP_GLOSS']},{name:'Da',ids:['BLUSH','FOUNDATION','SKIN_SMOOTH','FACE_RELIGHT']},
 {name:'Mắt',ids:['EYESHADOW','EYELINER','EYEBROW_COLOR','EYE_COLOR']},{name:'Tóc & răng',ids:['HAIR_COLOR','TEETH_WHITEN']},
];
const TOOLS: [Tool,string][] = [['brush','Cọ chọn'],['erase','Cọ giữ lại'],['positive','Điểm chọn'],['negative','Điểm bỏ'],['box','Khoanh khung'],['lasso','Vẽ bao quanh']];
// LUMINA_V62_FRAME_LAYER: intuitive tool pictograms, no extra dependency.
function RemoveToolIcon({tool}:{tool:Tool}) {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {tool==='positive'||tool==='negative'?<><circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>{tool==='positive'&&<path d="M12 8.5v7"/>}</>:tool==='box'?<><path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/><rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor" opacity=".12"/></>:tool==='brush'?<><path d="m13 4 6 6-8 8-4-4 6-10ZM7 14c-4 0-5 4-4 7 4 0 7-2 7-5"/><path d="m15 2 7 7"/></>:tool==='erase'?<><path d="m5 15 9-11a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 21H7l-4-4 2-2Z"/><path d="m8 11 8 8M11 21h10"/></>:<><path d="M7 17C-2 12 5 3 13 4c10 1 11 12 2 13-6 1-11-3-7-7 3-3 7 1 3 4" strokeDasharray="3 2"/><path d="m11 14-1 5-4 2"/></>}
  </svg>;
}

const rect = (a:Point,b:Point):Box => [Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y)];
const poly = (a:Point[]) => a.map(p=>`${p.x*1000},${p.y*1000}`).join(' ');
function outline(b:Box,color:string,fill='none'){return <rect x={b[0]*1000} y={b[1]*1000} width={(b[2]-b[0])*1000} height={(b[3]-b[1])*1000} fill={fill} stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke"/>;}
function errorText(e:unknown){
  if(e && typeof e==='object' && 'response' in e){
    const r=(e as {response?:{status?:number;data?:{message?:string;error?:string;code?:string}}}).response;
    if(r) return [r.status && `HTTP ${r.status}`,r.data?.code,r.data?.message||r.data?.error].filter(Boolean).join(' · ');
  }
  return e instanceof Error?e.message:'Xử lý AI thất bại';
}

export default function N4CreativePanel({mode,projectId,assetId,sourceUrl,disabled,onApply,inlineMode=false,inlineHost}:Props){
  const [open,setOpen]=useState(true),[busy,setBusy]=useState(false),[phase,setPhase]=useState(''),[error,setError]=useState('');
  const [,setJobId]=useState<number|null>(null),[elapsed,setElapsed]=useState(0);
  const [result,setResult]=useState<LocalJob|null>(null),[mask,setMask]=useState<LocalJob|null>(null);
  const [faces,setFaces]=useState<FaceData[]>([]),[face,setFace]=useState(0),[settings,setSettings]=useState<Partial<Record<MakeupEffect,MakeupSetting>>>({});
  const [makeupGroup,setMakeupGroup]=useState('Môi');
  const [tool,setTool]=useState<Tool>('brush'),[points,setPoints]=useState<(Point&{label:0|1})[]>([]);
  const [box,setBox]=useState<Box>(),[brush,setBrush]=useState<Point[][]>([]),[erase,setErase]=useState<Point[][]>([]),[lasso,setLasso]=useState<Point[]>(),[draft,setDraft]=useState<Point[]>([]);
  const [view,setView]=useState<'source'|'mask'|'mask-raw'|'result'>('source');
  const [maskPreviewError,setMaskPreviewError]=useState(false);
  const redMaskFilter = `lumina-red-mask-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  useEffect(()=>setMaskPreviewError(false),[mask?.resultUrl]);
  const [imageError,setImageError]=useState(false);
  const mounted=useRef(true),abort=useRef<AbortController|null>(null),stroke=useRef<Point[]|null>(null);
  const title=mode==='makeup'?'Makeup Pro':'Xóa vật thể AI';
  const locked=disabled||busy||!assetId||!sourceUrl;
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;abort.current?.abort();}},[]);
  useEffect(()=>{if(!busy)return;const start=Date.now();const t=window.setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);return()=>window.clearInterval(t);},[busy]);
  useEffect(()=>{if(!open||inlineMode)return;const prev=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=prev;};},[open,inlineMode]);
  function invalidate(){setMask(null);setResult(null);setView('source');setError('');}
  function reset(){setPoints([]);setBox(undefined);setBrush([]);setErase([]);setLasso(undefined);setDraft([]);stroke.current=null;invalidate();}
  function xy(e:PointerEvent<SVGSVGElement>):Point{const r=e.currentTarget.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width))),y:Math.max(0,Math.min(1,(e.clientY-r.top)/Math.max(1,r.height)))};}
  function down(e:PointerEvent<SVGSVGElement>){if(locked||imageError||e.button!==0)return;invalidate();const p=xy(e);if(tool==='positive'||tool==='negative'){setPoints(old=>[...old.slice(-31),{...p,label:tool==='positive'?1:0}]);return;}e.currentTarget.setPointerCapture(e.pointerId);stroke.current=[p];setDraft([p]);}
  function move(e:PointerEvent<SVGSVGElement>){const old=stroke.current;if(!old)return;const p=xy(e);if(tool==='box')stroke.current=[old[0],p];else if(Math.hypot(p.x-old[old.length-1].x,p.y-old[old.length-1].y)>.006){stroke.current=old.length<32?[...old,p]:[...old.slice(0,31),p];}setDraft([...stroke.current!]);}
  function up(e:PointerEvent<SVGSVGElement>){const old=stroke.current;if(!old)return;const p=xy(e);stroke.current=null;setDraft([]);const path=old.length<32?[...old,p]:[...old.slice(0,31),p];if(tool==='box'){const b=rect(old[0],p);if(b[2]-b[0]>.005&&b[3]-b[1]>.005)setBox(b);}else if(tool==='brush')setBrush(v=>[...v.slice(-3),path]);else if(tool==='erase')setErase(v=>[...v.slice(-3),path]);else if(tool==='lasso'&&path.length>=3)setLasso(path);}
  async function perform(label:string,fn:(a:{projectId:number;assetId:number},signal:AbortSignal)=>Promise<void>){
    if(locked||!assetId||abort.current)return;const c=new AbortController();abort.current=c;setBusy(true);setElapsed(0);setError('');setPhase(label);setJobId(null);
    try{await fn({projectId,assetId},c.signal);}catch(e){if(mounted.current&&!c.signal.aborted)setError(errorText(e));}finally{if(abort.current===c)abort.current=null;if(mounted.current){setBusy(false);setPhase('');}}
  }
  async function wait(id:number,signal:AbortSignal){if(mounted.current&&!signal.aborted)setJobId(id);const r=await n4LocalAiApi.waitForJob(id,{timeoutMs:900_000,signal});if(r.projectId!==projectId||(r.inputAssetId!=null&&r.inputAssetId!==assetId))throw new Error('Kết quả không thuộc ảnh hiện tại.');return r;}
  function update(effect:MakeupEffect,patch:Partial<MakeupSetting>){const def=EFFECTS.find(v=>v.id===effect)!;setSettings(old=>({...old,[effect]:{effect,intensity:0,...(def.color?{color:def.color}:{}),feather:.25,...old[effect],...patch}}));setResult(null);setView('source');setError('');}
  function usePreset(p:typeof STYLE_PRESETS[number]){const next:Partial<Record<MakeupEffect,MakeupSetting>>={};for(const e of p.effects){next[e.effect]={...e,feather:.25};}setSettings(next);setResult(null);setView('source');setError('');}
  const effects=EFFECTS.flatMap(({id})=>{const v=settings[id];return v&&v.intensity>0?[v]:[];});
  const visibleEffects=EFFECTS.filter(e=>MAKEUP_GROUPS.find(g=>g.name===makeupGroup)?.ids.includes(e.id));
  const hasPrompt=points.some(p=>p.label===1)||!!box||brush.length>0||!!lasso;
  const showSource=view==='source'||((view==='mask'||view==='mask-raw')&&!mask?.resultUrl)||(view==='result'&&!result?.resultUrl);
  const showRedMask=mode==='remove'&&view==='mask'&&!!mask?.resultUrl&&!!sourceUrl;
  const displayUrl=showSource||showRedMask?sourceUrl:(view==='mask'||view==='mask-raw')?mask?.resultUrl:result?.resultUrl;
  const svgOverlay=showSource&&mode==='remove';
  const handleDetect=()=>void perform('Đang nhận diện khuôn mặt',async(a,s)=>{setFaces([]);setResult(null);setView('source');const r=await n4LocalAiApi.detectFaces(a);if(!mounted.current||s.aborted)return;setFaces(r.faces);setFace(r.faces[0]?.faceIndex??0);if(!r.faces.length)setError('Không tìm thấy khuôn mặt rõ. Hãy thử ảnh chân dung khác.');});
  const handleMakeup=()=>void perform('Đang tạo ảnh makeup',async(a,s)=>{setResult(null);setView('source');const j=await n4LocalAiApi.renderMakeup({...a,faceIndex:face,effects,outputMode:'FINAL'});const r=await wait(j.jobId,s);if(mounted.current&&!s.aborted){setResult(r);setView('result');}});
  const handleMask=()=>void perform('Đang xác định vùng cần xóa',async(a,s)=>{setMask(null);setResult(null);setView('source');const p:SamSelectionParams={...(points.length?{points}:{}),...(box?{box}:{}),...(brush.length?{positiveBrushStrokes:brush}:{}),...(erase.length?{negativeBrushStrokes:erase}:{}),...(lasso?{lassoPolygon:lasso}:{}),outputMode:'MASK_ONLY'};const j=await n4LocalAiApi.smartSelection(a,p);const r=await wait(j.jobId,s);if(mounted.current&&!s.aborted){setMask(r);setView('mask');}});
  const handleRemove=()=>void perform('Đang xóa vật thể',async(a,s)=>{if(!mask?.resultAssetId)throw new Error('Chưa có mask hợp lệ.');setResult(null);const j=await n4LocalAiApi.removeObject(a,mask.resultAssetId);const r=await wait(j.jobId,s);if(mounted.current&&!s.aborted){setResult(r);setView('result');}});
  const stage=(<main className="n4c-main">
      <nav className="n4c-tabs" aria-label="Xem ảnh"><button type="button" aria-pressed={showSource} disabled={busy} onClick={()=>setView('source')}>Ảnh gốc{mode==='remove'?' / chọn vùng':''}</button>{mode==='remove'&&<button type="button" aria-pressed={view==='mask'} disabled={busy||!mask?.resultUrl} onClick={()=>setView('mask')}>Vùng đã chọn</button>}{mode==='remove'&&mask?.resultUrl&&<button type="button" aria-pressed={view==='mask-raw'} disabled={busy} onClick={()=>setView('mask-raw')}>Mask trắng đen</button>}<button type="button" aria-pressed={view==='result'} disabled={busy||!result?.resultUrl} onClick={()=>setView('result')}>Kết quả</button></nav>
      <div className="n4c-stage">{displayUrl?<div className="n4c-image"><img key={displayUrl} src={displayUrl} draggable={false} alt={showSource||showRedMask?'Ảnh đang chỉnh':view==='mask-raw'?'Mặt nạ: trắng là vùng xóa':'Kết quả AI'} onLoad={()=>setImageError(false)} onError={()=>setImageError(true)}/>
      {showRedMask&&!maskPreviewError&&<><svg className="n4c-mask-filter" aria-hidden="true"><defs><filter id={redMaskFilter} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0.937  0 0 0 0 0.137  0 0 0 0 0.235  0.2126 0.7152 0.0722 0 0"/></filter></defs></svg><img className="n4c-red-mask" src={mask!.resultUrl!} alt="" aria-hidden="true" draggable={false} style={{filter:`url(#${redMaskFilter})`}} onError={()=>setMaskPreviewError(true)}/></>}
      {svgOverlay&&<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{stroke.current=null;setDraft([]);}} aria-label="Chọn vật thể">
        {points.map((p,i)=><circle key={i} cx={p.x*1000} cy={p.y*1000} r="10" fill={p.label?'#ef233c':'#16866a'} stroke="white" strokeWidth="2" vectorEffect="non-scaling-stroke"/>)}
        {box&&outline(box,'#ef233c','#ef233c55')}{lasso&&<polygon points={poly(lasso)} fill="#ef233c55" stroke="#ef233c" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>}
        <g opacity={0.48}>{brush.map((v,i)=><polyline key={'p'+i} points={poly(v)} stroke="#ef233c" strokeWidth="24" fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>)}</g>{erase.map((v,i)=><polyline key={'n'+i} points={poly(v)} stroke="#16866a" strokeWidth="5" strokeDasharray="4 3" fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>)}
        {draft.length>0&&(tool==='box'&&draft.length>1?outline(rect(draft[0],draft[1]),'#ef233c','#ef233c55'):tool==='lasso'&&draft.length>2?<polygon points={poly(draft)} stroke="#ef233c" strokeWidth="1.5" fill="#ef233c55" vectorEffect="non-scaling-stroke"/>:<g opacity={tool==='erase'?1:0.48}><polyline points={poly(draft.length===1?[draft[0],draft[0]]:draft)} stroke={tool==='erase'?'#16866a':'#ef233c'} strokeWidth={tool==='erase'?5:24} strokeDasharray={tool==='erase'?'4 3':undefined} strokeLinecap="round" strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke"/></g>)}
      </svg>}{showSource&&mode==='makeup'&&faces.length>0&&<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{pointerEvents:'none'}} aria-hidden="true">{faces.map(f=>{const b=f.boundingBox;return <g key={f.faceIndex}>{outline([b.x,b.y,b.x+b.width,b.y+b.height],f.faceIndex===face?'#20c997':'#eab308')}</g>;})}</svg>}</div>:<p>Chưa có ảnh đã lưu.</p>}</div>
      {imageError&&<p role="alert" className="n4c-error">Không tải được ảnh xem trước. Kiểm tra kết nối hoặc URL ảnh.</p>}
      {showRedMask&&maskPreviewError&&<p role="alert">Không tải được lớp phủ. Chọn Mask trắng đen để kiểm tra vùng xóa.</p>}
      <small className={showRedMask?'n4c-mask-key':undefined}>{showRedMask?'Vùng đỏ là vùng AI đã chọn để xóa.':view==='mask-raw'?'Vùng trắng sẽ bị xóa.':view==='result'?'So sánh với ảnh gốc trước khi áp dụng.':'Tô đỏ vùng cần chọn; nét xanh đánh dấu phần muốn giữ.'}</small>
    </main>);
  const controls=(<aside className="n4c-controls">
      {mode==='makeup'?<><button type="button" disabled={locked||imageError} onClick={handleDetect}>1. Nhận diện khuôn mặt</button>{faces.length>0&&<><label className="n4c-field">Khuôn mặt<select disabled={locked} value={face} onChange={e=>{setFace(Number(e.target.value));setResult(null);setView('source');}}>{faces.map(f=><option key={f.faceIndex} value={f.faceIndex}>Khuôn mặt {f.faceIndex+1}</option>)}</select></label><div className="n4p-presets"><strong>Phong cách</strong><div>{STYLE_PRESETS.map(p=><button type="button" key={p.name} title={p.description} disabled={locked} onClick={()=>usePreset(p)}>{p.name}</button>)}</div></div><div className="n4p-groups" aria-label="Nhóm hiệu ứng">{MAKEUP_GROUPS.map(g=><button type="button" key={g.name} disabled={locked} aria-pressed={makeupGroup===g.name} onClick={()=>setMakeupGroup(g.name)}>{g.name}</button>)}</div>{makeupGroup==='Môi'&&<div className="n4p-swatches" aria-label="Bảng màu son">{LIP_COLORS.map((c,i)=><button type="button" key={c} disabled={locked} title={`Màu son ${i+1}`} aria-label={`Màu son ${i+1}`} aria-pressed={(settings.LIPSTICK?.color??EFFECTS[0].color)===c} style={{backgroundColor:c}} onClick={()=>update('LIPSTICK',{color:c,intensity:settings.LIPSTICK?.intensity||.45})}/>)}</div>}<small>{effects.length} hiệu ứng đang bật · 100% là mức tối đa an toàn theo từng vùng.</small><div className="n4c-effects n4p-effects">{visibleEffects.map(e=><label key={e.id}><span>{e.name} <b>{Math.round((settings[e.id]?.intensity??0)*100)}%</b></span><div>{e.color&&<input type="color" aria-label={'Màu '+e.name} disabled={locked} value={settings[e.id]?.color??e.color} onChange={ev=>update(e.id,{color:ev.target.value})}/>}<input aria-label={e.name} type="range" min="0" max="100" value={Math.round((settings[e.id]?.intensity??0)*100)} disabled={locked} onChange={ev=>update(e.id,{intensity:Number(ev.target.value)/100})}/></div></label>)}</div><button type="button" disabled={locked} onClick={()=>{setSettings({});setResult(null);setView('source');}}>Đặt lại hiệu ứng</button><button type="button" className="n4c-primary" disabled={locked||!effects.length} onClick={handleMakeup}>2. Xem thử trang điểm</button></>}</>:<><p>Tô đỏ lên vật thể cần xóa. Dùng điểm hoặc cọ màu xanh để đánh dấu phần muốn giữ lại.</p><div className="n4c-tools n62-remove-tools" aria-label="Cách chọn vật thể">{TOOLS.map(([id,label])=><button type="button" title={label} aria-label={label} aria-pressed={tool===id} key={id} disabled={locked} onClick={()=>{setTool(id);setView('source');}}><span className="n62-tool-symbol"><RemoveToolIcon tool={id}/></span><span>{label}</span></button>)}</div><button type="button" disabled={locked} onClick={reset}>Xóa vùng chọn</button><button type="button" className="n4c-primary" disabled={locked||!hasPrompt||imageError} onClick={handleMask}>1. Xác định vùng xóa</button><button type="button" className="n4c-primary" disabled={locked||!mask?.resultAssetId||imageError} onClick={handleRemove}>2. Xóa vật thể</button><small>Nét đỏ là gợi ý phân vùng. Sau khi xác định, kiểm tra lớp phủ đỏ của AI rồi mới xóa vật thể.</small></>}
      {busy&&<div role="status" className="n4c-progress"><strong>{phase}…</strong><progress/><small>{elapsed} giây</small></div>}{error&&<p role="alert" className="n4c-error">{error}</p>}
      {result?.resultAssetId&&<button type="button" className="n4c-primary" disabled={locked||imageError} onClick={()=>void perform('Đang áp dụng kết quả',async()=>{await onApply(result);})}>Áp dụng vào ảnh</button>}
      <small>Chỉ bấm áp dụng khi kết quả đạt yêu cầu. Đóng công cụ không làm thay đổi ảnh đang chỉnh.</small>
    </aside>);
  if(inlineMode)return <section className="n4c-entry n5-selection-controls"><strong>{title}</strong>{controls}{inlineHost&&createPortal(stage,inlineHost)}</section>;
  return <section className="n4c-entry"><strong>{title}</strong><p>{mode==='makeup'?'12 hiệu ứng trang điểm mềm, giữ kết cấu ảnh và vùng khuôn mặt.':'Chọn vật thể cần xóa, xem trước vùng chọn và áp dụng kết quả.'}</p><button type="button" disabled={locked} onClick={()=>setOpen(true)}>Mở công cụ</button>{!assetId&&<small>Hãy chọn ảnh để bắt đầu.</small>}
  {open&&createPortal(<div className="n4c-backdrop"><section className="n4c-dialog" role="dialog" aria-modal="true" aria-label={title} onKeyDown={e=>{if(e.key==='Escape'&&!busy)setOpen(false);}}>
    <header><div><h2>{title}</h2><p>AI cục bộ · Hybrid FP32</p></div><button type="button" className="n4c-close" disabled={busy} onClick={()=>setOpen(false)} aria-label="Đóng">×</button></header>
    <div className="n4c-body">{stage}{controls}</div></section></div>,document.body)}
  </section>;
}
