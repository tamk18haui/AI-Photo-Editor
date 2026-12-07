import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {cropAspect,cropOutput,type CropSettings} from './crop-geometry';
import {centeredFrame,fitFrame,frameFromCrop,cropFromFrame,orientedSize,resizeFrame,type Rect,type Handle} from './crop-frame';
import './crop-dialog.css';
type Props={url:string;name:string;width:number;height:number;crop:CropSettings;filter:string;controlsHost:HTMLDivElement|null;onApply:(crop:CropSettings)=>void;onClose:()=>void};
const handles:Handle[]=['nw','n','ne','e','se','s','sw','w'];
const labels:Record<string,string>={nw:'Góc trên trái',n:'Cạnh trên',ne:'Góc trên phải',e:'Cạnh phải',se:'Góc dưới phải',s:'Cạnh dưới',sw:'Góc dưới trái',w:'Cạnh trái'};
const ratios=['free','Tự do','1:1','2:3','3:2','3:4','4:3','4:5','5:4','9:16','16:9'];
export default function CropDialog({url,name,width,height,crop,filter,controlsHost,onApply,onClose}:Props){
  const size=orientedSize(width,height,crop.rotation);
  const initial=()=>frameFromCrop(width,height,crop);
  const [rect,setRect]=useState<Rect>(initial);
  const [ratio,setRatio]=useState('free');
  const [mode,setMode]=useState<'frame'|'image'>('frame');
  const [shift,setShift]=useState({x:0,y:0});
  const [scale,setScale]=useState(0);
  const [customW,setCustomW]=useState('4');const [customH,setCustomH]=useState('5');
  const [loaded,setLoaded]=useState(false);const [error,setError]=useState(false);
  const view=useRef<HTMLDivElement>(null);
  const drag=useRef<{id:number;handle:Handle;x:number;y:number;rect:Rect;scale:number;shift:{x:number;y:number};image:boolean}|null>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    const v=view.current;if(!v)return;
    const measure=()=>setScale(Math.max(.000001,Math.min((v.clientWidth-32)/size.w,(v.clientHeight-32)/size.h)));
    measure();const observer=new ResizeObserver(measure);observer.observe(v);return()=>observer.disconnect();
  },[size.w,size.h]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.defaultPrevented)return;
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeRef.current();}
      else if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())&&!(e.target instanceof HTMLInputElement)&&!(e.target instanceof HTMLTextAreaElement)){e.preventDefault();e.stopImmediatePropagation();}
    };
    document.addEventListener('keydown',key,true);return()=>document.removeEventListener('keydown',key,true);
  },[]);
  const aspect=ratio==='free'?null:cropAspect(ratio,width,height,crop.rotation);
  const choose=(r:string)=>{drag.current=null;setRatio(r);setShift({x:0,y:0});if(r!=='free')setRect(centeredFrame(size,cropAspect(r,width,height,crop.rotation)));};
  const start=(e:ReactPointerEvent<HTMLElement>,handle:Handle)=>{
    if(!loaded||!scale||e.button!==0||drag.current)return;
    e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
    if(handle!=='move'&&mode==='image'){setMode('frame');}
    drag.current={id:e.pointerId,handle,x:e.clientX,y:e.clientY,rect:{...rect},scale,shift:{...shift},image:handle==='move'&&mode==='image'};
  };
  const move=(e:ReactPointerEvent<HTMLElement>)=>{
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    const dx=(e.clientX-d.x)/d.scale,dy=(e.clientY-d.y)/d.scale;
    const next=resizeFrame(d.rect,size,d.handle,d.image?-dx:dx,d.image?-dy:dy,aspect);
    setRect(next);if(d.image)setShift({x:d.shift.x+d.rect.x-next.x,y:d.shift.y+d.rect.y-next.y});
  };
  const end=(e:ReactPointerEvent<HTMLElement>)=>{if(drag.current?.id===e.pointerId)drag.current=null;};
  const gestures=(handle:Handle)=>({onPointerDown:(e:ReactPointerEvent<HTMLElement>)=>start(e,handle),onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end});
  const keyboard=(e:ReactKeyboardEvent<HTMLElement>,handle:Handle)=>{
    const delta:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};const d=delta[e.key];if(!d)return;
    e.preventDefault();e.stopPropagation();const k=e.shiftKey?10:1;setShift({x:0,y:0});setRect(r=>resizeFrame(r,size,handle,d[0]*k,d[1]*k,aspect));
  };
  const reset=()=>{setRatio('free');setShift({x:0,y:0});setRect({x:0,y:0,...size});};
  const validCustom=Number(customW)>0&&Number(customH)>0&&Number(customW)<=10000&&Number(customH)<=10000&&Number(customW)/Number(customH)>=.1&&Number(customW)/Number(customH)<=10;
  const draft=cropFromFrame(width,height,rect,crop,ratio);
  const pixels=cropOutput(width,height,cropAspect(draft.cropRatio??'Tự do',width,height,crop.rotation),{...crop,...draft});
  const apply=()=>{if(!loaded||error)return;const original=initial();if(ratio==='free'&&(['x','y','w','h'] as const).every(k=>Math.abs(original[k]-rect[k])<1e-6)){onClose();return;}onApply(draft);};
  const controls=(<div className="lc-controls"><div className="lc-ratios" aria-label="Tỷ lệ cắt">{ratios.map(r=><button key={r} type="button" aria-pressed={ratio===r} onClick={()=>choose(r)}>{r==='free'?'Tự do':r==='Tự do'?'Gốc':r}</button>)}</div>
      <div className="lc-tools"><div className="lc-segment"><button type="button" aria-pressed={mode==='frame'} onClick={()=>{setMode('frame');setShift({x:0,y:0});}}>Kéo khung</button><button type="button" aria-pressed={mode==='image'} onClick={()=>setMode('image')}>Kéo ảnh</button></div><div className="lc-custom"><input type="number" min={1} max={10000} value={customW} aria-label="Chiều rộng tỷ lệ" onChange={e=>setCustomW(e.target.value)}/><span>:</span><input type="number" min={1} max={10000} value={customH} aria-label="Chiều cao tỷ lệ" onChange={e=>setCustomH(e.target.value)}/><button type="button" disabled={!validCustom} onClick={()=>choose(`${Number(customW)}:${Number(customH)}`)}>Tỷ lệ riêng</button></div><button type="button" onClick={()=>{setShift({x:0,y:0});setRect(r=>fitFrame(r,size,r.w/r.h));}}>Căn màn hình</button><button type="button" onClick={reset}>Đặt lại</button></div>
      <small>Kéo 4 góc hoặc 4 cạnh để đổi kích thước. Chọn tỷ lệ để khóa khung. Chỉ Áp dụng mới lưu thay đổi.</small>
    </div>);
  return <section className="lc-inline" aria-label="Cắt ảnh trên canvas">
    <header className="lc-head"><div className="lc-title"><strong>Cắt ảnh chính</strong><small title={name}>{name}</small></div><output aria-live="polite">{pixels.width} × {pixels.height} px</output><button type="button" onClick={onClose} aria-label="Hủy cắt ảnh">Hủy</button><button type="button" className="lc-primary" onClick={apply} disabled={!loaded||error}>Áp dụng</button></header>
    <div className="lc-view" ref={view}>
      {!loaded&&<div className="lc-load">{error?'Không tải được ảnh gốc. Hãy hủy và thử lại.':'Đang tải ảnh…'}</div>}
      <div className="lc-plane" style={{width:size.w*scale,height:size.h*scale,transform:`translate(${shift.x*scale}px,${shift.y*scale}px)`}}>
        <div className="lc-photo-clip"><img src={url} alt="Ảnh gốc để cắt" draggable={false} onLoad={()=>{setLoaded(true);setError(false);}} onError={()=>{setError(true);setLoaded(false);}} style={{width:width*scale,height:height*scale,transform:`translate(-50%,-50%) rotate(${crop.rotation??0}deg) scaleX(${crop.flipped?-1:1})`,filter}}/></div>
        {loaded&&<div className="lc-frame" style={{left:rect.x*scale,top:rect.y*scale,width:rect.w*scale,height:rect.h*scale}}>
          <div className="lc-grid" role="button" tabIndex={0} aria-label={mode==='image'?'Kéo ảnh bên trong khung':'Di chuyển khung cắt'} {...gestures('move')} onKeyDown={e=>keyboard(e,'move')}/>
          {handles.map(h=><button key={h} type="button" className={`lc-handle lc-${h}`} aria-label={labels[h]} title={labels[h]} {...gestures(h)} onKeyDown={e=>keyboard(e,h)}/>)}
        </div>}
      </div>
    </div>
    {controlsHost?createPortal(controls,controlsHost):<div className="lc-controls-fallback">{controls}</div>}
  </section>;
}
