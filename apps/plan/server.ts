import { createCalqueAppServer } from '../../packages/service-kit/src/index.ts';

const service = createCalqueAppServer({
  appId: 'plan',
  defaultItemType: 'task',
  extraMcpTools: [
    {
      name: 'plan_create_task',
      description: 'Create a delivery task or milestone inside Calque Plan.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          status: { type: 'string' },
          priority: { type: 'string' },
          summary: { type: 'string' },
          linkedSchemaId: { type: 'string' },
        },
        required: ['title'],
      },
      handler: async (args, ctx) => {
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        if (!title) return { ok: false, code: -32602, message: 'title is required.' };
        const linkedSchemaId = typeof args.linkedSchemaId === 'string' ? args.linkedSchemaId.trim() : '';
        const { item } = await ctx.upsertItem({
          itemType: 'task',
          title,
          status: typeof args.status === 'string' ? args.status : 'todo',
          summary: typeof args.summary === 'string' ? args.summary : '',
          data: { priority: typeof args.priority === 'string' ? args.priority : 'medium', linkedSchemaId },
        });
        if (linkedSchemaId) {
          await ctx.createLink({
            sourceItemId: item.id,
            targetAppId: 'schema',
            targetItemId: linkedSchemaId,
            relation: 'tracks',
            label: 'Tracks architecture item',
          });
        }
        return { ok: true, payload: item };
      },
    },
  ],
});

service.start();
