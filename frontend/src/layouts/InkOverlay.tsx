import {useRef,useState,type PointerEvent} from 'react';
import type {InkPoint,InkSettings} from './creative-geometry';
import {inkPath} from './creative-geometry';
type Props={settings:InkSettings;aspect:number;onStroke:(points:InkPoint[],width:number)=>void;onErase:(points:InkPoint[],width:number)=>void};
export default function InkOverlay({settings,aspect,onStroke,onErase}:Props){
 const active=useRef<{id:number;points:InkPoint[];width:number}|null>(null);const [draft,setDraft]=useState<InkPoint[]>([]);
 const get=(e:PointerEvent<SVGSVGElement>):InkPoint=>{const r=e.currentTarget.getBoundingClientRect();return {x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100/aspect,(e.clientY-r.top)/r.width*100))};};
 const down=(e:PointerEvent<SVGSVGElement>)=>{if(e.button!==0||active.current)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);const p=get(e);active.current={id:e.pointerId,points:[p],width:e.currentTarget.getBoundingClientRect().width};setDraft([p]);};
 const move=(e:PointerEvent<SVGSVGElement>)=>{const a=active.current;if(!a||a.id!==e.pointerId)return;const p=get(e),last=a.points.at(-1)!;if(Math.hypot(p.x-last.x,p.y-last.y)<.15)return;if(a.points.length>=510)a.points=a.points.filter((_,i)=>i%2===0);a.points.push(p);setDraft([...a.points]);};
 const up=(e:PointerEvent<SVGSVGElement>)=>{const a=active.current;if(!a||a.id!==e.pointerId)return;active.current=null;setDraft([]);const p=get(e),points=[...a.points,p];if(settings.tool==='eraser')onErase(points,a.width);else onStroke(points,a.width);};
 const cancel=()=>{active.current=null;setDraft([]);};
 return <svg className="n5-ink-overlay" viewBox={`0 0 100 ${100/aspect}`} preserveAspectRatio="none" aria-label="Vẽ trực tiếp lên ảnh" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}>
 {draft.length>0&&<path d={inkPath(draft)} stroke={settings.tool==='eraser'?'#f87171':settings.color} strokeWidth={settings.width} opacity={settings.tool==='eraser'?.7:settings.opacity/100*(settings.tool==='highlighter'?.35:1)} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>}</svg>;
}
