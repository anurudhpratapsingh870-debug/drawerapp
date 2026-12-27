import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';

const service = createCalqueAppServer({
  appId: 'atlas',
  defaultItemType: 'page',
  extraMcpTools: [
    {
      name: 'atlas_create_page',
      description: 'Create a connected knowledge base wiki page inside Calque Atlas.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          markdown: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
        },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const markdown = typeof args.markdown === 'string' ? args.markdown : '';
        const { item } = await ctx.upsertItem({
          itemType: 'page',
          title,
          summary: markdown.slice(0, 200),
          tags: Array.isArray(args.tags) ? (args.tags as string[]) : [],
          data: { markdown },
        });
        return { ok: true, payload: item };
      },
    },
  ],
});

service.start();
