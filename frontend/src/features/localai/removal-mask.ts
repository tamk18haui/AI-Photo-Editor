// LUMINA_V63_UNIFIED_REMOVAL — one ordered mask for preview and native PNG.
export type Point = {x:number;y:number};
export type Tool = 'brush'|'erase'|'box'|'ellipse'|'lasso'|'point';
export type MaskOp = {id:number;tool:Tool;points:Point[];width:number;bitmap?:HTMLCanvasElement};
export const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
export function normalizedPoint(x:number,y:number,r:{left:number;top:number;width:number;height:number}):Point {
  return {x:clamp01((x-r.left)/Math.max(1,r.width)),y:clamp01((y-r.top)/Math.max(1,r.height))};
}
export function bounds(points:Point[]):[number,number,number,number] {
  return [Math.min(...points.map(p=>p.x)),Math.min(...points.map(p=>p.y)),Math.max(...points.map(p=>p.x)),Math.max(...points.map(p=>p.y))];
}
export function validOp(op:MaskOp):boolean {
  if(!op.points.length||!op.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return false;
  if(op.tool==='brush'||op.tool==='erase'||op.tool==='point')return op.width>0&&Number.isFinite(op.width);
  const [x,y,r,b]=bounds(op.points);return r-x>.002&&b-y>.002&&(op.tool!=='lasso'||op.points.length>=3);
}
export function compactPoints(p:Point[],limit=32):Point[]{
  if(p.length<=limit)return p.map(v=>({...v}));
  return Array.from({length:limit},(_,i)=>p[Math.round(i*(p.length-1)/(limit-1))]);
}
export function samPrompt(op:MaskOp):{points?:Array<Point&{label:1}>;box?:[number,number,number,number];lassoPolygon?:Point[];outputMode:'MASK_ONLY'} {
  const outputMode='MASK_ONLY' as const;
  if(op.tool==='point')return {points:[{...op.points[0],label:1}],outputMode};
  if(op.tool==='lasso')return {lassoPolygon:compactPoints(op.points),outputMode};
  if(op.tool==='ellipse'){
    const [x,y,r,b]=bounds(op.points);return {lassoPolygon:Array.from({length:24},(_,i)=>({x:(x+r)/2+Math.cos(i*Math.PI/12)*(r-x)/2,y:(y+b)/2+Math.sin(i*Math.PI/12)*(b-y)/2})),outputMode};
  }
  return {box:bounds(op.points),outputMode};
}
export function replaceRefined(ops:MaskOp[],id:number,bitmap:HTMLCanvasElement):MaskOp[]{
  return ops.some(o=>o.id===id)?ops.map(o=>o.id===id?{...o,bitmap}:o):ops;
}
export function drawRemovalMask(canvas:HTMLCanvasElement,ops:readonly MaskOp[],color='#ef233c'):void {
  const c=canvas.getContext('2d');if(!c)throw Error('Không thể tạo mặt nạ.');
  const w=canvas.width,h=canvas.height;c.save();
  try{
    c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);
    c.fillStyle='#fff';c.strokeStyle='#fff';c.lineCap='round';c.lineJoin='round';
    for(const o of ops){
      if(!validOp(o))continue;
      c.globalCompositeOperation=o.tool==='erase'?'destination-out':'source-over';
      if(o.bitmap){c.drawImage(o.bitmap,0,0,w,h);continue;}
      const [a,b,r,d]=bounds(o.points);c.beginPath();
      if(o.tool==='box')c.rect(a*w,b*h,(r-a)*w,(d-b)*h);
      else if(o.tool==='ellipse')c.ellipse((a+r)*w/2,(b+d)*h/2,(r-a)*w/2,(d-b)*h/2,0,0,Math.PI*2);
      else if(o.tool==='lasso') {o.points.forEach((p,i)=>i?c.lineTo(p.x*w,p.y*h):c.moveTo(p.x*w,p.y*h));c.closePath();}
      else{
        const width=Math.max(1,o.width*w);c.lineWidth=width;
        const p=o.points[0];
        if(o.points.length===1||o.tool==='point'){c.arc(p.x*w,p.y*h,width/2,0,Math.PI*2);c.fill();}
        else{c.moveTo(p.x*w,p.y*h);for(const q of o.points.slice(1))c.lineTo(q.x*w,q.y*h);c.stroke();}
        continue;
      }
      c.fill('evenodd');
    }
    c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,w,h);
  }finally{c.restore();}
}
export function checkDimensions(w:number,h:number):void {
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>80_000_000||w>16384||h>16384)throw Error('Kích thước ảnh không hỗ trợ tạo mặt nạ.');
}
// Convert an AI black/white source mask to a white-alpha bitmap; use chunks to limit memory.
export function convertSamMask(canvas:HTMLCanvasElement):void {
  const c=canvas.getContext('2d');if(!c)throw Error('Không đọc được mask AI.');let count=0;const w=canvas.width,h=canvas.height;
  for(let y=0;y<h;y+=64){const im=c.getImageData(0,y,w,Math.min(64,h-y));const d=im.data;
    for(let i=0;i<d.length;i+=4){const selected=d[i+3]>=128&&(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])>=128;d[i]=d[i+1]=d[i+2]=255;d[i+3]=selected?255:0;if(selected)count++;}c.putImageData(im,0,y);}
  if(!count||count===w*h)throw Error('AI chưa nhận diện được vùng vật thể hợp lệ.');
}
export function binaryMask(canvas:HTMLCanvasElement,ops:readonly MaskOp[]):number {
  drawRemovalMask(canvas,ops,'#fff');const c=canvas.getContext('2d');if(!c)throw Error('Không đọc được mặt nạ.');let count=0;const w=canvas.width,h=canvas.height;
  for(let y=0;y<h;y+=64){const im=c.getImageData(0,y,w,Math.min(64,h-y));const d=im.data;
    for(let i=0;i<d.length;i+=4){const selected=d[i+3]>=128;d[i]=d[i+1]=d[i+2]=selected?255:0;d[i+3]=255;if(selected)count++;}c.putImageData(im,0,y);}
  if(!count)throw Error('Chưa có vùng đỏ cần xóa.');if(count===w*h)throw Error('Không thể xóa toàn bộ ảnh. Hãy tẩy bớt vùng đỏ.');return count;
}
export async function exportRemovalMask(ops:readonly MaskOp[],w:number,h:number):Promise<Blob>{
  checkDimensions(w,h);const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  try{binaryMask(canvas,ops);const blob=await new Promise<Blob>((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('Không thể xuất mask PNG.')),'image/png'));if(blob.size>20*1024*1024)throw Error('Mask vượt 20 MiB.');return blob;}finally{canvas.width=0;canvas.height=0;}
}
export async function loadSamMask(url:string,w:number,h:number):Promise<HTMLCanvasElement>{
  checkDimensions(w,h);const img=await new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.crossOrigin='anonymous';image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Không tải được mask AI (kiểm tra Cloudinary/CORS).'));image.src=url;});
  if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Mask AI sai kích thước ảnh nguồn.');
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)throw Error('Không thể đọc mask AI.');c.drawImage(img,0,0);convertSamMask(canvas);return canvas;
}
