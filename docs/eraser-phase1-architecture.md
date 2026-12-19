# Eraser Parity — Phase 1 Architecture & Data Contract

This document maps the Phase 1 foundation directly onto this repository's active stack (**React 19 + Vite + Express + Yjs WebSockets + Firebase Auth/Firestore + hardened atomic local JSON persistence**), preserving all 8 live studios and keeping port 3000 stable.

## 1. Adapted Directory Structure

```text
/
├── server.ts                         # Express entry, auth/RBAC middleware, collab & deck-live WS
├── server/
│   └── routes/
│       ├── phase1ApiRoutes.ts        # /api/me, /api/teams, /api/folders, /api/files, diagrams
│       ├── studioAiRoutes.ts         # Bearer-auth secured /api/ai/* routes
│       └── deckLiveRoutes.ts         # /api/deck-live, /api/deck-analytics, /api/deck-rooms
├── src/
│   ├── components/                   # 8 studios (Sketch, Workshop, Architect, Plan, Frame, Flow, Atlas, Deck)
│   ├── services/
│   │   ├── clientAuth.ts             # Firebase ID token + HMAC guest Bearer token wrapper
│   │   └── cloudWorkspaceService.ts  # Firestore sync layer
│   └── utils/
│       ├── eraserPhase1Core.ts       # Pure Phase 1 domain types, 2-level folders, archive-first, pagination, quotas
│       ├── eraserPhase1Core.test.ts  # Unit tests (node:test)
│       ├── themePreference.ts        # Independent per-user light / dark / system resolution
│       ├── architectDslEngine.ts     # Existing DSL parsers & generators
│       ├── workspaceGovernanceEngine.ts
│       ├── serverGovernanceStore.ts  # Orgs/teams/members/API tokens/webhooks/2FA/audit logs
│       ├── serverAuth.ts             # Firebase Admin + HMAC session + scoped API token verification
│       ├── serverAtomicWrite.ts      # Atomic temp+rename writes with 0600 permissions
│       └── mcpSuiteEngine.ts         # Existing /api/mcp tool engine
├── docs/
│   └── eraser-phase1-architecture.md
├── firebase-blueprint.json           # Live Firestore schema
├── firestore.rules                   # Deployed Firestore security rules
├── scripts/qa.mjs                    # Automated QA gate (rules lint, tsc, tests, build, live smoke)
└── .env.example                      # Zero-secret environment contract
```

## 2. Live Entity Schema (Firestore + Atomic Local Store)

| Domain | Storage Collection / File | Key Fields & Constraints |
|---|---|---|
| User Profiles | `/users/{userId}` + `user-profiles.json` | `uid`, `displayName`, `email`, `authProvider`, `themeMode` (`light \| dark \| system`, independent per user) |
| Organizations & Teams | `/workspaces/{workspaceId}` + `governance.json` + `team-settings.json` | `id`, `name`, `organization`, `defaultDiagramFormat` (`freeform \| code`), `allowedEmailDomain`, `autoJoinEnabled`, `plan` |
| Team Members & RBAC | `/workspaces/{workspaceId}/members/{memberId}` + `governance.json` | Mapped canonically to `admin \| member \| guest` |
| Folders | `/workspaces/{workspaceId}/folders/{folderId}` + `workspace-state.json` | `id`, `name`, `parentId`, **enforced max 2-level nesting** (root = 0, child = 1), cycle prevention |
| Files (Canvas & Map) | `/workspaces/{workspaceId}/scenes/{sceneId}` + `workspace-state.json` | `id`, `title`, `type` (`canvas \| map`), `folderId`, `isPrivate`, `isArchived`, `archivedAt`, `linkAccess` (6 modes), `documentMarkdown`, `diagrams[]` |
| File Diagrams | Embedded in `scenes[].diagrams[]` | `id`, `fileId`, `title`, `diagramType`, `dslCode`, `freeformJson`, `layoutOverrides`, `updatedAt` |
| Versions & Comments | `versions/`, `comments/` subcollections | Point-in-time snapshots + pinned threads |
| API Tokens & Audit Logs | `governance.json` (SHA-256 hashed tokens) | Scoped `read \| read-write \| admin`, immutable audit trail |

## 3. Phase 1 REST API Surface (All Bearer-Authenticated)

- `GET /api/me`, `PATCH /api/me` — Independent per-user profile & `themeMode` (`light | dark | system`)
- `GET /api/teams`, `PATCH /api/teams/:teamId` — Teams, org wrapper, `defaultDiagramFormat`, domain auto-join settings, active plan limits
- `GET/POST/GET:id/PUT:id/DELETE:id /api/folders` — Strict 2-level nesting validation & safe root promotion on delete
- `GET/POST/GET:id/PUT:id/DELETE:id /api/files` — Cursor pagination (`limit` 1–500, default 100), filtering (`folderId`, `author`, `type`, `includeArchived`), sort (`createdAt|-createdAt|updatedAt|-updatedAt`), 6 `linkAccess` modes, **archive-before-delete (`409` on permanent delete of non-archived file)**, plan active-file quotas (`402` on free tier > 3)
- `GET/POST/GET:id/PUT:id/DELETE:id /api/files/:fileId/diagrams` — Diagram CRUD inside files

## 4. Phased Roadmap Alignment

- **Phase 1 (Complete):** Domain core, tests, `.env.example`, REST APIs (`/api/me`, `/api/teams`, `/api/folders`, `/api/files`, `/api/files/:fileId/diagrams`), 2-level folders, archive-before-delete, 6 `linkAccess` modes, per-user theme mode.
- **Next Phases (2–8):** Build incrementally on existing modules (`architectDslEngine.ts`, `interopExportEngine.ts`, `mcpSuiteEngine.ts`, `eraserbotEngine.ts`, `studioAiRoutes.ts`) without breaking live studios.
