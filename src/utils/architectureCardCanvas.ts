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
    case 'mobile':
    case 'gateway':
    case 'balancer':
    case 'loadbalancer':
    case 'cdn':
      return {
        bg: '#2563EB',
        fg: '#FFFFFF',
        softBg: '#EFF6FF',
        darkSoftBg: 'rgba(59,130,246,0.18)',
        darkFg: '#60A5FA',
      };
    case 'service':
    case 'lambda':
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
      return {
        bg: '#D97706',
        fg: '#FFFFFF',
        softBg: '#FFFBEB',
        darkSoftBg: 'rgba(245,158,11,0.18)',
        darkFg: '#FBBF24',
      };
    case 'postgres':
    case 'database':
    case 'storage':
    case 'auth':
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
    default:
      return {
        bg: '#2563EB',
        fg: '#FFFFFF',
        softBg: '#EFF6FF',
        darkSoftBg: 'rgba(59,130,246,0.18)',
        darkFg: '#60A5FA',
      };
  }
}

/**
 * Draws a razor-sharp 28×28 rounded-lg vector service icon badge
 * using refined tinted pairs for pure-white / dark-slate architecture cards.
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

  const fillCol = isTintedDark
    ? semantic.darkSoftBg
    : isTintedLight
    ? semantic.softBg
    : useVibrantFill
    ? semantic.bg
    : !badgeBg
    ? semantic.softBg
    : badgeBg;
  const glyphCol = isTintedDark
    ? semantic.darkFg
    : isTintedLight || !badgeBg
    ? semantic.bg
    : useVibrantFill
    ? semantic.fg
    : strokeColor;

  ctx.save();
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = isTintedDark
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
  ctx.lineWidth = 1.75;

  switch (iconKey) {
    case 'web':
    case 'webapp': {
      ctx.strokeRect(cx - r, cy - r * 0.8, r * 2, r * 1.6);
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r * 0.3);
      ctx.lineTo(cx + r, cy - r * 0.3);
      ctx.stroke();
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
