import {cropAspect,cropGeometry,clampCrop,type CropSettings} from './crop-geometry';
export type Rect={x:number;y:number;w:number;h:number};
export type Handle='move'|'n'|'s'|'e'|'w'|'ne'|'nw'|'se'|'sw';
export type Size={w:number;h:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export function orientedSize(sw:number,sh:number,rotation=0):Size {
  const odd=Math.round(rotation/90)%2!==0;return {w:odd?sh:sw,h:odd?sw:sh};
}
export function isQuarterTurn(rotation=0){return Math.abs(rotation/90-Math.round(rotation/90))<1e-7;}
export function centeredFrame(size:Size,ratio:number):Rect {
  const w=Math.min(size.w,size.h*ratio),h=w/ratio;return {x:(size.w-w)/2,y:(size.h-h)/2,w,h};
}
export function fitFrame(rect:Rect,size:Size,ratio:number):Rect {
  const centerX=rect.x+rect.w/2,centerY=rect.y+rect.h/2;
  const w=Math.min(rect.w,rect.h*ratio,size.w,size.h*ratio),h=w/ratio;
  return {x:clamp(centerX-w/2,0,size.w-w),y:clamp(centerY-h/2,0,size.h-h),w,h};
}
export function frameFromCrop(sw:number,sh:number,crop:CropSettings):Rect {
  const size=orientedSize(sw,sh,crop.rotation),aspect=cropAspect(crop.cropRatio??'Tự do',sw,sh,crop.rotation);
  const g=cropGeometry(sw,sh,aspect,1,crop),scale=g.drawHeight/sh;
  const w=Math.min(size.w,aspect/scale),h=Math.min(size.h,1/scale);
  const c=Math.cos(g.angle),s=Math.sin(g.angle),f=crop.flipped?-1:1;
  const cx=size.w/2-(c*f*g.offsetX-s*g.offsetY)/scale;
  const cy=size.h/2-(s*f*g.offsetX+c*g.offsetY)/scale;
  return {x:clamp(cx-w/2,0,size.w-w),y:clamp(cy-h/2,0,size.h-h),w,h};
}
export function cropFromFrame(sw:number,sh:number,rect:Rect,crop:CropSettings,ratio:string):CropSettings {
  const size=orientedSize(sw,sh,crop.rotation);
  const actualRatio=ratio==='free'?`${rect.w.toFixed(6)}:${rect.h.toFixed(6)}`:ratio;
  const g0=cropGeometry(sw,sh,rect.w,rect.h,{rotation:crop.rotation});
  const cropZoom=clampCrop(sw/g0.drawWidth,1,100,1);
  const g=cropGeometry(sw,sh,rect.w,rect.h,{rotation:crop.rotation,cropZoom});
  const dx=rect.x+rect.w/2-size.w/2,dy=rect.y+rect.h/2-size.h/2;
  const c=Math.cos(g.angle),s=Math.sin(g.angle),f=crop.flipped?-1:1;
  const lx=(c*dx+s*dy)*f,ly=-s*dx+c*dy;
  return {cropRatio:actualRatio,cropZoom,cropX:g.slackX>1e-7?clamp(.5+lx/(2*g.slackX),0,1):.5,cropY:g.slackY>1e-7?clamp(.5+ly/(2*g.slackY),0,1):.5};
}
// Resizing uses original image pixels, not screen pixels. Fixed-ratio corners keep
// the opposite corner still; fixed-ratio edges keep the opposite edge midpoint still.
export function resizeFrame(r:Rect,size:Size,handle:Handle,dx:number,dy:number,ratio:number|null):Rect {
  if(handle==='move')return {...r,x:clamp(r.x+dx,0,size.w-r.w),y:clamp(r.y+dy,0,size.h-r.h)};
  const e=handle.includes('e'),w=handle.includes('w'),n=handle.includes('n'),s=handle.includes('s');
  // 1% of each image axis keeps the stored zoom within the renderer's supported range.
  const mw=Math.max(Math.min(1,size.w),size.w/100),mh=Math.max(Math.min(1,size.h),size.h/100);
  if(!ratio){
    let x=r.x,y=r.y,right=r.x+r.w,bottom=r.y+r.h;
    if(w)x=clamp(x+dx,0,right-Math.min(mw,r.w));if(e)right=clamp(right+dx,x+Math.min(mw,r.w),size.w);
    if(n)y=clamp(y+dy,0,bottom-Math.min(mh,r.h));if(s)bottom=clamp(bottom+dy,y+Math.min(mh,r.h),size.h);
    return {x,y,w:right-x,h:bottom-y};
  }
  const ax=w?r.x+r.w:e?r.x:r.x+r.w/2,ay=n?r.y+r.h:s?r.y:r.y+r.h/2;
  const maxW=w?ax:e?size.w-ax:2*Math.min(ax,size.w-ax);
  const maxH=n?ay:s?size.h-ay:2*Math.min(ay,size.h-ay);
  const desiredW=r.w+(e?dx:w?-dx:0),desiredH=r.h+(s?dy:n?-dy:0);
  const hWanted=(e||w)&&(n||s)?(ratio*desiredW+desiredH)/(ratio*ratio+1):(e||w)?desiredW/ratio:desiredH;
  const max=Math.min(maxH,maxW/ratio),min=Math.min(max,Math.min(r.h,Math.max(mh,mw/ratio)));
  const h=clamp(hWanted,min,max),width=h*ratio;
  return {x:w?ax-width:e?ax:ax-width/2,y:n?ay-h:s?ay:ay-h/2,w:width,h};
}
