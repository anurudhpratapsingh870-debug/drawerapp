# Calque Schema — Deployment & Operations Guide

Two container targets ship from this repository (both pinned to **Node 24** for built-in `node:sqlite` and `@resvg/resvg-js` PNG export):

## 1. Standalone Single-Container Self-Host (`SQLite WAL + AES-256-GCM`)

```bash
docker compose -f docker-compose.schema.yml up --build
```

- Serves `apps/schema/server.js` on port `3101`.
- Persists SQLite WAL database (`calque.db`) and encrypted vault on `/data` (`SCHEMA_DATA_DIR=/data`).
- Probes: `GET /api/health` and `GET /api/ready`.
- Clean `SIGTERM` shutdown checkpoints SQLite before exit.

## 2. Full Multi-Replica Platform (`Postgres 16 + Redis 7 + MinIO S3`)

```bash
docker compose up --build
```

- Serves `server.js` on port `3000`.
- Set `CALQUE_ENCRYPTION_KEY` to a shared 32-byte base64 key before running multiple replicas.

## Environment & OAuth Secrets

| Category | Variable(s) | Notes |
| --- | --- | --- |
| **Security & Storage** | `CALQUE_ENCRYPTION_KEY`, `APP_URL`, `DATA_DIR` / `SCHEMA_DATA_DIR` | Required in container production |
| **AI Generation** | `GEMINI_API_KEY` | Optional; unconfigured AI routes return honest `503 AI_NOT_CONFIGURED` |
| **GitHub + Eraserbot** | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_APP_TOKEN` | Callback: `${APP_URL}/auth/callback/github` · Webhook: `/api/webhooks/github/eraserbot` |
| **Notion** | `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET` | Callback: `${APP_URL}/auth/callback/notion` |
| **Confluence** | `CONFLUENCE_CLIENT_ID`, `CONFLUENCE_CLIENT_SECRET` | Callback: `${APP_URL}/auth/callback/confluence` |
| **HA Scaling** | `DATABASE_URL`, `REDIS_URL`, `S3_ENDPOINT`, `S3_BUCKET` | Multi-replica Postgres / Redis / S3 |
| **Mail / Billing / RTC** | `RESEND_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `TURN_URLS` | Optional enterprise integrations |
