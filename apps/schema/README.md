# Calque Schema — Standalone SaaS Service (`apps/schema`)

Runs **Calque Schema** independently on its own process, port (`3101`), data directory (`SCHEMA_DATA_DIR`), REST API (`/api/schema/*`), and JSON-RPC 2.0 MCP Server (`/api/mcp`).

## Run Independently
```bash
npm run dev:schema
# or production bundle:
npx esbuild apps/schema/server.ts --bundle --platform=node --format=esm --packages=external --outfile=apps/schema/server.js
npm run start:schema
```

## Inter-App Communication
- **Never** import internal files from sibling apps (`apps/*`).
- Share versioned wire contracts from `@calque/contracts`.
- Connect HQ, Deck, Flow, Plan, Atlas, or external services via `@calque/sdk`:
  ```ts
  import { createCalqueClient } from '@calque/sdk';

  const schema = createCalqueClient({ baseUrl: 'http://localhost:3101', token });
  const models = await schema.mcp.callTool('list_models', { kind: 'Service' });
  ```

## Environment Variables
| Variable | Purpose |
| :--- | :--- |
| `PORT` | HTTP listen port (default `3101`) |
| `SCHEMA_DATA_DIR` | Isolated persistence directory (default `.velum-data-schema`) |
| `CALQUE_SESSION_SECRET` | Shared HMAC secret for SSO bearer tokens with Calque HQ |
| `CALQUE_ALLOWED_ORIGIN` | Allowed CORS origin for browser SDK calls (e.g. `http://localhost:3099`) |
| `GITHUB_WEBHOOK_SECRET` | Enables strict HMAC-SHA256 verification on `/api/webhooks/github` |
| `GITHUB_APP_TOKEN` | Enables live PR comment posting back to GitHub |
