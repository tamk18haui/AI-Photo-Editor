// Shared math: the preview and PNG renderer use the same source transform.
export type CropSettings = {cropX?: number; cropY?: number; cropZoom?: number; cropRatio?: string; rotation?: number; flipped?: boolean};
export const clampCrop = (n: number, min: number, max: number, fallback: number) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
export function cropAspect(ratio: string, width: number, height: number, rotation = 0): number {
  const parts = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(ratio);
  if (parts) {const value=Number(parts[1])/Number(parts[2]); if(Number.isFinite(value)&&value>=0.000001&&value<=1000000)return value;}
  const a=rotation*Math.PI/180, c=Math.abs(Math.cos(a)), s=Math.abs(Math.sin(a));
  return (width*c+height*s)/Math.max(1e-9,width*s+height*c);
}
export function cropGeometry(sw: number, sh: number, w: number, h: number, crop: CropSettings) {
  const angle=(crop.rotation??0)*Math.PI/180, c=Math.abs(Math.cos(angle)), s=Math.abs(Math.sin(angle));
  const requiredW=c*w+s*h, requiredH=s*w+c*h;
  const zoom=clampCrop(crop.cropZoom??1,1,100,1);
  const scale=Math.max(requiredW/sw,requiredH/sh)*zoom;
  const drawWidth=sw*scale, drawHeight=sh*scale;
  const slackX=Math.max(0,(drawWidth-requiredW)/2), slackY=Math.max(0,(drawHeight-requiredH)/2);
  const x=clampCrop(crop.cropX??.5,0,1,.5), y=clampCrop(crop.cropY??.5,0,1,.5);
  return {drawWidth,drawHeight,slackX,slackY,offsetX:(1-2*x)*slackX,offsetY:(1-2*y)*slackY,angle};
}
export function cropOutput(sw:number,sh:number,aspect:number,crop:CropSettings) {
  const g=cropGeometry(sw,sh,aspect,1,crop);
  // Never upscale a crop just to satisfy the output aspect ratio.
  const h=sh/g.drawHeight;
  return {width:Math.max(1,Math.floor(aspect*h+1e-8)),height:Math.max(1,Math.floor(h+1e-8))};
}
export function moveCrop(crop:CropSettings,g:ReturnType<typeof cropGeometry>,dx:number,dy:number) {
  // Pointer movement is in output coordinates. Undo rotation and flip before panning.
  const c=Math.cos(g.angle),s=Math.sin(g.angle);
  const localX=(c*dx+s*dy)*(crop.flipped?-1:1),localY=-s*dx+c*dy;
  return {cropX:clampCrop((crop.cropX??.5)-(g.slackX>1e-9?localX/(2*g.slackX):0),0,1,.5),
          cropY:clampCrop((crop.cropY??.5)-(g.slackY>1e-9?localY/(2*g.slackY):0),0,1,.5)};
}
