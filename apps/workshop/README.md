# Calque Workshop (apps/workshop)

Collaborative facilitation & retrospective boards.

## Run Independently

```bash
npm run dev:workshop
npm run build:workshop
npm run start:workshop
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/workshop/items`, `GET/PATCH/DELETE /api/workshop/items/:id`
- Cross-app Links: `GET/POST /api/workshop/links`, `DELETE /api/workshop/links/:id`
- Embed Contract: `GET /api/workshop/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app workshop --out ../calque-workshop-repo
```
