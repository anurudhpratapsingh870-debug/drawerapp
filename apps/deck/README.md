# Calque Deck (apps/deck)

Interactive presentations with live embedded Schema diagrams.

## Run Independently

```bash
npm run dev:deck
npm run build:deck
npm run start:deck
```

## Endpoints
- Health: `GET /api/health`
- Auth (SSO token): `POST /api/auth/guest`
- REST CRUD: `GET/POST /api/deck/items`, `GET/PATCH/DELETE /api/deck/items/:id`
- Cross-app Links: `GET/POST /api/deck/links`, `DELETE /api/deck/links/:id`
- Embed Contract: `GET /api/deck/embed/:id`
- MCP Server (JSON-RPC 2.0): `GET/POST /api/mcp`

## Split Into Its Own Git Repo
```bash
node scripts/export-app-repo.mjs --app deck --out ../calque-deck-repo
```
