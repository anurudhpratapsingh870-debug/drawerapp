import type { CommentThread, ExcalidrawElement, SceneDocument } from '../types/excalidraw';
import { serializeToExcalidrawJSON } from '../utils/excalidrawEngine';
import {
  exportElementsToDrawioXml,
  exportElementsToMermaid,
} from '../utils/interopExportEngine';
import {
  exportVotingResultsToCsv,
  exportWorkshopFacilitationMarkdown,
} from '../utils/workshopFacilitationEngine';

function triggerFileDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function renderSvgToPngBlob(svg: string, scale: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    const widthMatch = svg.match(/width="([\d.]+)"/);
    const heightMatch = svg.match(/height="([\d.]+)"/);
    const w = Math.max(120, Math.round(Number(widthMatch?.[1] || 960)));
    const h = Math.max(120, Math.round(Number(heightMatch?.[1] || 640)));
    const img = new Image();
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = Math.min(8192, Math.round(w * scale));
      off.height = Math.min(8192, Math.round(h * scale));
      const ctx = off.getContext('2d');
      if (ctx) {
        ctx.scale(off.width / w, off.height / h);
        ctx.drawImage(img, 0, 0, w, h);
      }
      URL.revokeObjectURL(url);
      off.toBlob((blob) => resolve(blob), 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function slugTitle(title: string | undefined, fallback: string): string {
  return (title || fallback).replace(/\s+/g, '_').toLowerCase();
}

export function exportCanvasExcalidrawJson(scene: SceneDocument): void {
  const json = serializeToExcalidrawJSON(scene.elements, scene.appState);
  triggerFileDownload(`${slugTitle(scene.title, 'calque-canvas')}.excalidraw`, json, 'application/json');
}

export function exportCanvasDrawioXml(elements: ExcalidrawElement[], title: string): void {
  const xml = exportElementsToDrawioXml(elements, title);
  triggerFileDownload(`${slugTitle(title, 'velum-diagram')}.drawio`, xml, 'application/xml;charset=utf-8');
}

export function exportCanvasMermaidFile(elements: ExcalidrawElement[], title: string): string {
  const { code, diagramType } = exportElementsToMermaid(elements, 'LR');
  triggerFileDownload(`${slugTitle(title, 'velum-diagram')}.mmd`, code, 'text/plain;charset=utf-8');
  return diagramType;
}

export function exportWorkshopVotingCsvFile(
  elements: ExcalidrawElement[],
  title: string,
  prompt: string | undefined,
  options: { blindMode?: boolean; myVotesByElement?: Record<string, number> }
): void {
  const csv = exportVotingResultsToCsv(elements, prompt || 'Workshop Voting', {
    blindMode: Boolean(options.blindMode),
    myVotesByElement: options.myVotesByElement || {},
  });
  triggerFileDownload(`${slugTitle(title, 'workshop')}-voting-matrix.csv`, csv, 'text/csv;charset=utf-8');
}

export function exportWorkshopReportMdFile(
  elements: ExcalidrawElement[],
  options: {
    boardTitle: string;
    votingPrompt?: string;
    blindMode?: boolean;
    myVotesByElement?: Record<string, number>;
    comments: CommentThread[];
  }
): string {
  const md = exportWorkshopFacilitationMarkdown(elements, {
    boardTitle: options.boardTitle,
    votingPrompt: options.votingPrompt || 'Workshop Voting',
    blindMode: Boolean(options.blindMode),
    myVotesByElement: options.myVotesByElement || {},
    comments: options.comments,
  });
  triggerFileDownload(
    `${slugTitle(options.boardTitle, 'workshop')}-facilitation-report.md`,
    md,
    'text/markdown;charset=utf-8'
  );
  return md;
}
