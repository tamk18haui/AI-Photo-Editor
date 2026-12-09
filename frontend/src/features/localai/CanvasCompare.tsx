import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ChevronsLeftRight } from 'lucide-react';

export type CanvasComparison = { assetId: number; beforeUrl: string; afterUrl: string; operation?: string };

export function useImageDimensions(url: string | null, onError?: (url: string) => void) {
  const [data, setData] = useState<{ url: string; w: number; h: number } | null>(null);
  useEffect(() => {
    if (!url) return;
    const img = new Image();
    img.onload = () => setData({ url, w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => onError?.(url);
    img.src = url;
    return () => { img.onload = null; img.onerror = null; };
  }, [url, onError]);
  return data?.url === url ? data : null;
}

export function CompareHandle({ onSplit }: { onSplit?: (split: number) => void }) {
  const range = useRef<HTMLInputElement>(null);
  const divider = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);

  function update(value: number) {
    if (range.current) range.current.value = String(value);
    divider.current?.style.setProperty('transform', `translateX(${value}%)`);
    onSplit?.(value);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width) update(Math.round(Math.min(100, Math.max(0, (event.clientX - bounds.left) / bounds.width * 100))));
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current === event.pointerId) pointer.current = null;
  }

  return <div className="v8-compare-gesture" onPointerDown={event => {
    if (event.button !== 0 || pointer.current !== null) return;
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    move(event);
  }} onPointerMove={event => {
    if (pointer.current === event.pointerId) move(event);
  }} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    <span className="v7-wipe-label v7-before">Trước</span>
    <span className="v7-wipe-label v7-after">Sau</span>
    <div className="v9-split-track" ref={divider} aria-hidden="true"><div className="v7-wipe-divider"><span><ChevronsLeftRight size={18} /></span></div></div>
    <input ref={range} type="range" min={0} max={100} defaultValue={50} aria-label="So sánh trước và sau" className="v7-wipe-range"
      onPointerDown={event => event.stopPropagation()} onChange={event => update(Number(event.target.value))} />
  </div>;
}
