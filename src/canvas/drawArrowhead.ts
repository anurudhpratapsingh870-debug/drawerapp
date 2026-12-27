import type { ExcalidrawElement } from '../types/excalidraw';

/**
 * Pure Canvas2D arrowhead renderer (arrow, triangle, diamond, dot, bar,
 * crowsfoot, one-mandatory, one-optional, many-mandatory, many-optional).
 * Extracted from WhiteboardEditor.tsx so Schema, Sketch, and Workshop share
 * one zero-hook, deterministic drawing primitive.
 */
export function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  headType: ExcalidrawElement['endArrowhead'],
  color: string,
  strokeW: number,
  theme: 'light' | 'dark' = 'light'
): void {
  if (!headType) return;
  if (Math.hypot(toX - fromX, toY - fromY) < 0.01) return;
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const len = 12 + strokeW * 1.5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (headType === 'dot') {
    ctx.beginPath();
    ctx.arc(toX, toY, 4 + strokeW * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (headType === 'bar') {
    ctx.beginPath();
    ctx.moveTo(toX + Math.cos(angle + Math.PI / 2) * 8, toY + Math.sin(angle + Math.PI / 2) * 8);
    ctx.lineTo(toX - Math.cos(angle + Math.PI / 2) * 8, toY - Math.sin(angle + Math.PI / 2) * 8);
    ctx.stroke();
  } else if (headType === 'diamond') {
    const backX = toX - len * 1.2 * Math.cos(angle);
    const backY = toY - len * 1.2 * Math.sin(angle);
    const midX = toX - len * 0.6 * Math.cos(angle);
    const midY = toY - len * 0.6 * Math.sin(angle);
    const perpX = Math.cos(angle - Math.PI / 2) * len * 0.36;
    const perpY = Math.sin(angle - Math.PI / 2) * len * 0.36;
    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(midX + perpX, midY + perpY);
    ctx.lineTo(backX, backY);
    ctx.lineTo(midX - perpX, midY - perpY);
    ctx.closePath();
    ctx.fill();
  } else if (headType === 'crowsfoot') {
    const baseX = toX - len * 0.9 * Math.cos(angle);
    const baseY = toY - len * 0.9 * Math.sin(angle);
    const w1x = toX + Math.cos(angle - Math.PI / 2) * len * 0.45;
    const w1y = toY + Math.sin(angle - Math.PI / 2) * len * 0.45;
    const w2x = toX + Math.cos(angle + Math.PI / 2) * len * 0.45;
    const w2y = toY + Math.sin(angle + Math.PI / 2) * len * 0.45;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(w1x, w1y);
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(w2x, w2y);
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  } else if (headType === 'one-mandatory') {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = Math.cos(angle - Math.PI / 2) * 7.5;
    const py = Math.sin(angle - Math.PI / 2) * 7.5;
    const b1x = toX - 5 * cos;
    const b1y = toY - 5 * sin;
    const b2x = toX - 10.5 * cos;
    const b2y = toY - 10.5 * sin;
    ctx.beginPath();
    ctx.moveTo(b1x - px, b1y - py);
    ctx.lineTo(b1x + px, b1y + py);
    ctx.moveTo(b2x - px, b2y - py);
    ctx.lineTo(b2x + px, b2y + py);
    ctx.stroke();
  } else if (headType === 'one-optional') {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = Math.cos(angle - Math.PI / 2) * 7.5;
    const py = Math.sin(angle - Math.PI / 2) * 7.5;
    const bx = toX - 5 * cos;
    const by = toY - 5 * sin;
    const cx = toX - 13 * cos;
    const cy = toY - 13 * sin;
    ctx.beginPath();
    ctx.moveTo(bx - px, by - py);
    ctx.lineTo(bx + px, by + py);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = theme === 'dark' ? '#111216' : '#ffffff';
    ctx.fill();
    ctx.stroke();
  } else if (headType === 'many-mandatory') {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const baseX = toX - len * 0.85 * cos;
    const baseY = toY - len * 0.85 * sin;
    const px = Math.cos(angle - Math.PI / 2);
    const py = Math.sin(angle - Math.PI / 2);
    const w1x = toX + px * len * 0.44;
    const w1y = toY + py * len * 0.44;
    const w2x = toX - px * len * 0.44;
    const w2y = toY - py * len * 0.44;
    const barX = toX - (len * 0.85 + 5) * cos;
    const barY = toY - (len * 0.85 + 5) * sin;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(w1x, w1y);
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(w2x, w2y);
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(toX, toY);
    ctx.moveTo(barX - px * 7.5, barY - py * 7.5);
    ctx.lineTo(barX + px * 7.5, barY + py * 7.5);
    ctx.stroke();
  } else if (headType === 'many-optional') {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const baseX = toX - len * 0.85 * cos;
    const baseY = toY - len * 0.85 * sin;
    const px = Math.cos(angle - Math.PI / 2);
    const py = Math.sin(angle - Math.PI / 2);
    const w1x = toX + px * len * 0.44;
    const w1y = toY + py * len * 0.44;
    const w2x = toX - px * len * 0.44;
    const w2y = toY - py * len * 0.44;
    const cx = toX - (len * 0.85 + 6.5) * cos;
    const cy = toY - (len * 0.85 + 6.5) * sin;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(w1x, w1y);
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(w2x, w2y);
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = theme === 'dark' ? '#111216' : '#ffffff';
    ctx.fill();
    ctx.stroke();
  } else if (headType === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - len * Math.cos(angle - Math.PI / 6), toY - len * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX - len * Math.cos(angle + Math.PI / 6), toY - len * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(toX - len * Math.cos(angle - Math.PI / 6), toY - len * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX, toY);
    ctx.lineTo(toX - len * Math.cos(angle + Math.PI / 6), toY - len * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  }
  ctx.restore();
}
