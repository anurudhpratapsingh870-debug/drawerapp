# Calque Atlas (apps/atlas)

Connected engineering knowledge base & wiki.

## Run Independently

```bash
npm run dev:atlas
npm run build:atlas
npm run start:atlas
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/atlas/items`, `GET/PATCH/DELETE /api/atlas/items/:id`
- Cross-app Links: `GET/POST /api/atlas/links`, `DELETE /api/atlas/links/:id`
- Embed Contract: `GET /api/atlas/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app atlas --out ../calque-atlas-repo
```
