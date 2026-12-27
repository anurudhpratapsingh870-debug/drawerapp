import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';

const service = createCalqueAppServer({
  appId: 'frame',
  defaultItemType: 'screen',
  extraMcpTools: [
    {
      name: 'frame_add_screen',
      description: 'Add a UI wireframe screen frame to Calque Frame.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          viewport: { type: 'string' },
          summary: { type: 'string' },
        },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const { item } = await ctx.upsertItem({
          itemType: 'screen',
          title,
          summary: typeof args.summary === 'string' ? args.summary : '',
          data: { viewport: typeof args.viewport === 'string' ? args.viewport : 'desktop-1440' },
        });
        return { ok: true, payload: item };
      },
    },
  ],
});

service.start();
