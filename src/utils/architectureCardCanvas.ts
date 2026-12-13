import { ArchitectureIconKey } from '../types/excalidraw';

export function getServiceIconAccent(iconKey: ArchitectureIconKey): {
  bg: string;
  fg: string;
  softBg: string;
  darkSoftBg: string;
  darkFg: string;
} {
  switch (iconKey) {
    case 'web':
    case 'webapp':
    case 'browser':
    case 'mobile':
    case 'gateway':
    case 'balancer':
    case 'loadbalancer':
    case 'cdn':
    case 'cloud':
      return {
        bg: '#2563EB',
        fg: '#FFFFFF',
        softBg: '#EFF6FF',
        darkSoftBg: 'rgba(59,130,246,0.18)',
        darkFg: '#60A5FA',
      };
    case 'service':
    case 'lambda':
    case 'k8s':
    case 'docker':
      return {
        bg: '#4F46E5',
        fg: '#FFFFFF',
        softBg: '#EEF2FF',
        darkSoftBg: 'rgba(99,102,241,0.2)',
        darkFg: '#818CF8',
      };
    case 'ai':
      return {
        bg: '#7C3AED',
        fg: '#FFFFFF',
        softBg: '#F5F3FF',
        darkSoftBg: 'rgba(139,92,246,0.2)',
        darkFg: '#A78BFA',
      };
    case 'queue':
    case 'kafka':
      return {
        bg: '#D97706',
        fg: '#FFFFFF',
        softBg: '#FFFBEB',
        darkSoftBg: 'rgba(245,158,11,0.18)',
        darkFg: '#FBBF24',
      };
    case 'analytics':
    case 'monitor':
      return {
        bg: '#0D9488',
        fg: '#FFFFFF',
        softBg: '#F0FDFA',
        darkSoftBg: 'rgba(20,184,166,0.18)',
        darkFg: '#2DD4BF',
      };
    case 'postgres':
    case 'database':
    case 'storage':
    case 'auth':
    case 'lock':
      return {
        bg: '#059669',
        fg: '#FFFFFF',
        softBg: '#ECFDF5',
        darkSoftBg: 'rgba(16,185,129,0.18)',
        darkFg: '#34D399',
      };
    case 'redis':
    case 'cache':
      return {
        bg: '#E11D48',
        fg: '#FFFFFF',
        softBg: '#FFF1F2',
        darkSoftBg: 'rgba(244,63,94,0.18)',
        darkFg: '#FB7185',
      };
    case 'external':
    case 'user':
    case 'person':
    default:
      return {
        bg: '#475569',
        fg: '#FFFFFF',
        softBg: '#F1F5F9',
        darkSoftBg: 'rgba(148,163,184,0.18)',
        darkFg: '#CBD5E1',
      };
  }
}

/**
 * Draws a razor-sharp 28×28 / 32×32 rounded-lg vector service icon badge
 * with crisp technical glyphs for Cloud, K8s, Kafka, Databases, Monitoring, and Auth.
 */
export function drawArchitectureIconBadge(
  ctx: CanvasRenderingContext2D,
  iconKey: ArchitectureIconKey,
  cx: number,
  cy: number,
  size: number,
  strokeColor: string,
  badgeBg?: string
): void {
  const half = size / 2;
  const semantic = getServiceIconAccent(iconKey);
  const isTintedLight = badgeBg === 'tinted-light';
  const isTintedDark = badgeBg === 'tinted-dark';
  const useVibrantFill = badgeBg === 'vibrant';
  const isBoldCard = badgeBg === 'on-bold';

  const fillCol = isBoldCard
    ? 'rgba(255,255,255,0.18)'
    : isTintedDark
    ? semantic.darkSoftBg
    : isTintedLight
    ? semantic.softBg
    : useVibrantFill
    ? semantic.bg
    : !badgeBg
    ? semantic.softBg
    : badgeBg;
  const glyphCol = isBoldCard
    ? '#FFFFFF'
    : isTintedDark
    ? semantic.darkFg
    : isTintedLight || !badgeBg
    ? semantic.bg
    : useVibrantFill
    ? semantic.fg
    : strokeColor;

  ctx.save();
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = isBoldCard
    ? 'rgba(255,255,255,0.3)'
    : isTintedDark
    ? 'rgba(255,255,255,0.12)'
    : isTintedLight || !badgeBg
    ? 'rgba(15,23,42,0.10)'
    : useVibrantFill
    ? 'rgba(255,255,255,0.22)'
    : strokeColor;
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(cx - half, cy - half, size, size, 8);
  } else {
    ctx.rect(cx - half, cy - half, size, size);
  }
  ctx.fill();
  ctx.stroke();

  const r = size * 0.28;
  ctx.strokeStyle = glyphCol;
  ctx.fillStyle = glyphCol;
  ctx.lineWidth = 1.7;

  switch (iconKey) {
    case 'web':
    case 'webapp':
    case 'browser': {
      ctx.strokeRect(cx - r, cy - r * 0.8, r * 2, r * 1.6);
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r * 0.28);
      ctx.lineTo(cx + r, cy - r * 0.28);
      ctx.stroke();
      // Mini window dots
      ctx.beginPath();
      ctx.arc(cx - r * 0.65, cy - r * 0.54, 1.1, 0, Math.PI * 2);
      ctx.arc(cx - r * 0.35, cy - r * 0.54, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mobile': {
      ctx.strokeRect(cx - r * 0.55, cy - r * 0.9, r * 1.1, r * 1.8);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, cy + r * 0.55);
      ctx.lineTo(cx + r * 0.2, cy + r * 0.55);
      ctx.stroke();
      break;
    }
    case 'gateway': {
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx + r * 0.45, cy - r * 0.55);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.55);
      ctx.moveTo(cx - r * 0.35, cy - r * 0.7);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.7);
      ctx.stroke();
      break;
    }
    case 'k8s': {
      // Kubernetes 7-spoke wheel
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
        ctx.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98);
        ctx.stroke();
      }
      break;
    }
    case 'docker': {
      // Stacked container boxes
      const cw = r * 0.52;
      const ch = r * 0.44;
      ctx.strokeRect(cx - cw * 1.15, cy - ch * 0.9, cw, ch);
      ctx.strokeRect(cx + cw * 0.15, cy - ch * 0.9, cw, ch);
      ctx.strokeRect(cx - cw * 1.15, cy + ch * 0.15, cw, ch);
      ctx.strokeRect(cx + cw * 0.15, cy + ch * 0.15, cw, ch);
      break;
    }
    case 'service': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.9, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.45);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.9, cy + r * 0.45);
      ctx.lineTo(cx - r * 0.9, cy - r * 0.45);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'postgres':
    case 'database': {
      ctx.beginPath();
      ctx.ellipse(cx, cy - r * 0.5, r * 0.85, r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.85, cy - r * 0.5);
      ctx.lineTo(cx - r * 0.85, cy + r * 0.55);
      ctx.ellipse(cx, cy + r * 0.55, r * 0.85, r * 0.34, 0, Math.PI, 0, true);
      ctx.lineTo(cx + r * 0.85, cy - r * 0.5);
      ctx.stroke();
      break;
    }
    case 'kafka': {
      // Connected event-stream broker nodes
      const pts = [
        { x: cx - r * 0.6, y: cy },
        { x: cx + r * 0.55, y: cy - r * 0.65 },
        { x: cx + r * 0.55, y: cy },
        { x: cx + r * 0.55, y: cy + r * 0.65 },
      ];
      ctx.beginPath();
      for (let i = 1; i < pts.length; i++) {
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'queue': {
      for (const offset of [-0.65, 0, 0.65]) {
        ctx.strokeRect(cx + offset * r - r * 0.22, cy - r * 0.65, r * 0.44, r * 1.3);
      }
      break;
    }
    case 'redis':
    case 'cache': {
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.15, cy - r);
      ctx.lineTo(cx - r * 0.65, cy + r * 0.08);
      ctx.lineTo(cx + r * 0.05, cy + r * 0.08);
      ctx.lineTo(cx - r * 0.18, cy + r);
      ctx.lineTo(cx + r * 0.68, cy - r * 0.08);
      ctx.lineTo(cx - r * 0.02, cy - r * 0.08);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'storage': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.8);
      ctx.lineTo(cx - r * 0.62, cy + r * 0.8);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'lock': {
      ctx.strokeRect(cx - r * 0.65, cy - r * 0.1, r * 1.3, r * 0.95);
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.15, r * 0.42, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'auth': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.82, cy - r * 0.55);
      ctx.lineTo(cx + r * 0.72, cy + r * 0.25);
      ctx.quadraticCurveTo(cx, cy + r, cx, cy + r);
      ctx.quadraticCurveTo(cx, cy + r, cx - r * 0.72, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.82, cy - r * 0.55);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'monitor': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.95, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.45, cy + r * 0.1);
      ctx.lineTo(cx - r * 0.18, cy - r * 0.65);
      ctx.lineTo(cx + r * 0.18, cy + r * 0.65);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.95, cy + r * 0.1);
      ctx.stroke();
      break;
    }
    case 'analytics': {
      const bw = r * 0.34;
      ctx.fillRect(cx - r * 0.75, cy + r * 0.1, bw, r * 0.7);
      ctx.fillRect(cx - bw / 2, cy - r * 0.25, bw, r * 1.05);
      ctx.fillRect(cx + r * 0.4, cy - r * 0.75, bw, r * 1.55);
      break;
    }
    case 'cloud': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy + r * 0.55);
      ctx.lineTo(cx + r * 0.65, cy + r * 0.55);
      ctx.arc(cx + r * 0.55, cy + r * 0.15, r * 0.4, Math.PI * 0.5, -Math.PI * 0.5, true);
      ctx.arc(cx, cy - r * 0.15, r * 0.52, 0, Math.PI, true);
      ctx.arc(cx - r * 0.58, cy + r * 0.2, r * 0.35, -Math.PI * 0.5, Math.PI * 0.5, true);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'ai': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.quadraticCurveTo(cx + r * 0.15, cy - r * 0.15, cx + r, cy);
      ctx.quadraticCurveTo(cx + r * 0.15, cy + r * 0.15, cx, cy + r);
      ctx.quadraticCurveTo(cx - r * 0.15, cy + r * 0.15, cx - r, cy);
      ctx.quadraticCurveTo(cx - r * 0.15, cy - r * 0.15, cx, cy - r);
      ctx.stroke();
      break;
    }
    case 'lambda': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy - r * 0.8);
      ctx.lineTo(cx - r * 0.1, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.6, cy + r * 0.8);
      ctx.moveTo(cx + r * 0.1, cy - r * 0.1);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.8);
      ctx.stroke();
      break;
    }
    case 'balancer':
    case 'loadbalancer': {
      ctx.beginPath();
      ctx.arc(cx - r * 0.65, cy, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.4, cy);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.65);
      ctx.moveTo(cx - r * 0.4, cy);
      ctx.lineTo(cx + r * 0.7, cy);
      ctx.moveTo(cx - r * 0.4, cy);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.65);
      ctx.stroke();
      break;
    }
    case 'cdn':
    case 'external': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.moveTo(cx - r * 0.85, cy);
      ctx.lineTo(cx + r * 0.85, cy);
      ctx.ellipse(cx, cy, r * 0.4, r * 0.85, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'user':
    case 'person':
    default: {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.42, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.95, r * 0.78, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
