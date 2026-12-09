type Axis = { extent: number; threshold: number; targets: number[] };

export type LayerDrag = {
  id: string;
  pointer: number;
  clientX: number;
  clientY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  snap: { x: Axis; y: Axis } | null;
  recorded?: boolean;
};

export function measureLayerDrag(stage: HTMLElement, object: HTMLElement, source: {
  id: string; x: number; y: number; rotation?: number;
}, pointer: number, clientX: number, clientY: number): LayerDrag | null {
  const stageBox = stage.getBoundingClientRect();
  const { width, height } = stageBox;
  if (width <= 0 || height <= 0) return null;
  const drag: LayerDrag = { id: source.id, pointer, clientX, clientY, x: source.x, y: source.y, width, height, snap: null };
  if (Math.abs((source.rotation ?? 0) % 360) >= .01) return drag;

  const box = object.getBoundingClientRect();
  const snap = {
    x: { extent: box.width / width * 100, threshold: 600 / width, targets: [50, 0, 100] },
    y: { extent: box.height / height * 100, threshold: 600 / height, targets: [50, 0, 100] },
  };
  for (const node of stage.querySelectorAll<HTMLElement>('[data-n2-layer-id]')) {
    if (node.dataset.n2LayerId === source.id) continue;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    for (const t of [0, .5, 1]) {
      snap.x.targets.push((rect.x - stageBox.x + rect.width * t) / width * 100);
      snap.y.targets.push((rect.y - stageBox.y + rect.height * t) / height * 100);
    }
  }
  return { ...drag, snap };
}

function align(value: number, axis: Axis) {
  let position = value;
  let distance = axis.threshold;
  let guide: number | undefined;
  const offsets = [0, axis.extent / 2, axis.extent];
  for (const target of axis.targets) {
    for (const offset of offsets) {
      const difference = Math.abs(value + offset - target);
      if (difference >= distance) continue;
      position = target - offset;
      distance = difference;
      guide = target;
    }
  }
  return { position, guide };
}

export function moveLayerDrag(drag: LayerDrag, clientX: number, clientY: number, bypass: boolean) {
  const x = drag.x + (clientX - drag.clientX) / drag.width * 100;
  const y = drag.y + (clientY - drag.clientY) / drag.height * 100;
  if (bypass || !drag.snap) return { x, y, guides: {} };
  const horizontal = align(x, drag.snap.x);
  const vertical = align(y, drag.snap.y);
  return { x: horizontal.position, y: vertical.position, guides: { x: horizontal.guide, y: vertical.guide } };
}
