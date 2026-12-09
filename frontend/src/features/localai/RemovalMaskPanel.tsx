/* LUMINA_V71_VISUAL_POLISH */
// LUMINA_V63_UNIFIED_REMOVAL
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {PointerEvent} from 'react';
import {createPortal} from 'react-dom';
import {assetApi} from '../../services/assetApi';
import {n4LocalAiApi} from '../../services/n4LocalAiApi';
import type {LocalJob} from '../../services/n4LocalAiApi';
import type {LocalAiJob} from '../../services/localAiApi';
import {drawRemovalMask,normalizedPoint,validOp,samPrompt,replaceRefined,loadSamMask,exportRemovalMask,checkDimensions} from './removal-mask';
import type {MaskOp,Tool} from './removal-mask';
import './removal-mask.css';
import type { CanvasComparison } from './CanvasCompare';

type Props={inlineHost:HTMLDivElement|null;projectId:number;assetId:number|null;sourceUrl:string|null;disabled:boolean;onComparison:(value:CanvasComparison|null)=>void;onApply:(job:LocalAiJob)=>Promise<void>};
const tools: {id:Tool;label:string;hint:string}[]=[{id:'brush',label:'Cọ tô',hint:'Tô thêm chi tiết cần xóa'},{id:'erase',label:'Tẩy vùng',hint:'Tẩy phần đỏ muốn giữ lại'},{id:'box',label:'Khoanh khung',hint:'Khoanh vật thể để AI nhận diện'},{id:'ellipse',label:'Khoanh oval',hint:'Khoanh vùng hình oval'},{id:'lasso',label:'Vẽ bao quanh',hint:'Vẽ theo đường bao vật thể'},{id:'point',label:'Chạm chọn',hint:'Chạm vào vật thể để AI nhận diện'}];
function ToolIcon({id}:{id:Tool}){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{id==='brush'?<><path d="M14 5l5-3 3 3-3 5-8 8-5-5z"/><path d="M7 13c-5 0-2 6-5 8 6 0 9-1 9-5"/></>:id==='erase'?<><path d="M3 14l9-10a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-7 7H9zM8 9l9 9M14 20h8"/></>:id==='box'?<rect x="3" y="4" width="18" height="16" rx="2" strokeDasharray="3 2"/>:id==='ellipse'?<ellipse cx="12" cy="12" rx="9" ry="7" strokeDasharray="3 2"/>:id==='lasso'?<><path d="M5 17C-1 10 6 3 13 3c8 0 11 10 5 14-4 3-10 2-12-1-2-4 4-6 5-2 1 3-4 7-8 7" strokeDasharray="3 2"/></>:<><circle cx="12" cy="12" r="8"/><path d="M12 8v8m-4-4h8"/></>}</svg>}
const errText=(e:unknown)=>e instanceof Error?e.message:'Không thể xử lý ảnh.';
export default function RemovalMaskPanel({inlineHost,projectId,assetId,sourceUrl,disabled,onApply,onComparison}:Props){
 const [tool,setTool]=useState<Tool>('brush'),[width,setWidth]=useState(30),[opacity,setOpacity]=useState(46),[smart,setSmart]=useState(true);
 const [ops,setOps]=useState<MaskOp[]>([]),[draft,setDraft]=useState<MaskOp|null>(null),[pending,setPending]=useState(0);
 const [size,setSize]=useState<{w:number;h:number}|null>(null),[busy,setBusy]=useState(false),[result,setResult]=useState<LocalJob|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const canvasRef=useRef<HTMLCanvasElement>(null),imageRef=useRef<HTMLImageElement>(null),live=useRef(false),seq=useRef(0),opsRef=useRef<MaskOp[]>([]),active=useRef<{pointer:number;op:MaskOp}|null>(null),busyRef=useRef(false);
 const pendingRef=useRef(new Map<number,AbortController>()),queue=useRef<Promise<void>>(Promise.resolve()),removeAbort=useRef<AbortController|null>(null);
 const updateOps=(fn:(v:MaskOp[])=>MaskOp[])=>{const next=fn(opsRef.current);opsRef.current=next;setOps(next);};
 const cancelRefinements=()=>{for(const c of pendingRef.current.values())c.abort();pendingRef.current.clear();if(live.current)setPending(0);};
 useEffect(()=>{live.current=true;return()=>{live.current=false;for(const c of pendingRef.current.values())c.abort();pendingRef.current.clear();removeAbort.current?.abort();};},[]);
 useEffect(() => {
   onComparison(result?.resultUrl && sourceUrl && assetId ? { assetId, beforeUrl: sourceUrl, afterUrl: result.resultUrl } : null);
   return () => onComparison(null);
 }, [assetId, onComparison, result, sourceUrl]);
 const locked=disabled||busy||!assetId||!sourceUrl||!size;
 const previewSize=size?{w:Math.max(1,Math.round(size.w*Math.min(1,1600/Math.max(size.w,size.h)))),h:Math.max(1,Math.round(size.h*Math.min(1,1600/Math.max(size.w,size.h))))}:null;
 useLayoutEffect(()=>{const c=canvasRef.current;if(c)drawRemovalMask(c,draft?[...ops,draft]:ops);},[ops,draft,previewSize?.w,previewSize?.h,inlineHost,result]);
 function loadSource(){const img=imageRef.current;if(!img)return;try{checkDimensions(img.naturalWidth,img.naturalHeight);setSize({w:img.naturalWidth,h:img.naturalHeight});setError('');}catch(e){setSize(null);setError(errText(e));}}
 function refine(op:MaskOp){
   if(!assetId||!size)return;
   const controller=new AbortController();pendingRef.current.set(op.id,controller);setPending(pendingRef.current.size);
   const a={projectId,assetId},dims=size;
   // Serialize MobileSAM requests; paint and erase stay available while they run.
   queue.current=queue.current.catch(()=>{}).then(async()=>{
     if(controller.signal.aborted||!live.current||!opsRef.current.some(o=>o.id===op.id))return;
     try{
       const receipt=await n4LocalAiApi.smartSelection(a,samPrompt(op));
       if(controller.signal.aborted||!live.current)return;
       const job=await n4LocalAiApi.waitForJob(receipt.jobId,{signal:controller.signal,timeoutMs:180_000});
       if(job.projectId!==projectId||job.inputAssetId!==a.assetId||!job.resultUrl)throw Error('Mask AI không thuộc ảnh nguồn.');
       const bitmap=await loadSamMask(job.resultUrl,dims.w,dims.h);
       if(!live.current||controller.signal.aborted||!opsRef.current.some(o=>o.id===op.id)){bitmap.width=0;bitmap.height=0;return;}
       updateOps(old=>replaceRefined(old,op.id,bitmap));setNotice('Đã nhận diện vật thể. Có thể tô thêm hoặc tẩy chi tiết.');
     }catch(e){if(live.current&&!controller.signal.aborted){setNotice('AI chưa nhận diện được: vẫn giữ vùng đỏ bạn đã vẽ. Có thể tô/tẩy hoặc chọn lại.');console.warn('Smart selection fallback',e);}}
     finally{if(pendingRef.current.get(op.id)===controller){pendingRef.current.delete(op.id);if(live.current)setPending(pendingRef.current.size);}}
   });
 }
 function commit(op:MaskOp){if(!validOp(op))return;setError('');setNotice('');setResult(null);updateOps(old=>[...old,op]);if(smart&&['box','ellipse','lasso','point'].includes(op.tool)){
   if(pendingRef.current.size>=3||opsRef.current.filter(o=>o.bitmap).length+pendingRef.current.size>=8){setNotice('Đã đạt giới hạn nhận diện trong lượt này. Vùng đỏ vẫn chỉnh được bằng cọ/tẩy.');return;}refine(op);
 }}
 function start(e:PointerEvent<HTMLCanvasElement>){if(locked||busyRef.current||result||active.current||e.button!==0)return;if(opsRef.current.length>=200){setNotice('Đã đạt 200 thao tác vùng chọn. Hãy hoàn tác hoặc xóa hết để tiếp tục.');return;}
   if(tool==='point'&&!smart){setNotice('Bật nhận diện tự động để chạm chọn vật thể.');return;}
   const r=e.currentTarget.getBoundingClientRect();if(!r.width||!r.height)return;e.preventDefault();e.stopPropagation();const p=normalizedPoint(e.clientX,e.clientY,r);
   const op:MaskOp={id:++seq.current,tool,points:[p],width:width/r.width};
   if(tool==='point'){commit(op);return;}e.currentTarget.setPointerCapture(e.pointerId);active.current={pointer:e.pointerId,op};setDraft(op);
 }
 function move(e:PointerEvent<HTMLCanvasElement>){const a=active.current;if(!a||a.pointer!==e.pointerId||locked)return;const r=e.currentTarget.getBoundingClientRect(),p=normalizedPoint(e.clientX,e.clientY,r);const pts=a.op.points;const last=pts.at(-1)!;
   if(a.op.tool==='box'||a.op.tool==='ellipse')a.op={...a.op,points:[pts[0],p]};else if(Math.hypot((last.x-p.x)*r.width,(last.y-p.y)*r.height)>=1.5){const base=pts.length>=2048?pts.filter((_,i)=>i%2===0):pts;a.op={...a.op,points:[...base,p]};}else return;
   setDraft(a.op);
 }
 function end(e:PointerEvent<HTMLCanvasElement>){const a=active.current;if(!a||a.pointer!==e.pointerId)return;active.current=null;setDraft(null);if(locked)return;const p=normalizedPoint(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect());const pts=a.op.points;const next={...a.op,points:a.op.tool==='box'||a.op.tool==='ellipse'?[pts[0],p]:[...pts,p]};commit(next);}
 function cancel(e:PointerEvent<HTMLCanvasElement>){if(active.current?.pointer===e.pointerId){active.current=null;setDraft(null);}}
 function undo(){const last=opsRef.current.at(-1);if(!last)return;pendingRef.current.get(last.id)?.abort();pendingRef.current.delete(last.id);setPending(pendingRef.current.size);updateOps(v=>v.slice(0,-1));setNotice('');setError('');}
 function clear(){cancelRefinements();active.current=null;setDraft(null);updateOps(()=>[]);setResult(null);setError('');setNotice('');}
 async function remove(){if(locked||busyRef.current||pendingRef.current.size||!assetId||!size||!opsRef.current.length||active.current)return;const controller=new AbortController();removeAbort.current=controller;busyRef.current=true;setBusy(true);setError('');setNotice('Đang chuẩn bị mặt nạ…');
   try{const mask=await exportRemovalMask(opsRef.current,size.w,size.h);if(!live.current||controller.signal.aborted)return;
     const upload=await assetApi.upload(projectId,new File([mask],`removal-mask-${assetId}-${Date.now()}.png`,{type:'image/png'}),'MASK');
     if(!live.current||controller.signal.aborted)return;if(upload.projectId!==projectId||upload.width!==size.w||upload.height!==size.h)throw Error('Mask tải lên sai kích thước hoặc dự án.');
     setNotice('AI đang xóa vật thể…');const receipt=await n4LocalAiApi.removeObject({projectId,assetId},upload.assetId);
     const job=await n4LocalAiApi.waitForJob(receipt.jobId,{signal:controller.signal,timeoutMs:900_000});if(!live.current||controller.signal.aborted)return;
     if(job.projectId!==projectId||job.inputAssetId!==assetId||!job.resultUrl||!job.resultAssetId)throw Error('Kết quả không thuộc ảnh nguồn.');setResult(job);setNotice('Đã xóa vật thể. Kiểm tra trước khi áp dụng.');
   }catch(e){if(live.current&&!controller.signal.aborted){setError(errText(e));setNotice('');}}finally{if(removeAbort.current===controller)removeAbort.current=null;busyRef.current=false;if(live.current)setBusy(false);}
 }
 async function apply(){if(!result||locked||busyRef.current)return;busyRef.current=true;setBusy(true);setError('');try{await onApply(result);if(live.current){clear();setNotice('Đã áp dụng vào ảnh.');}}catch(e){if(live.current)setError(errText(e));}finally{busyRef.current=false;if(live.current)setBusy(false);}}
 const diameter=Math.max(6,Math.min(100,width));const cursorSvg=`<svg xmlns="http://www.w3.org/2000/svg" width="${diameter+4}" height="${diameter+4}"><circle cx="${(diameter+4)/2}" cy="${(diameter+4)/2}" r="${diameter/2}" fill="none" stroke="white" stroke-width="2.5"/><circle cx="${(diameter+4)/2}" cy="${(diameter+4)/2}" r="${diameter/2}" fill="none" stroke="${tool==='erase'?'#333':'#ef233c'}" stroke-width="1.2"/></svg>`;
 const cursor=locked?'not-allowed':tool==='brush'||tool==='erase'?`url("data:image/svg+xml,${encodeURIComponent(cursorSvg)}") ${Math.round((diameter+4)/2)} ${Math.round((diameter+4)/2)}, crosshair`:'crosshair';
 const stage=<main className="n63-stage"><div className="n63-stage-head"><span>{result?'So sánh trước / sau':'Vùng đỏ là vùng cần xóa'}</span></div>{sourceUrl?<div className="n63-image"><img ref={imageRef} src={sourceUrl} alt="Ảnh nguồn" draggable={false} onLoad={loadSource} onError={()=>{setSize(null);setError('Không tải được ảnh nguồn.');}}/>{!result&&previewSize&&<canvas ref={canvasRef} width={previewSize.w} height={previewSize.h} aria-label="Tô vùng xóa trên ảnh" style={{opacity:opacity/100,cursor}} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={cancel}/>}</div>:<p>Chọn ảnh đã lưu để bắt đầu.</p>}<small>{result?'So sánh rồi áp dụng hoặc quay lại vùng chọn.':'Tô vùng đỏ trực tiếp. Dùng tẩy để giữ lại các chi tiết.'}</small></main>;
 return <section className="n63-panel"><div className="n63-intro"><p>Tô hoặc khoanh vùng cần xóa.</p></div>
 <div className="n63-tools" aria-label="Công cụ vùng xóa">{tools.map(t=><button key={t.id} data-removal-tool={t.id} type="button" title={t.hint} aria-label={t.label} aria-pressed={tool===t.id} disabled={locked||!!result||(t.id==='point'&&!smart)} onClick={()=>setTool(t.id)}><ToolIcon id={t.id}/><span>{t.label}</span></button>)}</div>
 <label className="n63-toggle"><input type="checkbox" checked={smart} disabled={busy||!!result} onChange={e=>{setSmart(e.target.checked);if(!e.target.checked){cancelRefinements();if(tool==='point')setTool('brush');setNotice('Đang dùng vùng bạn tô, không nhận diện AI.');}}}/> <span>Tự nhận diện vật thể khi khoanh</span></label>
 {(tool==='brush'||tool==='erase')&&<label className="n63-range"><span>Kích thước cọ <b>{width}px</b></span><input type="range" min="6" max="100" style={{background:`linear-gradient(to right,#378aaf ${(width-6)/94*100}%,#e2e5ec ${(width-6)/94*100}%)`}} value={width} disabled={locked||!!result} onChange={e=>setWidth(Number(e.target.value))}/></label>}
 <label className="n63-range"><span>Độ đậm vùng đỏ <b>{opacity}%</b></span><input type="range" min="20" max="75" style={{background:`linear-gradient(to right,#bf5f70 ${(opacity-20)/55*100}%,#e2e5ec ${(opacity-20)/55*100}%)`}} value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label>
 {pending>0&&<div className="n63-pending" role="status">Đang nhận diện {pending} vùng… Bạn vẫn có thể tô/tẩy.<button type="button" onClick={()=>{cancelRefinements();setNotice('Giữ vùng đỏ đã tô.');}}>Dùng vùng đã tô</button></div>}
 {!result?<><div className="n63-actions"><button type="button" disabled={locked||!ops.length} onClick={undo}>↶ Hoàn tác vùng</button><button type="button" disabled={locked||!ops.length} onClick={clear}>Xóa hết</button></div><button className="n63-primary" type="button" disabled={locked||!ops.length||pending>0||!!draft} onClick={()=>void remove()}>{busy?'Đang xử lý…':'Xóa vật thể'}</button></>:<><button className="n63-primary" type="button" disabled={locked} onClick={()=>void apply()}>Áp dụng kết quả</button><button type="button" disabled={busy} onClick={()=>{setResult(null);setNotice('');}}>Quay lại chỉnh vùng</button></>}
 {notice&&<p role="status" className="n63-notice">{notice}</p>}{error&&<p role="alert" className="n63-error">{error}</p>}{inlineHost&&createPortal(stage,inlineHost)}</section>;
}
