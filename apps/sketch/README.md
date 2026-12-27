# Calque Sketch (apps/sketch)

Freehand visual ideation board service.

## Run Independently

```bash
npm run dev:sketch
npm run build:sketch
npm run start:sketch
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/sketch/items`, `GET/PATCH/DELETE /api/sketch/items/:id`
- Cross-app Links: `GET/POST /api/sketch/links`, `DELETE /api/sketch/links/:id`
- Embed Contract: `GET /api/sketch/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app sketch --out ../calque-sketch-repo
```
