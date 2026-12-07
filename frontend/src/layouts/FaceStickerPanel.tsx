import {useEffect,useState,useRef} from 'react';
import {n4LocalAiApi} from '../services/n4LocalAiApi';
import {FACE_PRESETS,validFace,type FaceDraft,type Part} from './face-sticker-geometry';
export function FaceStickerArt({parts}:{parts:Part[]}){
 return <svg viewBox="0 0 100 100" className="n51-art" aria-hidden="true">{parts.map((p,i)=><path key={i} d={p.d} fill={p.fill} stroke={p.stroke??'none'} strokeWidth={p.sw??0} strokeLinecap="round" strokeLinejoin="round" fillRule="evenodd"/>)}</svg>;
}
type Props={projectId:number;assetId:number;layerId:string;disabled:boolean;onDraft:(draft:FaceDraft|null)=>void;onApply:(draft:FaceDraft)=>boolean};
const groups=['Tất cả',...new Set(FACE_PRESETS.map(p=>p.group))];
export default function FaceStickerPanel({projectId,assetId,layerId,disabled,onDraft,onApply}:Props){
 const [detected,setDetected]=useState<{imageWidth:number;imageHeight:number;faces:FaceDraft['faces']}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [group,setGroup]=useState('Tất cả'),[presetId,setPresetId]=useState(''),[face,setFace]=useState('all');
 const [size,setSize]=useState(100),[dx,setDx]=useState(0),[dy,setDy]=useState(0),[angle,setAngle]=useState(0),[opacity,setOpacity]=useState(100);
 const live=useRef(true),request=useRef(0);
 useEffect(()=>{live.current=true;return()=>{live.current=false;request.current++;onDraft(null);};},[onDraft]);
 async function detect(){if(disabled||busy)return;const id=++request.current;setBusy(true);setDetected(null);setPresetId('');setNotice('');setError('');try{
 const r=await n4LocalAiApi.faceLandmarks({projectId,assetId});if(!live.current||request.current!==id)return;
 if(r.projectId!==projectId||r.assetId!==assetId||!(r.imageWidth>0&&r.imageHeight>0)||!Array.isArray(r.faces))throw Error('Phản hồi nhận diện không hợp lệ.');
 const faces=r.faces.filter(validFace);setDetected({imageWidth:r.imageWidth,imageHeight:r.imageHeight,faces});setFace('all');if(!faces.length)setError('Không tìm thấy khuôn mặt rõ. Thử ảnh chân dung khác.');
 }catch(e){if(live.current&&request.current===id)setError(e instanceof Error?e.message:'Không nhận diện được khuôn mặt. Kiểm tra AI Runner.');}finally{if(live.current&&request.current===id)setBusy(false);}}
 const makeDraft=():FaceDraft|null=>{if(disabled||!detected||!presetId)return null;const faces=face==='all'?detected.faces:detected.faces.filter(f=>String(f.faceIndex)===face);return faces.length?{projectId,assetId,layerId,imageWidth:detected.imageWidth,imageHeight:detected.imageHeight,faces,presetId,size,dx,dy,angle,opacity}:null;};
 useEffect(()=>{onDraft(makeDraft());},[detected,presetId,face,size,dx,dy,angle,opacity,disabled,projectId,assetId,layerId,onDraft]);
 function reset(){setSize(100);setDx(0);setDy(0);setAngle(0);setOpacity(100);}
 function apply(){const d=makeDraft();if(!d)return;if(onApply(d)){setPresetId('');setNotice('Đã thêm hiệu ứng thành Layer. Có thể chọn Layer để kéo, xoay hoặc đổi kích thước.');onDraft(null);}else setError('Không thể thêm: ảnh nguồn đã thay đổi, bị khóa hoặc hiệu ứng nằm ngoài canvas.');}
 const options=group==='Tất cả'?FACE_PRESETS:FACE_PRESETS.filter(p=>p.group===group);
 return <section className="lv3-settings n5-tool n51-panel"><h3>Hiệu ứng khuôn mặt</h3><p>Nhận diện điểm mặt, chọn hiệu ứng rồi xem trực tiếp trên canvas. Không làm thay đổi ảnh gốc.</p>
 <button type="button" className="n5-primary" disabled={disabled||busy} onClick={()=>void detect()}>{busy?'Đang nhận diện…':detected?'Nhận diện lại':'Nhận diện khuôn mặt'}</button>
 {detected&&detected.faces.length>0&&<><label>Khuôn mặt<select value={face} onChange={e=>setFace(e.target.value)} disabled={disabled||busy}><option value="all">Tất cả ({detected.faces.length})</option>{detected.faces.map((f,i)=><option key={f.faceIndex} value={String(f.faceIndex)}>Khuôn mặt {i+1}</option>)}</select></label>
 <div className="n51-groups">{groups.map(g=><button key={g} type="button" aria-pressed={group===g} onClick={()=>setGroup(g)}>{g}</button>)}</div>
 <div className="n51-grid">{options.map(p=><button key={p.id} type="button" aria-pressed={presetId===p.id} disabled={disabled} title={p.name} onClick={()=>{setPresetId(p.id);setNotice('');setError('');reset();}}><FaceStickerArt parts={p.parts}/><span>{p.name}</span></button>)}</div>
 {presetId&&<div className="n51-adjust">{([['Kích thước',size,setSize,40,220,'%'],['Ngang',dx,setDx,-100,100,'%'],['Dọc',dy,setDy,-100,100,'%'],['Xoay',angle,setAngle,-180,180,'°'],['Độ đục',opacity,setOpacity,10,100,'%']] as const).map(([label,value,set,min,max,unit])=><label key={label}><span>{label}</span><b>{value}{unit}</b><input type="range" aria-label={label} min={min} max={max} value={value} disabled={disabled} onChange={e=>set(Number(e.target.value))}/></label>)}
 <div className="n5-choice"><button type="button" onClick={reset}>Đặt lại</button><button type="button" onClick={()=>{setPresetId('');onDraft(null);}}>Hủy</button><button type="button" className="n5-primary" disabled={disabled} onClick={apply}>Áp dụng</button></div></div>}</>}
 {error&&<p role="alert" className="n51-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
