/* LUMINA_V71_VISUAL_POLISH */
/* LUMINA_UI_V6 */

import { useState } from 'react';
import { beginCreativeDrag } from '../../../../layouts/creative-drop';
import { shapePath } from '../../../../layouts/shape-path-v6';

export type ShapeType =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'square'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'right-triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'heart'
  | 'arrow'
  | 'line'
  | 'cross'
  | 'speech-bubble';

interface ShapeOption {
  value: ShapeType;
  label: string;
}

interface ShapeToolProps {
  onAddShape?: (shape: ShapeType) => void;
  disabled?: boolean;
}

const shapeOptions: ShapeOption[] = [
  { value: 'rectangle', label: 'Hình chữ nhật' },
  { value: 'rounded-rectangle', label: 'Hình chữ nhật bo góc' },
  { value: 'square', label: 'Hình vuông' },
  { value: 'circle', label: 'Hình tròn' },
  { value: 'ellipse', label: 'Hình elip' },
  { value: 'triangle', label: 'Hình tam giác' },
  { value: 'right-triangle', label: 'Hình tam giác vuông' },
  { value: 'diamond', label: 'Hình thoi' },
  { value: 'pentagon', label: 'Hình ngũ giác' },
  { value: 'hexagon', label: 'Hình lục giác' },
  { value: 'star', label: 'Ngôi sao' },
  { value: 'heart', label: 'Trái tim' },
  { value: 'arrow', label: 'Mũi tên' },
  { value: 'line', label: 'Đường thẳng' },
  { value: 'cross', label: 'Dấu cộng' },
  { value: 'speech-bubble', label: 'Bong bóng thoại' },
];

const shapeGroups=[{name:'Hình cơ bản',ids:['rectangle','rounded-rectangle','square','circle','ellipse','triangle','right-triangle','diamond','pentagon','hexagon']},{name:'Đường nét',ids:['arrow','line']},{name:'Trang trí',ids:['star','heart','cross','speech-bubble']}];
export default function ShapeTool({onAddShape,disabled=false}:ShapeToolProps){
 const [query,setQuery]=useState('');const filtered=shapeOptions.filter(x=>x.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 return <div className="shape-tool v7-shape-tool"><input className="v7-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm hình khối…" aria-label="Tìm hình khối"/>
 {shapeGroups.map(group=>{const items=filtered.filter(x=>group.ids.includes(x.value));return items.length>0&&<section key={group.name}><h4>{group.name}</h4><div className="v7-shape-gallery">{items.map(shape=><button type="button" key={shape.value} data-shape-group={group.name} disabled={disabled} title={shape.label} aria-label={'Thêm '+shape.label} draggable={!disabled} onDragStart={e=>beginCreativeDrag(e,{kind:'shape',value:shape.value})} onClick={()=>onAddShape?.(shape.value)}><svg viewBox="0 0 100 100" aria-hidden="true"><path d={shapePath(shape.value)} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round"/></svg></button>)}</div></section>})}
 {!filtered.length&&<p>Không tìm thấy hình phù hợp.</p>}<small>Nhấp để thêm hình hoặc kéo thả vào ảnh.</small></div>;
}
