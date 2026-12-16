/**
 * Layer 3 Canvas 2D Renderers for FigJam Workshop Signature Elements:
 * - code-block (macOS-style dark/light header + line numbers + syntax highlighted code)
 * - live-poll (question + proportional progress bars + vote counts)
 * - project-tracker (milestone checklist with Todo / In Progress / Done status pills)
 * - washi-tape (patterned decorative adhesive tape with zigzag torn ends)
 * - face-stamp (circular team stamp with initials ring)
 * - media-card (audio / video / GIF media embed card)
 * - mindmap node collapse indicator badge
 */

import { ExcalidrawElement } from '../types/excalidraw';
import { BoundsRect } from './excalidrawGeometry';
import { tokenizeCodeLine } from './workshopProEngine';

export interface WorkshopRenderCtx {
  ctx: CanvasRenderingContext2D;
  el: ExcalidrawElement;
  b: BoundsRect;
  theme: 'light' | 'dark';
  stroke: string;
  fill: string;
  accentHex: string;
  fontName: string;
  editingElementId: string | null;
}

export function drawWorkshopWidgetVariant({
  ctx,
  el,
  b,
  theme,
  stroke,
  fill,
  accentHex,
  fontName,
  editingElementId,
}: WorkshopRenderCtx): boolean {
  const variant = el.shapeVariant;
  if (!variant) return false;
  const textHidden = editingElementId === el.id;

  // 1. Native Code Block with Syntax Highlighting
  if (variant === 'code-block') {
    const headerH = 30;
    const rad = 12;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.clip();

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(b.minX, b.minY, b.width, b.height);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(b.minX, b.minY, b.width, headerH);

    // Window dots
    const dotColors = ['#F87171', '#FBBF24', '#34D399'];
    dotColors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(b.minX + 15 + i * 14, b.minY + headerH / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Language badge
    const lang = (el.codeLanguage || 'typescript').toUpperCase();
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(lang, b.maxX - 12, b.minY + headerH / 2);

    if (!textHidden) {
      const codeLines = (el.text || '// Type code here...').split('\n');
      const fontSize = Math.max(11, Math.min(14, el.fontSize || 12.5));
      const lineH = fontSize * 1.55;
      const gutterW = 34;

      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      codeLines.forEach((line, idx) => {
        const ly = b.minY + headerH + 12 + idx * lineH;
        if (ly + lineH > b.maxY - 6) return;

        // Line number
        ctx.fillStyle = '#475569';
        ctx.font = `500 ${fontSize - 1}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(String(idx + 1), b.minX + gutterW - 8, ly);

        // Syntax tokens cleanly clipped inside inner gutter/right margin (never squished)
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.minX + gutterW + 4, b.minY + headerH, Math.max(20, b.width - gutterW - 18), b.height - headerH - 6);
        ctx.clip();
        let cx = b.minX + gutterW + 6;
        ctx.textAlign = 'left';
        ctx.font = `500 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
        const tokens = tokenizeCodeLine(line);
        for (const tok of tokens) {
          if (cx > b.maxX - 12) break;
          ctx.fillStyle =
            tok.kind === 'keyword'
              ? '#C084FC'
              : tok.kind === 'string'
              ? '#86EFAC'
              : tok.kind === 'number'
              ? '#FBBF24'
              : tok.kind === 'comment'
              ? '#64748B'
              : '#E2E8F0';
          ctx.fillText(tok.text, cx, ly);
          cx += ctx.measureText(tok.text).width;
        }
        ctx.restore();
      });
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = theme === 'dark' ? '#334155' : '#1E293B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  // 2. Interactive Live Poll Widget
  if (variant === 'live-poll') {
    const poll = el.pollData || {
      question: el.text || 'Team Poll',
      options: [
        { id: 'o1', label: 'Option A', votes: 2 },
        { id: 'o2', label: 'Option B', votes: 1 },
      ],
    };
    const totalVotes = poll.options.reduce((s, o) => s + (o.votes || 0), 0);
    const rad = 14;

    ctx.save();
    ctx.fillStyle = fill || (theme === 'dark' ? '#131826' : '#FFFFFF');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Header badge + question
    ctx.fillStyle = accentHex;
    ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(poll.closed ? 'POLL CLOSED' : `LIVE POLL · ${totalVotes} VOTES`, b.minX + 16, b.minY + 14);

    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#0F172A';
      ctx.font = `700 14px ${fontName}`;
      ctx.fillText((poll.question || el.text || '').split('\n')[0], b.minX + 16, b.minY + 32, b.width - 32);
    }

    // Option bars
    const startY = b.minY + 62;
    const availH = Math.max(40, b.maxY - startY - 12);
    const rowH = Math.min(44, Math.max(30, availH / Math.max(1, poll.options.length)));

    poll.options.forEach((opt, idx) => {
      const oy = startY + idx * rowH;
      if (oy + 26 > b.maxY) return;
      const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;

      ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.05)' : '#F8FAFC';
      ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.12)' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(b.minX + 14, oy, b.width - 28, rowH - 6, 8);
      ctx.fill();
      ctx.stroke();

      if (pct > 0) {
        ctx.fillStyle = theme === 'dark' ? 'rgba(99,102,241,0.32)' : 'rgba(99,102,241,0.16)';
        const barW = Math.max(8, ((b.width - 28) * pct) / 100);
        ctx.beginPath();
        ctx.roundRect(b.minX + 14, oy, barW, rowH - 6, 8);
        ctx.fill();
      }

      ctx.fillStyle = theme === 'dark' ? '#F1F5F9' : '#0F172A';
      ctx.font = `600 12px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(opt.label, b.minX + 24, oy + (rowH - 6) / 2, b.width - 96);

      ctx.fillStyle = theme === 'dark' ? '#A5B4FC' : '#4338CA';
      ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${opt.votes} (${pct}%)`, b.maxX - 24, oy + (rowH - 6) / 2);
    });

    ctx.restore();
    return true;
  }

  // 3. Project Tracker Widget
  if (variant === 'project-tracker') {
    const tracker = el.trackerData || {
      title: el.text || 'Project Tracker',
      items: [],
    };
    const rad = 14;
    ctx.save();
    ctx.fillStyle = fill || (theme === 'dark' ? '#111827' : '#FFFFFF');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme === 'dark' ? '#34D399' : '#059669';
    ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const doneCount = tracker.items.filter((i) => i.status === 'Done').length;
    ctx.fillText(`TRACKER · ${doneCount}/${tracker.items.length} DONE`, b.minX + 16, b.minY + 13);

    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#0F172A';
      ctx.font = `700 14px ${fontName}`;
      ctx.fillText(tracker.title || 'Project Tracker', b.minX + 16, b.minY + 30, b.width - 32);
    }

    const startY = b.minY + 58;
    const rowH = Math.min(46, Math.max(32, (b.height - 70) / Math.max(1, tracker.items.length)));
    tracker.items.forEach((item, idx) => {
      const ry = startY + idx * rowH;
      if (ry + 24 > b.maxY) return;
      ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.08)' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(b.minX + 14, ry);
      ctx.lineTo(b.maxX - 14, ry);
      ctx.stroke();

      const midY = ry + rowH / 2;
      ctx.fillStyle = theme === 'dark' ? '#E2E8F0' : '#0F172A';
      ctx.font = `600 11.5px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.task, b.minX + 16, midY, b.width - 154);

      ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#64748B';
      ctx.font = `500 10.5px ${fontName}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${item.owner} · ${item.due}`, b.maxX - 96, midY);

      const pillBg =
        item.status === 'Done'
          ? theme === 'dark'
            ? '#064E3B'
            : '#D1FAE5'
          : item.status === 'In Progress'
          ? theme === 'dark'
            ? '#1E1B4B'
            : '#EEF2FF'
          : theme === 'dark'
          ? '#334155'
          : '#F1F5F9';
      const pillFg =
        item.status === 'Done'
          ? theme === 'dark'
            ? '#34D399'
            : '#047857'
          : item.status === 'In Progress'
          ? theme === 'dark'
            ? '#A5B4FC'
            : '#4338CA'
          : theme === 'dark'
          ? '#CBD5E1'
          : '#475569';
      ctx.fillStyle = pillBg;
      ctx.beginPath();
      ctx.roundRect(b.maxX - 88, midY - 10, 74, 20, 6);
      ctx.fill();
      ctx.fillStyle = pillFg;
      ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.status, b.maxX - 51, midY + 0.5);
    });
    ctx.restore();
    return true;
  }

  // 4. Decorative Washi Tape
  if (variant === 'washi-tape') {
    const pattern = el.washiPattern || 'diagonal';
    const teeth = 5;
    const toothW = 7;
    const stepH = b.height / teeth;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY);
    ctx.lineTo(b.maxX, b.minY);
    for (let i = 0; i < teeth; i++) {
      ctx.lineTo(b.maxX - (i % 2 === 0 ? toothW : 0), b.minY + (i + 0.5) * stepH);
      ctx.lineTo(b.maxX, b.minY + (i + 1) * stepH);
    }
    ctx.lineTo(b.minX, b.maxY);
    for (let i = teeth - 1; i >= 0; i--) {
      ctx.lineTo(b.minX + (i % 2 === 0 ? toothW : 0), b.minY + (i + 0.5) * stepH);
      ctx.lineTo(b.minX, b.minY + i * stepH);
    }
    ctx.closePath();
    ctx.clip();

    ctx.globalAlpha = 0.88;
    ctx.fillStyle = fill || '#FDE68A';
    ctx.fillRect(b.minX, b.minY, b.width, b.height);

    ctx.strokeStyle = stroke;
    ctx.fillStyle = stroke;
    ctx.lineWidth = 2;
    if (pattern === 'diagonal') {
      for (let x = b.minX - b.height; x < b.maxX + b.height; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, b.maxY);
        ctx.lineTo(x + b.height, b.minY);
        ctx.stroke();
      }
    } else if (pattern === 'dots') {
      for (let x = b.minX + 12; x < b.maxX - 8; x += 16) {
        for (let y = b.minY + 10; y < b.maxY - 6; y += 16) {
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pattern === 'grid') {
      ctx.lineWidth = 1;
      for (let x = b.minX + 14; x < b.maxX; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, b.minY);
        ctx.lineTo(x, b.maxY);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(b.minX, b.centerY);
      ctx.lineTo(b.maxX, b.centerY);
      ctx.stroke();
    } else {
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let x = b.minX + 18; x < b.maxX - 10; x += 26) {
        ctx.fillText('★', x, b.centerY);
      }
    }
    ctx.restore();
    return true;
  }

  // 5. Face / Team Stamp
  if (variant === 'face-stamp') {
    const r = Math.min(b.width, b.height) / 2;
    ctx.save();
    ctx.fillStyle = el.stampAvatarColor || fill || accentHex;
    ctx.beginPath();
    ctx.arc(b.centerX, b.centerY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme === 'dark' ? '#0F172A' : '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(r * 0.72)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.stampAvatarInitials || 'V', b.centerX, b.centerY + 1);
    ctx.restore();
    return true;
  }

  // 6. Media Card (Audio / Video / GIF)
  if (variant === 'media-card') {
    const rad = 14;
    ctx.save();
    ctx.fillStyle = fill || (theme === 'dark' ? '#0F172A' : '#FFFFFF');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Play circle
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(b.minX + 34, b.centerY, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(b.minX + 29, b.centerY - 7);
    ctx.lineTo(b.minX + 42, b.centerY);
    ctx.lineTo(b.minX + 29, b.centerY + 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentHex;
    ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((el.mediaKind || 'audio').toUpperCase() + ' CLIP', b.minX + 64, b.minY + 18);

    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#0F172A';
      ctx.font = `700 13.5px ${fontName}`;
      ctx.fillText(el.text || 'Media Attachment', b.minX + 64, b.minY + 34, b.width - 80);
    }

    // Audio waveform bars
    const waveBaseY = b.maxY - 24;
    const heights = [6, 12, 9, 15, 7, 13, 10, 16, 8, 12, 6, 11, 14, 7, 10, 13, 8, 6];
    heights.forEach((wh, i) => {
      const wx = b.minX + 64 + i * 11;
      if (wx + 5 > b.maxX - 16) return;
      ctx.fillStyle = i < 7 ? accentHex : theme === 'dark' ? '#334155' : '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(wx, waveBaseY - wh / 2, 4, wh, 2);
      ctx.fill();
    });
    ctx.restore();
    return true;
  }

  // 7. Interactive Timeline / Roadmap Bars Widget
  if (variant === 'timeline-roadmap') {
    const timeline = el.timelineData || {
      title: el.text || 'Product Delivery Roadmap',
      scale: 'Quarters' as const,
      periods: ['Q1 · Align', 'Q2 · Build', 'Q3 · Beta', 'Q4 · Scale'],
      bars: [],
    };
    const rad = 14;
    ctx.save();
    ctx.fillStyle = fill || (theme === 'dark' ? '#111622' : '#FFFFFF');
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.minX, b.minY, b.width, b.height, rad);
    ctx.fill();
    ctx.stroke();

    // Header strip & controls
    ctx.fillStyle = accentHex;
    ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`ROADMAP · ${timeline.scale.toUpperCase()}`, b.minX + 18, b.minY + 13);

    if (!textHidden) {
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#0F172A';
      ctx.font = `700 14.5px ${fontName}`;
      ctx.fillText(timeline.title || 'Product Delivery Roadmap', b.minX + 18, b.minY + 29, b.width - 230);
    }

    // Header interactive button 1: Scale toggle (Quarters / Weeks) -> [b.maxX - 196 .. b.maxX - 110, b.minY + 12 .. b.minY + 38]
    ctx.fillStyle = theme === 'dark' ? '#1E293B' : '#F1F5F9';
    ctx.strokeStyle = theme === 'dark' ? '#334155' : '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(b.maxX - 196, b.minY + 12, 86, 26, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme === 'dark' ? '#E2E8F0' : '#334155';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(timeline.scale === 'Quarters' ? 'Quarters ⇄' : 'Weeks ⇄', b.maxX - 153, b.minY + 25.5);

    // Header interactive button 2: + Milestone -> [b.maxX - 102 .. b.maxX - 14, b.minY + 12 .. b.minY + 38]
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(b.maxX - 102, b.minY + 12, 88, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('+ Milestone', b.maxX - 58, b.minY + 25.5);

    // Period Grid Columns
    const periods = timeline.periods.length > 0 ? timeline.periods : ['Q1', 'Q2', 'Q3', 'Q4'];
    const colCount = periods.length;
    const gridLeft = b.minX + 18;
    const gridRight = b.maxX - 18;
    const gridW = Math.max(80, gridRight - gridLeft);
    const colW = gridW / colCount;
    const headerBandY = b.minY + 54;
    const startY = b.minY + 86;

    ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.04)' : '#F8FAFC';
    ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.10)' : '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(gridLeft, headerBandY, gridW, 26, 6);
    ctx.fill();
    ctx.stroke();

    periods.forEach((pLabel, idx) => {
      const cx = gridLeft + idx * colW;
      if (idx > 0) {
        ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.08)' : '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(cx, headerBandY);
        ctx.lineTo(cx, b.maxY - 12);
        ctx.stroke();
      }
      ctx.fillStyle = theme === 'dark' ? '#94A3B8' : '#475569';
      ctx.font = '700 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pLabel, cx + colW / 2, headerBandY + 13.5, Math.max(24, colW - 8));
    });

    // Milestone / Deliverable Bars
    const rowH = Math.min(50, Math.max(36, (b.maxY - startY - 14) / Math.max(1, timeline.bars.length)));
    timeline.bars.forEach((bar, idx) => {
      const ry = startY + idx * rowH;
      if (ry + 28 > b.maxY) return;
      const barX = gridLeft + bar.startCol * colW + 4;
      const barW = Math.max(54, bar.spanCols * colW - 8);
      const barH = Math.max(28, rowH - 10);
      const barY = ry + 4;

      const statusTint =
        bar.status === 'Shipped'
          ? '#059669'
          : bar.status === 'In Progress'
          ? '#4F46E5'
          : '#D97706';
      const barBg =
        theme === 'dark'
          ? bar.status === 'Shipped'
            ? 'rgba(5,150,105,0.22)'
            : bar.status === 'In Progress'
            ? 'rgba(79,70,229,0.24)'
            : 'rgba(217,119,6,0.22)'
          : bar.status === 'Shipped'
          ? '#ECFDF5'
          : bar.status === 'In Progress'
          ? '#EEF2FF'
          : '#FFFBEB';

      ctx.fillStyle = barBg;
      ctx.strokeStyle = statusTint;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();
      ctx.stroke();

      // Subtle shift chevrons on left/right inside bar
      ctx.fillStyle = statusTint;
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'middle';
      if (bar.startCol > 0) {
        ctx.textAlign = 'left';
        ctx.fillText('‹', barX + 6, barY + barH / 2);
      }
      if (bar.startCol + bar.spanCols < colCount) {
        ctx.textAlign = 'right';
        ctx.fillText('›', barX + barW - 6, barY + barH / 2);
      }

      // Bar Title + Owner
      const leftPad = bar.startCol > 0 ? 18 : 10;
      const rightPad = bar.startCol + bar.spanCols < colCount ? 84 : 74;
      ctx.fillStyle = theme === 'dark' ? '#F8FAFC' : '#0F172A';
      ctx.font = `600 11.5px ${fontName}`;
      ctx.textAlign = 'left';
      ctx.fillText(bar.title, barX + leftPad, barY + barH / 2, Math.max(28, barW - leftPad - rightPad));

      // Status text badge inside bar right
      ctx.fillStyle = statusTint;
      ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      const statusText = `${bar.owner} · ${bar.status}`;
      ctx.fillText(
        statusText,
        barX + barW - (bar.startCol + bar.spanCols < colCount ? 16 : 8),
        barY + barH / 2,
        74
      );
    });

    ctx.restore();
    return true;
  }

  return false;
}
