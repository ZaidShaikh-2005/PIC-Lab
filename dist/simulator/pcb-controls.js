/** Divide a projected DIP-bank footprint into non-overlapping hit areas. */
export function layoutDipTargets(points, rect) {
  if (!points.length) return [];
  const xs = points.map(point => point.x), ys = points.map(point => point.y);
  const horizontal = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
  const axis = horizontal ? 'x' : 'y';
  const sorted = points.slice().sort((a, b) => a[axis] - b[axis]);
  const origin = horizontal ? rect.x : rect.y;
  const length = horizontal ? rect.w : rect.h;
  const boundaries = [origin];
  for (let i = 0; i < sorted.length - 1; i++) boundaries.push((sorted[i][axis] + sorted[i + 1][axis]) / 2);
  boundaries.push(origin + length);
  return sorted.map((point, i) => horizontal
    ? { bit: point.bit, left: boundaries[i] - rect.x, top: 0, width: boundaries[i + 1] - boundaries[i], height: rect.h }
    : { bit: point.bit, left: 0, top: boundaries[i] - rect.y, width: rect.w, height: boundaries[i + 1] - boundaries[i] });
}
