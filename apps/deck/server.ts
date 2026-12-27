import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';

const service = createCalqueAppServer({
  appId: 'deck',
  defaultItemType: 'slide',
  extraMcpTools: [
    {
      name: 'deck_create_slide',
      description: 'Create a presentation slide optionally embedding a live Schema diagram.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          schemaFileId: { type: 'string' },
          layout: { type: 'string' },
        },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const schemaFileId = typeof args.schemaFileId === 'string' ? args.schemaFileId.trim() : '';
        const { item } = await ctx.upsertItem({
          itemType: 'slide',
          title,
          summary: typeof args.summary === 'string' ? args.summary : '',
          data: { layout: typeof args.layout === 'string' ? args.layout : 'diagram-split', schemaFileId },
        });
        if (schemaFileId) {
          await ctx.createLink({
            sourceItemId: item.id,
            targetAppId: 'schema',
            targetItemId: schemaFileId,
            relation: 'embeds',
            label: 'Embedded live diagram',
          });
        }
        return { ok: true, payload: item };
      },
    },
  ],
});

service.start();
