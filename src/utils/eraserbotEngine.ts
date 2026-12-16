/**
 * Eraserbot CI Integration & Git Sync Engine
 *
 * Simulates Eraserbot GitHub App and CLI sync:
 * - Parsing and injecting diagram blocks in Markdown files (<!-- eraser-diagram:... -->)
 * - Serialization and parsing of .eraserdiagram files
 * - Git PR and commit diff generation for CI workflows
 */

import type { SceneDocument, ExcalidrawElement } from '../types/excalidraw.ts';

export interface EmbeddedDiagramBlock {
  diagramId: string;
  type: string;
  title: string;
  code: string;
  rawBlock: string;
  lineStart: number;
  lineEnd: number;
}

export interface EraserdiagramFile {
  version: number;
  diagramId: string;
  title: string;
  type: string;
  code: string;
  elements?: ExcalidrawElement[];
  metadata: {
    theme?: string;
    updatedAt: string;
    author?: string;
    branch?: string;
  };
}

export interface GitSyncCommitPayload {
  branch: string;
  commitMessage: string;
  author: string;
  timestamp: string;
  filesChanged: Array<{
    path: string;
    action: 'created' | 'modified' | 'deleted';
    additions: number;
    deletions: number;
  }>;
  diagramStats: {
    syncedCount: number;
    driftDetected: boolean;
  };
}

const DIAGRAM_BLOCK_REGEX =
  /<!--\s*eraser-diagram:([a-zA-Z0-9_-]+)(?:\s+type="([^"]+)")?(?:\s+title="([^"]+)")?\s*-->([\s\S]*?)<!--\s*end-eraser-diagram\s*-->/g;

/**
 * Parses markdown text to extract all embedded Eraser/Calque diagram blocks
 */
export function parseMarkdownWithDiagrams(markdown: string): EmbeddedDiagramBlock[] {
  const blocks: EmbeddedDiagramBlock[] = [];
  const lines = markdown.split('\n');

  let match: RegExpExecArray | null;
  const regex = new RegExp(DIAGRAM_BLOCK_REGEX);

  while ((match = regex.exec(markdown)) !== null) {
    const rawBlock = match[0];
    const diagramId = match[1];
    const type = match[2] || 'architecture';
    const title = match[3] || 'Diagram';
    const code = (match[4] || '').trim();

    // Compute line numbers
    const beforeText = markdown.slice(0, match.index);
    const lineStart = beforeText.split('\n').length;
    const blockLineCount = rawBlock.split('\n').length;
    const lineEnd = lineStart + blockLineCount - 1;

    blocks.push({
      diagramId,
      type,
      title,
      code,
      rawBlock,
      lineStart,
      lineEnd,
    });
  }

  return blocks;
}

/**
 * Injects or updates an embedded diagram block in markdown
 */
export function injectDiagramIntoMarkdown(
  markdown: string,
  diagramId: string,
  diagramCode: string,
  options?: { type?: string; title?: string; previewUrl?: string }
): string {
  const type = options?.type || 'architecture';
  const title = options?.title || 'System Diagram';
  const previewComment = options?.previewUrl
    ? `\n![${title}](${options.previewUrl})\n`
    : '';

  const blockText = `<!-- eraser-diagram:${diagramId} type="${type}" title="${title}" -->\n${diagramCode.trim()}${previewComment}\n<!-- end-eraser-diagram -->`;

  const existingBlockRegex = new RegExp(
    `<!--\\s*eraser-diagram:${diagramId}[\\s\\S]*?<!--\\s*end-eraser-diagram\\s*-->`,
    'g'
  );

  if (existingBlockRegex.test(markdown)) {
    return markdown.replace(existingBlockRegex, blockText);
  }

  // If not found, append to end with clean spacing
  return markdown.trimEnd() + '\n\n' + blockText + '\n';
}

/**
 * Exports a SceneDocument into a standard .eraserdiagram JSON file format
 */
export function exportToEraserdiagramFile(
  scene: SceneDocument,
  options?: { branch?: string; author?: string }
): string {
  const activeElements = (scene.elements || []).filter((e) => !e.isDeleted);
  const codeLines: string[] = [];

  // Generate lightweight diagram DSL code from elements
  for (const el of activeElements) {
    if (el.type !== 'arrow' && el.type !== 'line') {
      const label = el.c4Title || el.text || el.name || el.shapeVariant || el.id;
      codeLines.push(`node "${label}" [id="${el.id}"]`);
    } else if (el.startBinding && el.endBinding) {
      codeLines.push(`[${el.startBinding.elementId}] > [${el.endBinding.elementId}]`);
    }
  }

  const payload: EraserdiagramFile = {
    version: 1,
    diagramId: scene.id,
    title: scene.title || 'Untitled Diagram',
    type: (scene as any).appType || 'sketch',
    code: codeLines.join('\n') || '// Empty diagram',
    elements: activeElements,
    metadata: {
      theme: scene.appState?.theme || 'light',
      updatedAt: new Date().toISOString(),
      author: options?.author || 'Calque Eraserbot',
      branch: options?.branch || 'main',
    },
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Validates and parses a .eraserdiagram JSON string
 */
export function validateEraserdiagramFormat(fileContent: string): {
  valid: boolean;
  errors: string[];
  parsed?: EraserdiagramFile;
} {
  try {
    const parsed = JSON.parse(fileContent);
    const errors: string[] = [];

    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, errors: ['File content must be a JSON object.'] };
    }
    if (typeof parsed.version !== 'number') {
      errors.push('Missing or invalid "version" number.');
    }
    if (!parsed.diagramId || typeof parsed.diagramId !== 'string') {
      errors.push('Missing or invalid "diagramId".');
    }
    if (!parsed.title || typeof parsed.title !== 'string') {
      errors.push('Missing or invalid "title".');
    }
    if (typeof parsed.code !== 'string') {
      errors.push('Missing or invalid "code" string.');
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return { valid: true, errors: [], parsed };
  } catch (err: any) {
    return { valid: false, errors: [`JSON Parse Error: ${err.message}`] };
  }
}

/**
 * Imports a .eraserdiagram file into a new or updated SceneDocument
 */
export function importFromEraserdiagramFile(fileContent: string): SceneDocument {
  const res = validateEraserdiagramFormat(fileContent);
  if (!res.valid || !res.parsed) {
    throw new Error(`Invalid .eraserdiagram file: ${res.errors.join(' ')}`);
  }

  const p = res.parsed;
  return {
    id: p.diagramId.startsWith('scene_') ? p.diagramId : `scene_${p.diagramId}`,
    title: p.title,
    folderId: 'folder_root',
    tags: ['eraserbot', 'git-sync'],
    isFavorite: false,
    author: p.metadata.author || 'Calque Eraserbot',
    collaboratorsCount: 1,
    comments: [],
    elements: p.elements || [],
    appState: {
      viewBackgroundColor: '#ffffff',
      theme: (p.metadata.theme as any) || 'light',
      zoom: 1,
      scrollX: 0,
      scrollY: 0,
      gridSize: 20,
      zenModeEnabled: false,
      viewModeEnabled: false,
      roughBowing: 1,
      hachureGap: 4,
    },
    updatedAt: p.metadata.updatedAt || 'Just now',
  };
}

/**
 * Generates an Eraserbot Git PR / Commit simulation payload
 */
export function generateEraserbotPRPayload(
  scene: SceneDocument,
  branch = 'feature/architecture-diagram-sync',
  commitMessage = 'docs(diagram): sync architecture diagram via Calque Eraserbot'
): GitSyncCommitPayload {
  const fileName = `${(scene.title || 'diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.eraserdiagram`;
  const markdownName = `docs/architecture/${(scene.title || 'architecture').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;

  const elementCount = (scene.elements || []).filter((e) => !e.isDeleted).length;

  return {
    branch,
    commitMessage,
    author: 'calque-eraserbot[bot] <eraserbot@users.noreply.github.com>',
    timestamp: new Date().toISOString(),
    filesChanged: [
      {
        path: fileName,
        action: 'modified',
        additions: Math.max(12, elementCount * 2),
        deletions: 4,
      },
      {
        path: markdownName,
        action: 'modified',
        additions: 18,
        deletions: 2,
      },
    ],
    diagramStats: {
      syncedCount: elementCount,
      driftDetected: false,
    },
  };
}
