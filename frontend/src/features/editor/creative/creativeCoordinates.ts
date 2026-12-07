export function getCreativePoint(
  element: HTMLElement,
  clientX: number,
  clientY: number,
) {
  const stage = element.closest<HTMLElement>('.lv3-image-stage') ?? element;
  const bounds = stage.getBoundingClientRect();
  const width = stage.clientWidth;
  const height = stage.clientHeight;

  if (!width || !height || !bounds.width || !bounds.height) {
    return { x: 0, y: 0 };
  }

  const transform = window.getComputedStyle(stage).transform;
  const matrix = transform === 'none'
    ? new DOMMatrixReadOnly()
    : new DOMMatrixReadOnly(transform);

  const { a, b, c, d } = matrix;
  const determinant = a * d - b * c;

  if (Math.abs(determinant) < 1e-8) {
    return { x: 0, y: 0 };
  }

  const transformedWidth = Math.abs(a) * width + Math.abs(c) * height;
  const transformedHeight = Math.abs(b) * width + Math.abs(d) * height;

  const dx = (clientX - bounds.left - bounds.width / 2)
    * transformedWidth / bounds.width;
  const dy = (clientY - bounds.top - bounds.height / 2)
    * transformedHeight / bounds.height;

  const localX = (d * dx - c * dy) / determinant;
  const localY = (-b * dx + a * dy) / determinant;

  return {
    x: localX / width + 0.5,
    y: localY / height + 0.5,
  };
}
