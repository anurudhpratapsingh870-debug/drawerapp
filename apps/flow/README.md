# Calque Flow (apps/flow)

Workflow & SOP process mapping service.

## Run Independently

```bash
npm run dev:flow
npm run build:flow
npm run start:flow
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/flow/items`, `GET/PATCH/DELETE /api/flow/items/:id`
- Cross-app Links: `GET/POST /api/flow/links`, `DELETE /api/flow/links/:id`
- Embed Contract: `GET /api/flow/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app flow --out ../calque-flow-repo
```
