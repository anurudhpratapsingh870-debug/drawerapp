import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';

const service = createCalqueAppServer({
  appId: 'flow',
  defaultItemType: 'workflow',
  extraMcpTools: [
    {
      name: 'flow_add_step',
      description: 'Create or append a workflow step inside Calque Flow.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          trigger: { type: 'string' },
          summary: { type: 'string' },
        },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const { item } = await ctx.upsertItem({
          itemType: 'step',
          title,
          summary: typeof args.summary === 'string' ? args.summary : '',
          data: { trigger: typeof args.trigger === 'string' ? args.trigger : 'manual' },
        });
        return { ok: true, payload: item };
      },
    },
  ],
});

service.start();
