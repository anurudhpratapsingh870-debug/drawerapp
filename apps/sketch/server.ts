import crypto from 'node:crypto';
import path from 'node:path';
import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';
import { closeAllStorageAdapters, getStorageAdapter } from '../../packages/storage/src/index.ts';
import { cleanSafeKey } from '../../packages/storage/src/collabStore.ts';
import { computeCanvasBounds, type CanvasElementRef } from '../../packages/canvas-engine/src/index.ts';
import { registerCollabCoreRoutes } from '../../server/routes/collabCoreRoutes.ts';
import {
  convertElementsToSchemaDsl,
  registerTraceRoutes,
  renderTraceElementsToSvg,
  type TraceLibraryRecord,
} from '../../server/routes/traceRoutes.ts';

/**
 * Standalone Calque Trace+ Service (`apps/sketch`, default port 3102).
 * Includes full Phase C0 collaboration core (versions, collections, share passes,
 * comments, media, `/api/ready`), reusable libraries, Sketch -> React/Schema DSL,
 * PNG/SVG export, and 12 MCP tools (7 standard + 5 Trace+ tools).
 */
const dataDir = process.env.SKETCH_DATA_DIR || path.resolve(import.meta.dirname, '.data');
const storage = getStorageAdapter({ dataDir });

const service = createCalqueAppServer({
  appId: 'sketch',
  port: 3102,
  defaultItemType: 'board',
  dataDir,
  staticDistDir: path.resolve(import.meta.dirname, '..', '..', 'dist'),
  registerCustomRoutes: (app, ctx) => {
    registerCollabCoreRoutes(app, { appId: 'sketch', dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
    registerTraceRoutes(app, { dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
  },
  extraMcpTools: [
    {
      name: 'sketch_create_board',
      description: 'Create a freehand sketch board inside Calque Trace+.',
      inputSchema: {
        type: 'object',
        properties: { title: { type: 'string' }, summary: { type: 'string' }, elements: { type: 'array' } },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const elements = Array.isArray(args.elements) ? (args.elements as CanvasElementRef[]) : [];
        const { item } = await ctx.upsertItem({
          itemType: 'board',
          title,
          summary: typeof args.summary === 'string' ? args.summary : '',
          data: { elementCount: elements.length, bounds: computeCanvasBounds(elements) },
        });
        return { ok: true, payload: item };
      },
    },
    {
      name: 'sketch_list_libraries',
      description: 'List personal, team, and public reusable Trace+ shape libraries.',
      inputSchema: { type: 'object', properties: { scope: { type: 'string' } } },
      handler: async (args) => {
        const scope = typeof args.scope === 'string' ? args.scope.trim() : '';
        const libraries = storage
          .list<TraceLibraryRecord>('trace_libraries')
          .map((r) => r.value)
          .filter((l) => (!scope ? true : l.scope === scope));
        return { ok: true, payload: { count: libraries.length, libraries } };
      },
    },
    {
      name: 'sketch_save_library',
      description: 'Save a reusable shape or wireframe library in Trace+.',
      inputSchema: {
        type: 'object',
        properties: { name: { type: 'string' }, scope: { type: 'string' }, description: { type: 'string' }, items: { type: 'array' } },
        required: ['name'],
      },
      handler: async (args) => {
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        if (!name) return { ok: false, code: -32602, message: 'name is required.' };
        const now = new Date().toISOString();
        const rec: TraceLibraryRecord = {
          id: `lib_${crypto.randomBytes(6).toString('hex')}`,
          scope: args.scope === 'team' || args.scope === 'public' ? args.scope : 'personal',
          name,
          description: typeof args.description === 'string' ? args.description : '',
          items: Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [],
          installsCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        storage.set('trace_libraries', rec.id, rec);
        return { ok: true, payload: rec };
      },
    },
    {
      name: 'sketch_list_versions',
      description: 'List immutable version checkpoints for a Trace+ board.',
      inputSchema: { type: 'object', properties: { fileId: { type: 'string' } }, required: ['fileId'] },
      handler: async (args) => {
        const fileId = cleanSafeKey(typeof args.fileId === 'string' ? args.fileId : '');
        if (!fileId) return { ok: false, code: -32602, message: 'fileId is required.' };
        const list = storage.get<Array<Record<string, unknown>>>('board_versions', fileId) || [];
        return { ok: true, payload: list.map(({ elements: _e, ...meta }) => meta) };
      },
    },
    {
      name: 'sketch_export_board',
      description: 'Render Trace+ board elements into SVG.',
      inputSchema: { type: 'object', properties: { elements: { type: 'array' }, theme: { type: 'string' } }, required: ['elements'] },
      handler: async (args) => {
        const elements = Array.isArray(args.elements) ? (args.elements as Array<Record<string, unknown>>) : [];
        return { ok: true, payload: { svg: renderTraceElementsToSvg(elements, args.theme === 'dark' ? 'dark' : 'light') } };
      },
    },
    {
      name: 'sketch_to_schema_dsl',
      description: 'Convert Trace+ elements into Calque Schema architecture DSL.',
      inputSchema: { type: 'object', properties: { title: { type: 'string' }, elements: { type: 'array' } }, required: ['elements'] },
      handler: async (args) => {
        const elements = Array.isArray(args.elements) ? (args.elements as Array<Record<string, unknown>>) : [];
        return { ok: true, payload: { dsl: convertElementsToSchemaDsl(typeof args.title === 'string' ? args.title : 'Trace', elements) } };
      },
    },
  ],
});

const server = service.start();
const shutdown = () => {
  server.close(() => { closeAllStorageAdapters(); process.exit(0); });
  setTimeout(() => { closeAllStorageAdapters(); process.exit(0); }, 5000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
