import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Express, RequestHandler } from 'express';
import { safeAtomicWriteFile } from '../../src/utils/serverAtomicWrite.ts';
import {
  compileBpmnToXml,
  parseBpmnDsl,
} from '../../src/utils/bpmnDslEngine.ts';
import {
  convertDslToFreeformDiagram,
  formatAnyDiagram,
  parseAnyDiagram,
  renderDiagramToSvg,
  type CanonicalDiagramType,
} from '../../src/utils/dslFacade.ts';
import {
  validateFreeformDiagramJson,
  type FreeformDiagram,
} from '../../src/utils/freeformDiagramEngine.ts';
import {
  ICON_PACKS,
  sanitizeCustomSvg,
  searchIcons,
  type CustomTeamIcon,
  type IconPackId,
} from '../../src/utils/iconCatalogEngine.ts';

export interface Phase2DiagramRoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
}

const VALID_CANONICAL_TYPES = new Set<CanonicalDiagramType>([
  'freeform-diagram',
  'cloud-architecture-diagram',
  'flowchart-diagram',
  'entity-relationship-diagram',
  'sequence-diagram',
  'bpmn-diagram',
]);

function safeAsync(fn: RequestHandler): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function registerPhase2DiagramRoutes(app: Express, deps: Phase2DiagramRoutesDeps): void {
  const { dataDir, requireAuth } = deps;
  const customIconsFile = path.join(dataDir, 'custom-icons.json');

  async function readCustomIcons(): Promise<CustomTeamIcon[]> {
    try {
      const raw = await fs.readFile(customIconsFile, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CustomTeamIcon[]) : [];
    } catch {
      return [];
    }
  }

  async function writeCustomIcons(items: CustomTeamIcon[]): Promise<void> {
    await safeAtomicWriteFile(customIconsFile, JSON.stringify(items, null, 2), 0o600);
  }

  // POST /api/diagrams/parse — Unified 5-grammar DSL + Freeform validator/parser
  app.post('/api/diagrams/parse', requireAuth('read'), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 120_000) : '';
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const explicitType =
      typeof req.body?.diagramType === 'string' && VALID_CANONICAL_TYPES.has(req.body.diagramType as CanonicalDiagramType)
        ? (req.body.diagramType as CanonicalDiagramType)
        : undefined;
    const result = parseAnyDiagram(code, explicitType);
    res.json({
      ok: result.ok,
      diagramType: result.diagramType,
      title: result.title || null,
      diagnostics: result.diagnostics,
      stats: {
        nodes: result.nodeCount,
        edges: result.edgeCount,
        groups: result.groupCount,
      },
    });
  }));

  // POST /api/diagrams/format — Deterministic formatter for DSL & Freeform JSON
  app.post('/api/diagrams/format', requireAuth('read'), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 120_000) : '';
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'Diagram source "code" is required.' });
      return;
    }
    const explicitType =
      typeof req.body?.diagramType === 'string' && VALID_CANONICAL_TYPES.has(req.body.diagramType as CanonicalDiagramType)
        ? (req.body.diagramType as CanonicalDiagramType)
        : undefined;
    res.json({ ok: true, formatted: formatAnyDiagram(code, explicitType) });
  }));

  // POST /api/diagrams/convert-freeform — Converts Architecture/Flowchart DSL to Freeform JSON
  app.post('/api/diagrams/convert-freeform', requireAuth('read'), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 120_000) : '';
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'DSL "code" is required.' });
      return;
    }
    const freeform = convertDslToFreeformDiagram(code);
    const validated = validateFreeformDiagramJson(freeform);
    res.json({
      ok: validated.ok,
      freeform: validated.diagram,
      issues: validated.issues,
    });
  }));

  // POST /api/diagrams/export-bpmn — Compiles bpmn-diagram DSL to BPMN 2.0 XML + DI
  app.post('/api/diagrams/export-bpmn', requireAuth('read'), safeAsync(async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 120_000) : '';
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: 'BPMN DSL "code" is required.' });
      return;
    }
    const parsed = parseBpmnDsl(code);
    const xml = compileBpmnToXml(parsed);
    if (req.body?.returnAs === 'file') {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="diagram.bpmn"');
      res.send(xml);
      return;
    }
    res.json({ ok: true, xml, diagnostics: parsed.diagnostics });
  }));

  // POST /api/render/elements — Non-AI deterministic render (DSL or Freeform -> SVG + stats)
  app.post('/api/render/elements', requireAuth('read-write'), safeAsync(async (req, res) => {
    const diagramType = String(req.body?.diagramType || '').trim() as CanonicalDiagramType;
    if (!VALID_CANONICAL_TYPES.has(diagramType)) {
      res.status(400).json({
        ok: false,
        error: `Valid diagramType is required (${Array.from(VALID_CANONICAL_TYPES).join(', ')}).`,
      });
      return;
    }
    const theme = req.body?.theme === 'dark' ? 'dark' : 'light';
    const background = req.body?.background !== false;

    if (diagramType === 'freeform-diagram') {
      const payload = req.body?.freeformElements
        ? { title: typeof req.body?.title === 'string' ? req.body.title : undefined, elements: req.body.freeformElements }
        : req.body?.freeformJson;
      const checked = validateFreeformDiagramJson(payload);
      if (!checked.ok || !checked.diagram) {
        res.status(400).json({ ok: false, error: 'Invalid freeform diagram payload.', issues: checked.issues });
        return;
      }
      const svg = renderDiagramToSvg('freeform-diagram', {
        freeformDiagram: checked.diagram as FreeformDiagram,
        theme,
        background,
      });
      if (req.body?.returnImageAsFile) {
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        res.send(svg);
        return;
      }
      res.json({
        ok: true,
        diagramType,
        svg,
        elementCount: checked.diagram.elements.length,
        warnings: checked.issues.filter((i) => i.severity === 'warning'),
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 120_000) : '';
    if (!code.trim()) {
      res.status(400).json({ ok: false, error: `"code" is required for ${diagramType}.` });
      return;
    }
    const parsed = parseAnyDiagram(code, diagramType);
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: 'Diagram DSL contains syntax errors.', diagnostics: parsed.diagnostics });
      return;
    }
    const svg = renderDiagramToSvg(diagramType, { code, theme, background });
    if (req.body?.returnImageAsFile) {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.send(svg);
      return;
    }
    res.json({
      ok: true,
      diagramType,
      svg,
      stats: { nodes: parsed.nodeCount, edges: parsed.edgeCount, groups: parsed.groupCount },
      diagnostics: parsed.diagnostics,
    });
  }));

  // ---------------------------------------------------------------------------
  // Icon Catalog & Sanitized Custom Team SVG Icons (/api/icons)
  // ---------------------------------------------------------------------------
  app.get('/api/icons', requireAuth('read'), safeAsync(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const packParam = typeof req.query.pack === 'string' ? req.query.pack.trim().toLowerCase() : '';
    const pack = (ICON_PACKS as readonly string[]).includes(packParam)
      ? (packParam as IconPackId)
      : undefined;
    const customIcons = await readCustomIcons();
    const results = searchIcons(q, pack, customIcons);
    res.json({
      ok: true,
      packs: ICON_PACKS,
      builtin: results.builtin,
      custom: results.custom,
    });
  }));

  app.post('/api/icons', requireAuth('read-write'), safeAsync(async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-').slice(0, 48) : '';
    const rawSvg = typeof req.body?.svg === 'string' ? req.body.svg : '';
    if (!name) {
      res.status(400).json({ ok: false, error: 'Icon name is required.' });
      return;
    }
    const sanitized = sanitizeCustomSvg(rawSvg);
    if (!sanitized.ok) {
      res.status(400).json({ ok: false, error: sanitized.error });
      return;
    }
    const existing = await readCustomIcons();
    const icon: CustomTeamIcon = {
      id: `icon_${crypto.randomBytes(5).toString('hex')}`,
      name,
      svgSanitized: sanitized.svg,
      createdAt: new Date().toISOString(),
    };
    const next = [icon, ...existing.filter((c) => c.name !== name)].slice(0, 200);
    await writeCustomIcons(next);
    res.status(201).json({ ok: true, icon });
  }));

  app.delete('/api/icons/:iconId', requireAuth('read-write'), safeAsync(async (req, res) => {
    const iconId = String(req.params.iconId || '');
    const existing = await readCustomIcons();
    const next = existing.filter((c) => c.id !== iconId);
    if (next.length === existing.length) {
      res.status(404).json({ ok: false, error: 'Custom icon not found.' });
      return;
    }
    await writeCustomIcons(next);
    res.json({ ok: true, deletedIconId: iconId });
  }));
}
