// LUMINA_V62_FRAME_LAYER: keep the existing creative JSON schema (kind=shape).
import type { CreativeLayer, ImageLayer } from './LayersWorkspace';
import { FRAME_PRESETS } from './editor-presets';
const prefix='lumina-frame:';
export function frameId(layer: {kind:string;value:string} | null | undefined): string | null {
  if(!layer || layer.kind!=='shape' || !layer.value.startsWith(prefix)) return null;
  const id=layer.value.slice(prefix.length);
  return FRAME_PRESETS.some(p=>p.id===id && p.id!=='none') ? id : null;
}
export function frameLabel(id:string):string { return FRAME_PRESETS.find(p=>p.id===id)?.name ?? 'Khung ảnh'; }
// Missing z values in old projects are ranked after explicit z values by stackOrder.
function topZ(images:ImageLayer[], objects:CreativeLayer[]):number {
  const all=[...images,...objects];
  const max=all.reduce((n,l)=>typeof l.z==='number' && Number.isFinite(l.z) ? Math.max(n,l.z):n,-1);
  return max + all.length + 2;
}
export function migrateFrame(images:ImageLayer[], objects:CreativeLayer[], legacy:string):CreativeLayer[] {
  if(objects.some(l=>frameId(l)) || legacy==='none' || !FRAME_PRESETS.some(p=>p.id===legacy)) return objects;
  return [...objects,{id:'lumina-frame-layer',kind:'shape',value:prefix+legacy,name:'Khung · '+frameLabel(legacy),x:0,y:0,width:100,fontSize:42,color:'#ffffff',rotation:0,visible:true,locked:false,opacity:100,z:topZ(images,objects)}];
}
// One template frame per composition. Replacing it preserves its stack position.
export function setFrameLayer(images:ImageLayer[], objects:CreativeLayer[], id:string):CreativeLayer[] {
  if(!FRAME_PRESETS.some(p=>p.id===id)) throw new Error('Khung ảnh không hợp lệ.');
  const existing=objects.find(l=>frameId(l));
  if(existing?.locked) throw new Error('Khung đang khóa. Mở khóa trong Các lớp trước.');
  if(id==='none') return existing ? objects.filter(l=>!frameId(l)):objects;
  if(!existing) return migrateFrame(images,objects,id);
  return objects.map(l=>l.id===existing.id?{...l,value:prefix+id,name:'Khung · '+frameLabel(id),visible:true}:l);
}
