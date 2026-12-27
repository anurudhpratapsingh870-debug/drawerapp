# Calque Hq (apps/hq)

Unified gateway, SSO issuer, federated search & MCP router.

## Run Independently

```bash
npm run dev:hq
npm run build:hq
npm run start:hq
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/hq/items`, `GET/PATCH/DELETE /api/hq/items/:id`
- Cross-app Links: `GET/POST /api/hq/links`, `DELETE /api/hq/links/:id`
- Embed Contract: `GET /api/hq/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app hq --out ../calque-hq-repo
```
