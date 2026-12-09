import { useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { Eye, EyeOff, Lock, Unlock } from 'lucide-react';

type Props = {
  id: string;
  name: string;
  label: string;
  tone: string;
  detail?: string;
  thumbnail: ReactNode;
  active: boolean;
  visible: boolean;
  locked: boolean;
  disabled: boolean;
  dragging: boolean;
  insertion?: 'above' | 'below';
  onSelect: () => void;
  onRename: (name: string) => void;
  onVisibility: () => void;
  onLock: () => void;
  onMove: (delta: number) => void;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
};

export default function LayerRow(props: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const select = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const displayName = props.name.trim() || props.label;

  function openRename() {
    if (!props.locked && !props.disabled) {
      finished.current = false;
      props.onSelect();
      setDraft(props.name);
    }
  }

  function finishRename(value: string | null, restoreFocus: boolean) {
    if (finished.current) return;
    finished.current = true;
    const next = value?.trim();
    if (next && next !== props.name && !props.locked && !props.disabled) props.onRename(next);
    setDraft(null);
    if (restoreFocus) requestAnimationFrame(() => select.current?.focus());
  }

  return <div className={`n1-layer-item v9-layer-row${props.active ? ' active' : ''}`}
    data-layer-key={props.id} data-layer-tone={props.tone} data-hidden={!props.visible}
    data-dragging={props.dragging} data-insertion={props.insertion} role="listitem"
    draggable={!props.locked && !props.disabled && draft === null}
    onDragStart={props.onDragStart} onDragOver={props.onDragOver} onDrop={props.onDrop} onDragEnd={props.onDragEnd}>
    <span className="v9-layer-thumb" aria-hidden="true">{props.thumbnail}</span>
    {draft !== null ? <form className="v9-layer-rename" onSubmit={event => {
      event.preventDefault();
      finishRename(draft, true);
    }}>
      <input autoFocus onFocus={event => event.currentTarget.select()} value={draft} maxLength={90}
        aria-label="Tên lớp" onChange={event => setDraft(event.target.value)} onBlur={() => finishRename(draft, false)}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            finishRename(null, true);
          }
        }} />
    </form> : <button className="v9-layer-select n1-layer-info" type="button" ref={select} aria-pressed={props.active}
      title={displayName} onClick={props.onSelect} onDoubleClick={openRename}
      onKeyDown={event => {
        if (event.key === 'F2') {
          event.preventDefault();
          openRename();
        } else if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key) && !props.disabled && !props.locked) {
          event.preventDefault();
          event.stopPropagation();
          props.onMove(event.key === 'ArrowUp' ? 1 : -1);
        }
      }}>
      <strong>{displayName}</strong>
      <small title={props.detail}>{props.label}{props.detail && ` · ${props.detail}`}</small>
    </button>}
    <div className="v9-layer-quick">
      <button type="button" data-layer-action="visibility" aria-label={`${props.visible ? 'Ẩn' : 'Hiện'} ${displayName}`} title={props.visible ? 'Ẩn lớp' : 'Hiện lớp'} aria-pressed={!props.visible} disabled={props.disabled} onClick={props.onVisibility}>
        {props.visible ? <Eye size={15} /> : <EyeOff size={15} />}
      </button>
      <button type="button" data-layer-action="lock" aria-label={`${props.locked ? 'Mở khóa' : 'Khóa'} ${displayName}`} title={props.locked ? 'Mở khóa lớp' : 'Khóa lớp'} aria-pressed={props.locked} disabled={props.disabled} onClick={props.onLock}>
        {props.locked ? <Lock size={14} /> : <Unlock size={14} />}
      </button>
    </div>
  </div>;
}
