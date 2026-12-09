import type { DragEvent } from 'react';
export const CREATIVE_MIME = 'application/x-lumina-creative';
export type CreativeDrop = {kind:'text'|'sticker'|'shape'; value:string; fontFamily?:string; fontSize?:number};
export function beginCreativeDrag(e: DragEvent<HTMLElement>, payload: CreativeDrop) {
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(CREATIVE_MIME, JSON.stringify(payload));
}
export function readCreativeDrop(raw:string):CreativeDrop|null {
  try {
    const x=JSON.parse(raw);
    if (!x || !['text','sticker','shape'].includes(x.kind) || typeof x.value !== 'string' || !x.value.trim() || x.value.length > (x.kind==='text'?400:64)) return null;
    if(x.kind==='shape'&&!['rectangle','rounded-rectangle','square','circle','ellipse','triangle','right-triangle','diamond','pentagon','hexagon','star','heart','arrow','line','cross','speech-bubble'].includes(x.value))return null;
    const fontSize=x.kind==='text'&&typeof x.fontSize==='number'&&Number.isFinite(x.fontSize)&&x.fontSize>=10&&x.fontSize<=180?x.fontSize:undefined;
    const font = typeof x.fontFamily === 'string' && /^[\p{L}\p{N} ,_-]{1,100}$/u.test(x.fontFamily) ? x.fontFamily : undefined;
    return {kind:x.kind,value:x.value,...(font?{fontFamily:font}:{}),...(fontSize?{fontSize}:{})};
  } catch {return null;}
}
export function dropPosition(clientX:number,clientY:number,rect:{left:number;top:number;width:number;height:number},kind:CreativeDrop['kind']) {
  if (![clientX,clientY,rect.left,rect.top,rect.width,rect.height].every(Number.isFinite) || rect.width<=0 || rect.height<=0) return null;
  const x=(clientX-rect.left)/rect.width*100, y=(clientY-rect.top)/rect.height*100;
  if (x<0 || x>100 || y<0 || y>100) return null;
  const width=kind==='text'?45:20;
  return {x:Math.max(0,Math.min(100-width,x-width/2)),y:Math.max(0,Math.min(94,y-3))};
}
