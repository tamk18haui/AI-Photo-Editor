// LUMINA_V62_FRAME_LAYER: the same renderer is used for preview and PNG export.
import { useEffect, useRef } from 'react';
import { drawFrameLayer } from './frame-layer-render';
export default function FrameLayerPreview({id,aspect,z,opacity}:{id:string;aspect:number;z:number;opacity:number}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    const ratio=Number.isFinite(aspect)&&aspect>0?aspect:1;
    const w=Math.max(1,Math.round(Math.min(1800,1800*ratio)));
    const h=Math.max(1,Math.round(w/ratio));
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');if(ctx)drawFrameLayer(ctx,id,w,h,1);
  },[id,aspect]);
  return <canvas ref={ref} aria-hidden="true" className="n62-frame-layer" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:z,opacity:opacity/100}}/>;
}
