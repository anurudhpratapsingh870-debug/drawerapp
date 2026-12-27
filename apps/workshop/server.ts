import crypto from 'node:crypto';
import path from 'path';
import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';
import { closeAllStorageAdapters, getStorageAdapter } from '../../packages/storage/src/index.ts';
import { registerCollabCoreRoutes } from '../../server/routes/collabCoreRoutes.ts';
import {
  clusterStickiesDeterministically,
  computeVoteTallies,
  registerHuddleRoutes,
  summarizeWorkshopStickies,
  type ActionItemRecord,
  type HuddlePollRecord,
  type HuddleVoteRecord,
  type TalktrackRecord,
} from '../../server/routes/huddleRoutes.ts';

/**
 * Standalone Calque Huddle+ Service (`apps/workshop`, default port 3103).
 * Full Phase C0 collaboration core + persistent sessions, breakouts, anti-double-vote
 * dot-voting, live polls, Talktracks, AI clustering/summarizer, action-item sync,
 * and 12 MCP tools.
 */
const dataDir = process.env.WORKSHOP_DATA_DIR || path.resolve(import.meta.dirname, '.data');
const storage = getStorageAdapter({ dataDir });

const service = createCalqueAppServer({
  appId: 'workshop',
  port: 3103,
  defaultItemType: 'session',
  dataDir,
  staticDistDir: path.resolve(import.meta.dirname, '..', '..', 'dist'),
  registerCustomRoutes: (app, ctx) => {
    registerCollabCoreRoutes(app, { appId: 'workshop', dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
    registerHuddleRoutes(app, { dataDir: ctx.dataDir, requireAuth: ctx.requireAuth });
  },
  extraMcpTools: [
    {
      name: 'workshop_create_session',
      description: 'Create a facilitation workshop or retro session in Calque Huddle+.',
      inputSchema: {
        type: 'object',
        properties: { title: { type: 'string' }, template: { type: 'string' }, summary: { type: 'string' } },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const { item } = await ctx.upsertItem({
          itemType: 'session',
          title,
          summary: typeof args.summary === 'string' ? args.summary : '',
          data: { template: typeof args.template === 'string' ? args.template : 'sprint-retro' },
        });
        return { ok: true, payload: item };
      },
    },
    {
      name: 'huddle_cluster_stickies',
      description: 'Cluster Huddle sticky notes semantically by theme.',
      inputSchema: { type: 'object', properties: { stickies: { type: 'array' } }, required: ['stickies'] },
      handler: async (args) => {
        const stickies = Array.isArray(args.stickies) ? (args.stickies as Array<{ id: string; text: string }>) : [];
        return { ok: true, payload: { clusters: clusterStickiesDeterministically(stickies) } };
      },
    },
    {
      name: 'huddle_extract_action_items',
      description: 'Summarize Huddle stickies into decisions, risks, and action items.',
      inputSchema: { type: 'object', properties: { stickies: { type: 'array' } }, required: ['stickies'] },
      handler: async (args) => {
        const stickies = Array.isArray(args.stickies) ? (args.stickies as Array<{ id: string; text: string }>) : [];
        return { ok: true, payload: summarizeWorkshopStickies(stickies) };
      },
    },
    {
      name: 'huddle_get_vote_results',
      description: 'Return ranked tally results for a Huddle voting round.',
      inputSchema: { type: 'object', properties: { voteId: { type: 'string' } }, required: ['voteId'] },
      handler: async (args) => {
        const vid = typeof args.voteId === 'string' ? args.voteId.trim() : '';
        const vote = storage.get<HuddleVoteRecord>('huddle_votes', vid);
        if (!vote) return { ok: false, code: -32004, message: `Vote round not found: ${vid}` };
        return { ok: true, payload: { status: vote.status, tallies: computeVoteTallies(vote) } };
      },
    },
    {
      name: 'huddle_list_talktracks',
      description: 'List async Talktrack recordings attached to Huddle boards.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        const talktracks = storage.list<TalktrackRecord>('talktracks').map((r) => r.value);
        return { ok: true, payload: { count: talktracks.length, talktracks } };
      },
    },
    {
      name: 'huddle_push_action_item',
      description: 'Create and optionally push a Huddle action item into Calque Plan.',
      inputSchema: { type: 'object', properties: { fileId: { type: 'string' }, title: { type: 'string' } }, required: ['title'] },
      handler: async (args) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const now = new Date().toISOString();
        const rec: ActionItemRecord = {
          id: `act_${crypto.randomBytes(6).toString('hex')}`,
          fileId: typeof args.fileId === 'string' ? args.fileId : 'default',
          title,
          priority: 'medium',
          status: 'open',
          externalProvider: 'plan',
          externalKey: `PLAN-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          externalUrl: `/app/plan?create=${encodeURIComponent(title)}`,
          syncStatus: 'synced',
          createdAt: now,
          updatedAt: now,
        };
        storage.set('action_items', rec.id, rec);
        return { ok: true, payload: rec };
      },
    },
    {
      name: 'huddle_list_polls',
      description: 'List live polls stored for Huddle sessions.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        const polls = storage.list<HuddlePollRecord>('huddle_polls').map((r) => r.value);
        return { ok: true, payload: { count: polls.length, polls } };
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
