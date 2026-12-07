export type InkPoint={x:number;y:number}; // x and y both in percentage of canvas WIDTH
export type InkSettings={tool:'pen'|'marker'|'highlighter'|'eraser';color:string;width:number;opacity:number;enabled:boolean};
export type InkShape={points:InkPoint[];stroke:number};
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export function readInk(value:string):InkShape|null {
 if(!value.startsWith('ink:')||value.length>18000)return null;
 try{const o=JSON.parse(value.slice(4)) as InkShape;
 if(!Number.isFinite(o.stroke)||o.stroke<=0||o.stroke>100||!Array.isArray(o.points)||!o.points.length||o.points.length>512||!o.points.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=200&&Math.abs(p.y)<=200))return null;
 return o;}catch{return null;}
}
export const inkPath=(p:InkPoint[])=>p.length===1?`M ${p[0].x} ${p[0].y} l .001 0`:p.map((v,i)=>`${i?'L':'M'} ${v.x} ${v.y}`).join(' ');
const round=(n:number)=>Math.round(n*1000)/1000;
export function makeInk(points:InkPoint[],width:number,canvasWidth:number,aspect:number){
 if(!points.length||points.length>512||!points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))||!Number.isFinite(canvasWidth)||canvasWidth<=0||!Number.isFinite(aspect)||aspect<=0)return null;
 const stroke=clamp(width,1,50)*100/canvasWidth;
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const x=Math.min(...xs)-stroke/2,y=Math.min(...ys)-stroke/2;
 const size=Math.max(0.1,Math.max(Math.max(...xs)-x,Math.max(...ys)-y)+stroke/2);
 const ink:InkShape={stroke:round(stroke/size*100),points:points.slice(0,512).map(p=>({x:round((p.x-x)/size*100),y:round((p.y-y)/size*100)}))};
 return {x,y:y*aspect,width:size,value:'ink:'+JSON.stringify(ink)};
}
export function pointSegmentDistance(p:InkPoint,a:InkPoint,b:InkPoint){const dx=b.x-a.x,dy=b.y-a.y;const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
export function inkHit(layer:{value:string;x:number;y:number;width:number;rotation:number},point:InkPoint,aspect:number,radius:number){
 const ink=readInk(layer.value);if(!ink||layer.width<=0)return false;
 const angle=-layer.rotation*Math.PI/180,dx=point.x-layer.x,dy=point.y-layer.y/aspect;
 const p={x:(dx*Math.cos(angle)-dy*Math.sin(angle))*100/layer.width,y:(dx*Math.sin(angle)+dy*Math.cos(angle))*100/layer.width};
 const r=radius*100/layer.width+ink.stroke/2;
 return ink.points.some((a,i)=>pointSegmentDistance(p,a,ink.points[i+1]??a)<=r);
}
export type Adjustment={brightness?:number;contrast?:number;saturation?:number;lux?:number;highlights?:number;temperature?:number;blur?:number;preset?:string};
const number=(n:number|undefined,d:number,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)?clamp(n,min,max):d;
export function photoFilter(l:Adjustment,presets:Record<string,string>){
 const b=number(l.brightness,100,0,200)*number(l.lux,100,0,200)/10000*(1+(number(l.highlights,100,0,200)-100)/285);
 const temp=number(l.temperature,0,-100,100);const p=presets[l.preset??'original']?.trim();
 // CSS 'none' is valid alone, never as a token in a list of filter functions.
 return [`brightness(${b})`,`contrast(${number(l.contrast,100,0,200)}%)`,`saturate(${number(l.saturation,100,0,200)}%)`,p&&p!=='none'?p:'',temp!==0?`sepia(${Math.abs(temp)/500}) hue-rotate(${temp<0?Math.abs(temp)*1.8:0}deg)`:'',`blur(${number(l.blur,0,0,20)}px)`].filter(Boolean).join(' ');
}
export type FaceBox={x:number;y:number;width:number;height:number};
export function warpSourceX(x:number,y:number,b:FaceBox,amount:number){
 const cx=b.x+b.width/2,cy=b.y+b.height*.58,rx=b.width*.8,ry=b.height*.65;
 if(rx<=0||ry<=0)return x;
 const u=(x-cx)/rx,v=(y-cy)/ry,dist=u*u+v*v;
 if(dist>=1)return x;
 // Inverse map: sample further away from face center, bringing cheek pixels inward.
 return clamp(x+(x-cx)*clamp(amount,0,.38)*(1-dist)**2,0,1);
}
