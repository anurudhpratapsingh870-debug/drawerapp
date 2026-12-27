# Calque Plan (apps/plan)

Roadmaps, tasks, and cross-app delivery boards.

## Run Independently

```bash
npm run dev:plan
npm run build:plan
npm run start:plan
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/plan/items`, `GET/PATCH/DELETE /api/plan/items/:id`
- Cross-app Links: `GET/POST /api/plan/links`, `DELETE /api/plan/links/:id`
- Embed Contract: `GET /api/plan/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app plan --out ../calque-plan-repo
```
