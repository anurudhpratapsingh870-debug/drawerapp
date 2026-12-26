import React, { useEffect, useRef, useState } from 'react';
import rough from 'roughjs';
import { ExcalidrawElement, FillStyle, Point } from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds, hitTestElement } from '../utils/excalidrawEngine';
import { computeCanvasHdDpr } from '../utils/workspaceStoreLogic';
import {
  adaptColorForTheme,
  applyResizeToElement,
  getRotatedResizeCursor,
  ResizeHandle,
} from '../utils/excalidrawGeometry';
import {
  IconSelect,
  IconRect,
  IconDiamond,
  IconEllipse,
  IconPen,
  IconComment,
  IconRotateCcw,
  IconSpark,
  IconCheck,
  IconArrowRight,
  IconClose,
  IconLayers,
} from './icons/VelumIcons';
import {
  VelumButton,
  VelumDraftingPlate,
  VelumNibSwatch,
  VelumPaperSurface,
  VELUM_PAPER_OPTIONS,
} from './ui/VelumPrimitives';

interface HeroInteractiveCanvasProps {
  onOpenFullEditor: (mode?: 'default' | 'ai-diagram' | 'wireframe-code') => void;
  theme?: 'light' | 'dark';
  onSketchChange?: (elements: ExcalidrawElement[], isModified: boolean) => void;
}

const STAGE_W = 960;
const STAGE_H = 368;

const HERO_SEED_ELEMENTS: ExcalidrawElement[] = [
  createExcalidrawElement({
    id: 'hero_client',
    type: 'rectangle',
    x: 112,
    y: 118,
    width: 176,
    height: 90,
    text: 'Spatial Canvas\n(Vector + Ink)',
    strokeColor: '#1b43c6',
    backgroundColor: '#e3eaff',
    fillStyle: 'gradient',
  }),
  createExcalidrawElement({
    id: 'hero_arr1',
    type: 'arrow',
    x: 294,
    y: 163,
    width: 86,
    height: 0,
    points: [
      { x: 0, y: 0 },
      { x: 86, y: 0 },
    ],
    strokeColor: '#121417',
    backgroundColor: 'transparent',
  }),
  createExcalidrawElement({
    id: 'hero_router',
    type: 'diamond',
    x: 386,
    y: 100,
    width: 178,
    height: 126,
    text: 'Realtime Sync\n& AI Router',
    strokeColor: '#121417',
    backgroundColor: '#ece7dc',
    fillStyle: 'hachure',
  }),
  createExcalidrawElement({
    id: 'hero_arr2',
    type: 'arrow',
    x: 572,
    y: 138,
    width: 84,
    height: -32,
    points: [
      { x: 0, y: 0 },
      { x: 84, y: -32 },
    ],
    strokeColor: '#0e7750',
    backgroundColor: 'transparent',
  }),
  createExcalidrawElement({
    id: 'hero_ai',
    type: 'rectangle',
    x: 664,
    y: 52,
    width: 176,
    height: 84,
    text: 'AI Synthesis\nText → Diagram',
    strokeColor: '#0e7750',
    backgroundColor: '#d8f1e6',
    fillStyle: 'gradient',
  }),
  createExcalidrawElement({
    id: 'hero_arr3',
    type: 'arrow',
    x: 572,
    y: 188,
    width: 84,
    height: 36,
    points: [
      { x: 0, y: 0 },
      { x: 84, y: 36 },
    ],
    strokeColor: '#b86a12',
    backgroundColor: 'transparent',
  }),
  createExcalidrawElement({
    id: 'hero_cloud',
    type: 'ellipse',
    x: 664,
    y: 184,
    width: 176,
    height: 86,
    text: 'Cloud Snapshots\n(Encrypted Sync)',
    strokeColor: '#b86a12',
    backgroundColor: '#fbeed7',
    fillStyle: 'hachure',
  }),
];

const HERO_SWATCHES = [
  { stroke: '#1b43c6', bg: '#e3eaff', label: 'Prussian Cobalt' },
  { stroke: '#0e7750', bg: '#d8f1e6', label: 'Viridian Pine' },
  { stroke: '#b86a12', bg: '#fbeed7', label: 'Brushed Brass' },
  { stroke: '#121417', bg: '#ece7dc', label: 'Carbon Ink' },
  { stroke: '#d63b22', bg: '#fde5e1', label: 'Vermilion Nib' },
];

export function HeroInteractiveCanvas({
  onOpenFullEditor,
  theme = 'light',
  onSketchChange,
}: HeroInteractiveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elements, setElements] = useState<ExcalidrawElement[]>(HERO_SEED_ELEMENTS);
  const [isModified, setIsModified] = useState(false);
  const [tool, setTool] = useState<'selection' | 'rectangle' | 'diamond' | 'ellipse' | 'freedraw'>('selection');
  const [activeColor, setActiveColor] = useState('#1b43c6');
  const [activeBg, setActiveBg] = useState('#e3eaff');
  const [activeFill, setActiveFill] = useState<FillStyle>('gradient');
  const [activeFontFamily, setActiveFontFamily] = useState<number>(2);
  const [paperSurface, setPaperSurface] = useState<VelumPaperSurface>('vellum');
  const [explodedLayers, setExplodedLayers] = useState<boolean>(false);
  const [cursorTrail, setCursorTrail] = useState<Point[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('hero_client');
  const [hoveredCursor, setHoveredCursor] = useState<string>('default');
  const [dragState, setDragState] = useState<{
    mode: 'idle' | 'drag' | 'resize' | 'draw';
    startPt: Point;
    startClientPt?: Point;
    dragActivated?: boolean;
    origPos?: Point;
    resizeHandle?: Exclude<ResizeHandle, 'rotate'>;
    origElement?: ExcalidrawElement;
    draft?: ExcalidrawElement;
  }>({ mode: 'idle', startPt: { x: 0, y: 0 } });
  const [notesOpen, setNotesOpen] = useState(false);
  const [commentResolved, setCommentResolved] = useState(false);

  const isDark = theme === 'dark';

  useEffect(() => {
    if (!isModified) return;
    onSketchChange?.(elements, true);
  }, [elements, isModified, onSketchChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = computeCanvasHdDpr(window.devicePixelRatio);
    const targetW = Math.round(STAGE_W * dpr);
    const targetH = Math.round(STAGE_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(targetW / STAGE_W, 0, 0, targetH / STAGE_H, 0, 0);

    // Paper surface background
    if (paperSurface === 'blueprint') {
      ctx.fillStyle = isDark ? '#0d1322' : '#f3f6fc';
    } else {
      ctx.fillStyle = isDark ? '#10131a' : '#fbf9f4';
    }
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // Draw authentic paper texture lines
    if (paperSurface === 'vellum') {
      ctx.strokeStyle = isDark ? 'rgba(243,244,248,0.036)' : 'rgba(43,48,58,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 32; gx < STAGE_W; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, STAGE_H);
        ctx.stroke();
      }
      for (let gy = 32; gy < STAGE_H; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(STAGE_W, gy);
        ctx.stroke();
      }
      ctx.fillStyle = isDark ? 'rgba(235,160,71,0.16)' : 'rgba(184,106,18,0.16)';
      for (let gx = 64; gx < STAGE_W; gx += 128) {
        for (let gy = 64; gy < STAGE_H; gy += 128) {
          ctx.fillRect(gx - 2, gy - 0.5, 5, 1);
          ctx.fillRect(gx - 0.5, gy - 2, 1, 5);
        }
      }
    } else if (paperSurface === 'blueprint') {
      ctx.lineWidth = 1;
      for (let gx = 28; gx < STAGE_W; gx += 28) {
        ctx.strokeStyle =
          gx % 112 === 0
            ? isDark
              ? 'rgba(88,130,255,0.16)'
              : 'rgba(27,67,198,0.12)'
            : isDark
            ? 'rgba(88,130,255,0.06)'
            : 'rgba(27,67,198,0.05)';
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, STAGE_H);
        ctx.stroke();
      }
      for (let gy = 28; gy < STAGE_H; gy += 28) {
        ctx.strokeStyle =
          gy % 112 === 0
            ? isDark
              ? 'rgba(88,130,255,0.16)'
              : 'rgba(27,67,198,0.12)'
            : isDark
            ? 'rgba(88,130,255,0.06)'
            : 'rgba(27,67,198,0.05)';
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(STAGE_W, gy);
        ctx.stroke();
      }
    } else if (paperSurface === 'isometric') {
      ctx.strokeStyle = isDark ? 'rgba(125,162,255,0.08)' : 'rgba(27,67,198,0.06)';
      ctx.lineWidth = 1;
      const step = 34;
      for (let offset = -STAGE_H; offset < STAGE_W + STAGE_H; offset += step) {
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset + STAGE_H * 0.577, STAGE_H);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset - STAGE_H * 0.577, STAGE_H);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = isDark ? 'rgba(241,243,246,0.09)' : 'rgba(43,48,58,0.11)';
      for (let gx = 20; gx < STAGE_W; gx += 20) {
        for (let gy = 20; gy < STAGE_H; gy += 20) {
          ctx.fillRect(gx, gy, 1.4, 1.4);
        }
      }
    }

    const rc = rough.canvas(canvas);
    const list = dragState.draft ? [...elements, dragState.draft] : elements;

    // Optional Exploded Blueprint Layer Projection Planes beneath shapes
    if (explodedLayers) {
      ctx.save();
      for (const el of list) {
        if (el.type === 'arrow' || el.type === 'freedraw') continue;
        const b = getNormalizedBounds(el);
        ctx.strokeStyle = isDark ? 'rgba(235,160,71,0.48)' : 'rgba(184,106,18,0.52)';
        ctx.fillStyle = isDark ? 'rgba(235,160,71,0.05)' : 'rgba(184,106,18,0.05)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.fillRect(b.minX + 10, b.minY + 10, b.width, b.height);
        ctx.strokeRect(b.minX + 10, b.minY + 10, b.width, b.height);
        ctx.beginPath();
        ctx.moveTo(b.minX, b.minY);
        ctx.lineTo(b.minX + 10, b.minY + 10);
        ctx.moveTo(b.maxX, b.maxY);
        ctx.lineTo(b.maxX + 10, b.maxY + 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const el of list) {
      const b = getNormalizedBounds(el);
      const stroke = adaptColorForTheme(el.strokeColor, theme, 'stroke');
      const bg =
        el.backgroundColor === 'transparent'
          ? 'transparent'
          : adaptColorForTheme(el.backgroundColor, theme, 'fill');

      if (el.fillStyle === 'gradient' && bg !== 'transparent') {
        ctx.save();
        const grad = ctx.createLinearGradient(b.minX, b.minY, b.maxX, b.maxY);
        grad.addColorStop(0, isDark ? '#161b25' : '#ffffff');
        grad.addColorStop(1, bg);
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (el.type === 'rectangle') {
          ctx.roundRect(b.minX, b.minY, b.width, b.height, 5);
        } else if (el.type === 'ellipse') {
          ctx.ellipse(b.centerX, b.centerY, b.width / 2, b.height / 2, 0, 0, Math.PI * 2);
        } else if (el.type === 'diamond') {
          ctx.moveTo(b.centerX, b.minY);
          ctx.lineTo(b.maxX, b.centerY);
          ctx.lineTo(b.centerX, b.maxY);
          ctx.lineTo(b.minX, b.centerY);
          ctx.closePath();
        }
        ctx.fill();
        ctx.restore();
      }

      const opts = {
        seed: el.seed,
        roughness: 0.9,
        stroke,
        strokeWidth: 1.9,
        fill: el.fillStyle === 'gradient' || bg === 'transparent' ? undefined : bg,
        fillStyle: el.fillStyle === 'gradient' ? 'solid' : el.fillStyle,
        hachureGap: 5,
      };

      if (el.type === 'rectangle') {
        rc.rectangle(b.minX, b.minY, b.width, b.height, opts);
      } else if (el.type === 'ellipse') {
        rc.ellipse(b.centerX, b.centerY, b.width, b.height, opts);
      } else if (el.type === 'diamond') {
        rc.polygon(
          [
            [b.centerX, b.minY],
            [b.maxX, b.centerY],
            [b.centerX, b.maxY],
            [b.minX, b.centerY],
          ],
          opts
        );
      } else if (el.type === 'arrow' && el.points && el.points.length >= 2) {
        const x1 = el.x + el.points[0].x;
        const y1 = el.y + el.points[0].y;
        const x2 = el.x + el.points[1].x;
        const y2 = el.y + el.points[1].y;
        rc.line(x1, y1, x2, y2, opts);
        const angle = Math.atan2(y2 - y1, x2 - x1);
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(x2 - 10 * Math.cos(angle - Math.PI / 6), y2 - 10 * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2 - 10 * Math.cos(angle + Math.PI / 6), y2 - 10 * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
        ctx.restore();
      } else if (el.type === 'freedraw' && el.points && el.points.length > 1) {
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(el.x + el.points[0].x, el.y + el.points[0].y);
        for (let i = 1; i < el.points.length; i++) {
          ctx.lineTo(el.x + el.points[i].x, el.y + el.points[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (el.text) {
        ctx.save();
        const ff = el.fontFamily || 2;
        const fontSpec =
          ff === 4
            ? '600 15px "Playfair Display", Georgia, serif'
            : ff === 5
            ? '700 18px "Caveat", cursive'
            : ff === 6
            ? '700 17px "Dancing Script", cursive'
            : ff === 1
            ? '700 14.5px "Kalam", "Architects Daughter", cursive'
            : ff === 3
            ? '600 13px "IBM Plex Mono", monospace'
            : '600 14px "DM Sans", -apple-system, sans-serif';
        ctx.font = fontSpec;
        ctx.fillStyle = isDark ? '#f1f3f6' : '#121417';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = el.text.split('\n');
        const lh = ff === 5 || ff === 6 ? 20.5 : 19;
        const startY = b.centerY - ((lines.length - 1) * lh) / 2;
        lines.forEach((ln, i) => ctx.fillText(ln, b.centerX, startY + i * lh));
        ctx.restore();
      }

      // Live Architectural Coordinate Badges in Exploded Mode
      if (explodedLayers && el.type !== 'arrow' && el.type !== 'freedraw') {
        ctx.save();
        ctx.font = '600 9.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = isDark ? '#eba047' : '#b86a12';
        ctx.textAlign = 'left';
        ctx.fillText(`X:${Math.round(b.minX)} Y:${Math.round(b.minY)} · ${Math.round(b.width)}×${Math.round(b.height)}`, b.minX, b.minY - 8);
        ctx.restore();
      }

      if (selectedId === el.id) {
        const accent = isDark ? '#5882ff' : '#1b43c6';
        const brass = isDark ? '#eba047' : '#b86a12';
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.35;
        ctx.strokeRect(b.minX - 6, b.minY - 6, b.width + 12, b.height + 12);

        // Signature architectural dimension caliper above selected node
        if (!explodedLayers) {
          ctx.strokeStyle = brass;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(b.minX, b.minY - 14);
          ctx.lineTo(b.maxX, b.minY - 14);
          ctx.moveTo(b.minX, b.minY - 17);
          ctx.lineTo(b.minX, b.minY - 11);
          ctx.moveTo(b.maxX, b.minY - 17);
          ctx.lineTo(b.maxX, b.minY - 11);
          ctx.stroke();
          ctx.font = '600 9px "IBM Plex Mono", monospace';
          ctx.fillStyle = brass;
          ctx.textAlign = 'center';
          ctx.fillText(`${Math.round(b.width)}×${Math.round(b.height)}`, b.centerX, b.minY - 20);
        }

        ctx.fillStyle = brass;
        ctx.strokeStyle = isDark ? '#0c0e12' : '#121417';
        for (const [cx, cy] of [
          [b.minX - 9, b.minY - 9],
          [b.maxX + 3, b.minY - 9],
          [b.minX - 9, b.maxY + 3],
          [b.maxX + 3, b.maxY + 3],
        ]) {
          ctx.fillRect(cx, cy, 6, 6);
          ctx.strokeRect(cx, cy, 6, 6);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }, [dragState.draft, elements, explodedLayers, isDark, paperSurface, selectedId, theme]);

  useEffect(() => {
    const trailCanvas = trailCanvasRef.current;
    if (!trailCanvas) return;
    const dpr = computeCanvasHdDpr(window.devicePixelRatio);
    const targetW = Math.round(STAGE_W * dpr);
    const targetH = Math.round(STAGE_H * dpr);
    if (trailCanvas.width !== targetW || trailCanvas.height !== targetH) {
      trailCanvas.width = targetW;
      trailCanvas.height = targetH;
    }
    const ctx = trailCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);

    if (
      cursorTrail.length <= 1 ||
      document.documentElement.getAttribute('data-cursor-trail') === 'off' ||
      document.documentElement.getAttribute('data-motion-level') === 'reduced'
    ) {
      return;
    }

    ctx.save();
    ctx.setTransform(targetW / STAGE_W, 0, 0, targetH / STAGE_H, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < cursorTrail.length; i++) {
      const ratio = i / cursorTrail.length;
      ctx.beginPath();
      ctx.moveTo(cursorTrail[i - 1].x, cursorTrail[i - 1].y);
      ctx.lineTo(cursorTrail[i].x, cursorTrail[i].y);
      ctx.strokeStyle = isDark
        ? `rgba(88, 130, 255, ${ratio * 0.55})`
        : `rgba(27, 67, 198, ${ratio * 0.45})`;
      ctx.lineWidth = 1.2 + ratio * 3.2;
      ctx.stroke();
    }
    const head = cursorTrail[cursorTrail.length - 1];
    ctx.beginPath();
    ctx.arc(head.x, head.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#5882ff' : '#1b43c6';
    ctx.fill();
    ctx.restore();
  }, [cursorTrail, isDark]);

  const getLocalPt = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * STAGE_W,
      y: ((e.clientY - rect.top) / rect.height) * STAGE_H,
    };
  };

  const hitTestHeroCornerHandle = (
    el: ExcalidrawElement,
    pt: Point
  ): 'nw' | 'ne' | 'se' | 'sw' | null => {
    const b = getNormalizedBounds(el);
    const corners: Array<['nw' | 'ne' | 'se' | 'sw', number, number]> = [
      ['nw', b.minX - 6, b.minY - 6],
      ['ne', b.maxX + 6, b.minY - 6],
      ['se', b.maxX + 6, b.maxY + 6],
      ['sw', b.minX - 6, b.maxY + 6],
    ];
    for (const [key, cx, cy] of corners) {
      if (Math.hypot(pt.x - cx, pt.y - cy) <= 10) return key;
    }
    return null;
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getLocalPt(e);
    if (tool === 'selection') {
      const selectedEl = selectedId ? elements.find((el) => el.id === selectedId) : null;
      if (selectedEl) {
        const corner = hitTestHeroCornerHandle(selectedEl, pt);
        if (corner) {
          setDragState({
            mode: 'resize',
            startPt: pt,
            startClientPt: { x: e.clientX, y: e.clientY },
            dragActivated: false,
            resizeHandle: corner,
            origElement: { ...selectedEl },
          });
          return;
        }
      }
      const hit = [...elements].reverse().find((el) => hitTestElement(el, pt, 8));
      if (hit) {
        if (e.altKey) {
          const cloned = createExcalidrawElement({
            ...hit,
            id: `hero_clone_${Date.now()}`,
          });
          setElements((prev) => [...prev, cloned]);
          setSelectedId(cloned.id);
          setIsModified(true);
          setDragState({
            mode: 'drag',
            startPt: pt,
            startClientPt: { x: e.clientX, y: e.clientY },
            dragActivated: true,
            origPos: { x: cloned.x, y: cloned.y },
          });
          return;
        }
        setSelectedId(hit.id);
        setDragState({
          mode: 'drag',
          startPt: pt,
          startClientPt: { x: e.clientX, y: e.clientY },
          dragActivated: false,
          origPos: { x: hit.x, y: hit.y },
        });
      } else {
        setSelectedId(null);
      }
      return;
    }

    const draft = createExcalidrawElement({
      type: tool,
      x: pt.x,
      y: pt.y,
      width: 2,
      height: 2,
      strokeColor: activeColor,
      backgroundColor: tool === 'freedraw' ? 'transparent' : activeBg,
      fillStyle: activeFill,
      points: tool === 'freedraw' ? [{ x: 0, y: 0 }] : undefined,
      text: tool === 'freedraw' ? '' : 'New Node',
    });
    setDragState({ mode: 'draw', startPt: pt, draft });
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getLocalPt(e);
    setCursorTrail((prev) => [...prev.slice(-13), pt]);
    if (dragState.mode === 'idle') {
      if (tool !== 'selection') {
        setHoveredCursor('crosshair');
      } else {
        const selectedEl = selectedId ? elements.find((el) => el.id === selectedId) : null;
        const corner = selectedEl ? hitTestHeroCornerHandle(selectedEl, pt) : null;
        if (corner && selectedEl) {
          setHoveredCursor(getRotatedResizeCursor(corner, selectedEl.angle || 0));
        } else if (elements.some((el) => hitTestElement(el, pt, 8))) {
          setHoveredCursor('move');
        } else {
          setHoveredCursor('default');
        }
      }
      return;
    }
    if (dragState.mode === 'drag' && selectedId && dragState.origPos) {
      if (!dragState.dragActivated) {
        const distPx = dragState.startClientPt
          ? Math.hypot(e.clientX - dragState.startClientPt.x, e.clientY - dragState.startClientPt.y)
          : 99;
        if (distPx < 4) return;
        setDragState((prev) => ({ ...prev, dragActivated: true }));
      }
      let dx = pt.x - dragState.startPt.x;
      let dy = pt.y - dragState.startPt.y;
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      setElements((prev) =>
        prev.map((el) =>
          el.id === selectedId ? { ...el, x: dragState.origPos!.x + dx, y: dragState.origPos!.y + dy } : el
        )
      );
      setIsModified(true);
    } else if (dragState.mode === 'resize' && dragState.origElement && dragState.resizeHandle) {
      const dx = pt.x - dragState.startPt.x;
      const dy = pt.y - dragState.startPt.y;
      if (Math.hypot(dx, dy) <= 0.5) return;
      const resized = applyResizeToElement(
        dragState.origElement,
        dragState.resizeHandle,
        dx,
        dy,
        e.shiftKey
      );
      setElements((prev) => prev.map((el) => (el.id === resized.id ? resized : el)));
      setIsModified(true);
    } else if (dragState.mode === 'draw' && dragState.draft) {
      if (dragState.draft.type === 'freedraw') {
        const rel = { x: pt.x - dragState.draft.x, y: pt.y - dragState.draft.y };
        setDragState({
          ...dragState,
          draft: { ...dragState.draft, points: [...(dragState.draft.points || []), rel] },
        });
      } else {
        let w = pt.x - dragState.startPt.x;
        let h = pt.y - dragState.startPt.y;
        if (e.shiftKey) {
          const side = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * side;
          h = Math.sign(h || 1) * side;
        }
        setDragState({
          ...dragState,
          draft: {
            ...dragState.draft,
            width: w,
            height: h,
          },
        });
      }
    }
  };

  const handleUp = () => {
    setCursorTrail([]);
    if (dragState.mode === 'draw' && dragState.draft) {
      const b = getNormalizedBounds(dragState.draft);
      const finalized: ExcalidrawElement =
        dragState.draft.type === 'freedraw'
          ? dragState.draft
          : {
              ...dragState.draft,
              x: b.minX,
              y: b.minY,
              width: Math.max(82, b.width),
              height: Math.max(48, b.height),
            };
      setElements((prev) => [...prev, finalized]);
      setSelectedId(finalized.id);
      setIsModified(true);
      if (finalized.type !== 'freedraw') setTool('selection');
    }
    setDragState({ mode: 'idle', startPt: { x: 0, y: 0 } });
  };

  const applyStyle = (patch: Partial<ExcalidrawElement>) => {
    setIsModified(true);
    if (!selectedId) {
      setElements((prev) => prev.map((el) => ({ ...el, ...patch })));
      return;
    }
    setElements((prev) => prev.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)));
  };

  return (
    <div
      data-hero-modified={isModified ? 'true' : 'false'}
      className="relative rounded-[12px] border border-[var(--velum-border)]/75 bg-[var(--velum-surface)] shadow-[var(--velum-plate-shadow)] overflow-hidden text-left"
    >
      {/* Tactile Drafting Instrument Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-4 py-2.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]">
        {/* Tactile Instrument Rail */}
        <div className="velum-instrument-rail inline-flex items-center gap-0.5 p-0.5 overflow-x-auto max-w-full">
          {(
            [
              { id: 'selection', icon: <IconSelect size={14} filled={tool === 'selection'} />, label: 'Select & Drag' },
              { id: 'rectangle', icon: <IconRect size={14} filled={tool === 'rectangle'} />, label: 'Draw Rectangle' },
              { id: 'diamond', icon: <IconDiamond size={14} filled={tool === 'diamond'} />, label: 'Draw Diamond' },
              { id: 'ellipse', icon: <IconEllipse size={14} filled={tool === 'ellipse'} />, label: 'Draw Ellipse' },
              { id: 'freedraw', icon: <IconPen size={14} />, label: 'Freehand Ink' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-active={tool === t.id ? 'true' : 'false'}
              title={t.label}
              aria-label={t.label}
              onClick={() => setTool(t.id)}
              className={`velum-instrument-btn min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center shrink-0 cursor-pointer ${
                tool === t.id
                  ? 'font-semibold text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
              }`}
            >
              {t.icon}
            </button>
          ))}

          <div className="w-px h-5 bg-[var(--velum-border)] mx-1 shrink-0" />

          <button
            type="button"
            data-active={explodedLayers ? 'true' : 'false'}
            aria-pressed={explodedLayers}
            onClick={() => setExplodedLayers((v) => !v)}
            title="Toggle exploded layer projection & coordinate calipers"
            className={`velum-instrument-btn min-h-[44px] min-w-[44px] px-3 rounded-[8px] inline-flex items-center justify-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-wider shrink-0 cursor-pointer ${
              explodedLayers
                ? 'text-[var(--velum-accent)] font-semibold'
                : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            <IconLayers size={13} />
            <span className="hidden md:inline">Explode</span>
          </button>

          <button
            type="button"
            title="Reset demo canvas"
            aria-label="Reset demo canvas"
            onClick={() => {
              setElements(HERO_SEED_ELEMENTS);
              setSelectedId('hero_client');
              setIsModified(false);
              setExplodedLayers(false);
              onSketchChange?.(HERO_SEED_ELEMENTS, false);
            }}
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center shrink-0 text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
          >
            <IconRotateCcw size={14} />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden xl:inline font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[var(--velum-ink-muted)] pr-1">
            {isModified ? 'Modified · Carries to Studio' : 'Live Vector Stage'}
          </span>
          <VelumButton variant="subtle" size="sm" className="!min-h-[44px]" onClick={() => onOpenFullEditor('ai-diagram')}>
            <IconSpark size={13} />
            <span className="hidden sm:inline">AI Synthesis</span>
            <span className="sm:hidden">AI</span>
          </VelumButton>
          <VelumButton variant="primary" size="sm" className="!min-h-[44px]" onClick={() => onOpenFullEditor('default')}>
            Full Studio
            <IconArrowRight size={13} />
          </VelumButton>
        </div>
      </div>

      {/* Subtle Drafting Canvas Stage */}
      <div className="relative bg-[var(--velum-canvas-bg)]">
        <div
          aria-hidden="true"
          className="velum-drafting-ruler h-1.5 w-full border-b border-[var(--velum-border)]/70 bg-[var(--velum-surface-muted)]/35 opacity-60"
        />

        <div className="relative">
          <canvas
            ref={canvasRef}
            data-testid="hero-stage-canvas"
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerLeave={handleUp}
            className="w-full h-auto max-h-[322px] touch-none block"
            style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}`, cursor: hoveredCursor }}
          />
          <canvas
            ref={trailCanvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full max-h-[322px]"
            style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}` }}
          />
        </div>

        {/* Top-Right Compact Review Note Trigger & Popover */}
        <div className="absolute top-3 right-3 z-10 flex flex-col items-end">
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className={`min-h-[44px] min-w-[44px] px-3.5 rounded-[8px] border text-[11px] font-mono-tabular font-semibold inline-flex items-center justify-center gap-1.5 shadow-[var(--velum-shadow-sm)] transition-colors cursor-pointer ${
              notesOpen
                ? 'bg-[var(--velum-accent-soft)] border-[var(--velum-accent)] text-[var(--velum-accent)]'
                : 'bg-[var(--velum-surface)]/95 border-[var(--velum-border-strong)] text-[var(--velum-ink)] hover:border-[var(--velum-accent)]'
            }`}
          >
            <IconComment size={13} className="text-[var(--velum-accent)]" />
            <span>2 NOTES</span>
          </button>

          {notesOpen && (
            <div className="mt-2 w-72 rounded-[16px] velum-glass-surface p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[var(--velum-ink)]">
                  Review Threads
                </span>
                <button
                  type="button"
                  onClick={() => setNotesOpen(false)}
                  aria-label="Close review notes"
                  className="min-w-[44px] min-h-[44px] -mr-2 -my-2 flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                >
                  <IconClose size={14} />
                </button>
              </div>
              <div className="pt-2 border-t border-[var(--velum-border)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--velum-ink)]">Sarah Chen</span>
                  <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">2m ago</span>
                </div>
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
                  Bind the AI Router directly to Cloud Snapshots so rearranging nodes keeps connectors anchored.
                </p>
                <button
                  type="button"
                  onClick={() => setCommentResolved((v) => !v)}
                  className={`inline-flex items-center gap-1 min-h-[44px] text-[11px] font-semibold px-3 py-1 rounded-[6px] transition-colors cursor-pointer ${
                    commentResolved
                      ? 'bg-[var(--velum-pine)]/15 text-[var(--velum-pine)]'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)]'
                  }`}
                >
                  <IconCheck size={11} />
                  {commentResolved ? 'Resolved' : 'Mark resolved'}
                </button>
              </div>
              <div className="pt-2 border-t border-[var(--velum-border)] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--velum-ink)]">Alex Rivera</span>
                  <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">Just now</span>
                </div>
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
                  Converted Frame 1 &amp; 2 into our Q3 architecture slide deck.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Docked Instrument Rail: Pigment Ink Wells + Paper Switcher + Fill + Script */}
      <div className="hidden sm:flex items-center justify-between flex-wrap gap-2.5 px-4 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px]">
        {/* Architectural Circular Pigment Ink Wells */}
        <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Pigment ink wells">
          {HERO_SWATCHES.map((sw) => (
            <VelumNibSwatch
              key={sw.stroke}
              color={sw.stroke}
              label={sw.label}
              active={activeColor === sw.stroke}
              size="sm"
              touchSize="comfortable"
              onClick={() => {
                setActiveColor(sw.stroke);
                setActiveBg(sw.bg);
                applyStyle({ strokeColor: sw.stroke, backgroundColor: sw.bg });
              }}
            />
          ))}
        </div>

        {/* Paper Texture Switcher */}
        <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Stage paper texture">
          {VELUM_PAPER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-active={paperSurface === opt.id ? 'true' : 'false'}
              onClick={() => setPaperSurface(opt.id)}
              title={opt.label}
              className={`velum-instrument-btn min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] font-mono-tabular text-[11px] uppercase tracking-wider transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center ${
                paperSurface === opt.id
                  ? 'font-semibold text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {opt.shortLabel}
            </button>
          ))}
        </div>

        {/* Fill Treatment */}
        <div className="hidden md:flex items-center gap-1 shrink-0">
          {(['gradient', 'hachure', 'solid'] as FillStyle[]).map((fs) => (
            <button
              key={fs}
              type="button"
              data-active={activeFill === fs ? 'true' : 'false'}
              onClick={() => {
                setActiveFill(fs);
                applyStyle({ fillStyle: fs });
              }}
              className={`velum-instrument-btn min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] capitalize transition-colors cursor-pointer inline-flex items-center justify-center ${
                activeFill === fs
                  ? 'text-[var(--velum-accent)] font-semibold'
                  : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {fs}
            </button>
          ))}
        </div>

        {/* Typeface Pairing */}
        <div className="hidden lg:flex items-center gap-1 shrink-0">
          {(
            [
              { id: 2, label: 'Sans', font: "'DM Sans', sans-serif" },
              { id: 4, label: 'Serif', font: "'Playfair Display', serif" },
              { id: 5, label: 'Script', font: "'Caveat', cursive" },
            ] as const
          ).map((scr) => (
            <button
              key={scr.id}
              type="button"
              data-active={activeFontFamily === scr.id ? 'true' : 'false'}
              onClick={() => {
                setActiveFontFamily(scr.id);
                setIsModified(true);
                setElements((prev) => prev.map((el) => ({ ...el, fontFamily: scr.id })));
              }}
              style={{ fontFamily: scr.font }}
              className={`velum-instrument-btn min-h-[44px] min-w-[44px] px-2.5 rounded-[6px] transition-colors cursor-pointer inline-flex items-center justify-center ${
                activeFontFamily === scr.id
                  ? 'text-[var(--velum-accent)] font-semibold'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {scr.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
