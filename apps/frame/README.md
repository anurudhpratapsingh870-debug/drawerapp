# Calque Frame (apps/frame)

UI wireframing & interactive prototyping service.

## Run Independently

```bash
npm run dev:frame
npm run build:frame
npm run start:frame
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/frame/items`, `GET/PATCH/DELETE /api/frame/items/:id`
- Cross-app Links: `GET/POST /api/frame/links`, `DELETE /api/frame/links/:id`
- Embed Contract: `GET /api/frame/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app frame --out ../calque-frame-repo
```
