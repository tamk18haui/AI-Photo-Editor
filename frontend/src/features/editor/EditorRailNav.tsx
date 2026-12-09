import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type Item<T extends string> = { id: T; label: string; icon: LucideIcon };

export default function EditorRailNav<T extends string>({ items, active, expanded, onSelect }: {
  items: Item<T>[];
  active: T;
  expanded: boolean;
  onSelect: (tool: T) => void;
}) {
  const nav = useRef<HTMLElement>(null);
  const activeButton = useRef<HTMLButtonElement>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const node = nav.current;
    const button = activeButton.current;
    if (!node || !button) return;
    const measure = () => {
      node.style.setProperty('--rail-active-y', `${button.offsetTop + (button.offsetHeight - 16) / 2}px`);
      node.dataset.hasActive = 'true';
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(button);
    return () => observer.disconnect();
  }, [active, expanded]);

  function showTip(button: HTMLButtonElement, text: string) {
    if (expanded || window.innerWidth <= 760) return;
    const rect = button.getBoundingClientRect();
    setTip({ text, x: rect.right + 9, y: rect.top + rect.height / 2 });
  }

  return <nav className="lv3-rail-scroll v9-rail-nav" aria-label="Công cụ chỉnh ảnh" ref={nav} onScroll={() => setTip(null)}>
    <i className="v9-rail-indicator" aria-hidden="true" />
    {items.map(({ id, label, icon: Icon }) => <button type="button" key={id}
      ref={active === id ? activeButton : undefined}
      className={`lv3-rail-item${active === id ? ' active' : ''}`} title={expanded ? label : undefined}
      aria-label={label} data-tool={id} aria-pressed={active === id} aria-controls="editor-toolbox"
      onFocus={event => showTip(event.currentTarget, label)} onBlur={() => setTip(null)}
      onPointerEnter={event => { if (event.pointerType === 'mouse') showTip(event.currentTarget, label); }} onPointerLeave={() => setTip(null)}
      onKeyDown={event => { if (event.key === 'Escape') setTip(null); }} onClick={() => { setTip(null); onSelect(id); }}>
      <Icon size={20} /><span className="lv3-rail-label">{label}</span>
      {active === id && expanded && <ChevronRight size={15} className="lv3-end" />}
    </button>)}
    {!expanded && tip && createPortal(<span className="v9-rail-tooltip" aria-hidden="true" style={{ left: tip.x, top: tip.y }}>{tip.text}</span>, document.body)}
  </nav>;
}
