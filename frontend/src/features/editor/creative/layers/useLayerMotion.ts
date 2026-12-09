import { useEffect, useLayoutEffect, useRef } from 'react';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useLayerMotion(order: string, visible: boolean) {
  const list = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  const animations = useRef(new Set<Animation>());

  useLayoutEffect(() => {
    const host = list.current;
    if (!host || !visible) {
      positions.current.clear();
      return;
    }

    const rows = Array.from(host.querySelectorAll<HTMLElement>('[data-layer-key]'));
    const next = new Map(rows.map(row => [row.dataset.layerKey!, row.offsetTop]));
    const previous = positions.current;
    positions.current = next;
    if (!previous.size || reduced()) return;

    const motion = getComputedStyle(host);
    const easing = motion.getPropertyValue('--motion-ease-out').trim();
    const duration = Number.parseFloat(motion.getPropertyValue('--motion-layout')) || 190;
    for (const row of rows) {
      const id = row.dataset.layerKey!;
      const from = previous.get(id);
      const delta = from === undefined ? 0 : from - next.get(id)!;
      if (!delta && from !== undefined) continue;
      row.getAnimations().forEach(animation => animation.cancel());
      const animation = row.animate(from === undefined
        ? [{ opacity: .35, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }]
        : [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration, easing });
      animations.current.add(animation);
      void animation.finished.then(() => animations.current.delete(animation), () => animations.current.delete(animation));
    }
  }, [order, visible]);

  useEffect(() => {
    const active = animations.current;
    return () => active.forEach(animation => animation.cancel());
  }, []);

  function animateExit(id: string) {
    const host = list.current;
    if (!host || reduced()) return;
    const row = Array.from(host.querySelectorAll<HTMLElement>('[data-layer-key]')).find(item => item.dataset.layerKey === id);
    if (!row) return;
    const clone = row.cloneNode(true) as HTMLElement;
    delete clone.dataset.layerKey;
    clone.classList.add('v9-layer-ghost');
    clone.inert = true;
    clone.setAttribute('aria-hidden', 'true');
    Object.assign(clone.style, { left: `${row.offsetLeft}px`, top: `${row.offsetTop}px`, width: `${row.offsetWidth}px` });
    host.appendChild(clone);
    const motion = getComputedStyle(host);
    const animation = clone.animate([{ opacity: .85, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(7px)' }], {
      duration: Number.parseFloat(motion.getPropertyValue('--motion-exit')) || 125,
      easing: motion.getPropertyValue('--motion-ease-out').trim(),
    });
    animations.current.add(animation);
    const cleanup = () => { clone.remove(); animations.current.delete(animation); };
    void animation.finished.then(cleanup, cleanup);
  }

  return { list, animateExit };
}
