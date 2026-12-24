/**
 * One rounded piece of the worth-it gauge, for viewBox="0 0 300 172" with the center at 150,150.
 * Ported from design-reference/helpers.js with the same numbers.
 * start and end are percentages of the half circle, from left to right.
 * Draw it with fill and stroke in the same paint, stroke-width = strokeWidth, stroke-linejoin = round.
 */
export function gaugePiece(start: number, end: number, selected = false): { d: string; strokeWidth: number } {
  const [outer, inner] = selected ? [142, 96] : [137, 101];
  const length = end - start;
  const gap = Math.min(1.6, length * 0.3);
  const from = start + gap / 2;
  const to = end - gap / 2;
  const arc = ((to - from) / 100) * Math.PI * inner;
  const corner = Math.max(0.4, Math.min(10, arc / 2 - 0.3));
  const ro = outer - corner;
  const ri = inner + corner;
  const point = (r: number, percent: number, inset: number): string => {
    const t = Math.PI * (1 - percent / 100) - inset / r;
    return `${(150 + r * Math.cos(t)).toFixed(2)} ${(150 - r * Math.sin(t)).toFixed(2)}`;
  };
  return {
    d: `M${point(ro, from, corner)}A${ro} ${ro} 0 0 1 ${point(ro, to, -corner)}L${point(ri, to, -corner)}A${ri} ${ri} 0 0 0 ${point(ri, from, corner)}Z`,
    strokeWidth: corner * 2,
  };
}
