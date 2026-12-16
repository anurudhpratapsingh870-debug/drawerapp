# Velum Studio — Competitive Feature Audit & Workshop Phased Roadmap

> Saved repository reference combining the 18-category competitive audit against FigJam, Miro, Mural, Lucidspark, Whimsical, Microsoft Whiteboard, and Canva Whiteboards with the 5-phase implementation roadmap for **Velum Workshop** (App #2).

## Audit Summary (Baseline Pre-Phase 1)
- **Total Checklist Items Audited:** 229 across 18 categories
- **Verified Complete:** 83 (36.2%)
- **Partially Implemented:** 77 (33.6%)
- **UI Only / Non-Functional:** 3 (1.3%) — SAML/OIDC SSO, SCIM 2.0 endpoint, Data Retention purge
- **Mocked / Hardcoded:** 5 (2.2%) — Workshop AI Shorten/Tone & Translate stubs, DNS domain verification, Plan tier toggle, Hardcoded default Bearer API token
- **Missing / Cloud / External Dependencies:** 58 (25.3%)
- **Not Applicable (Native Binaries):** 2 (0.9%)

## Velum Workshop 5-Phase Upgrade Roadmap
- **Phase 1 (Active):** Real Gemini Workshop AI (`gemini-4-hydrogen` structured generation + API/UI contract fix), Countdown + Stopwatch with laps, Random Idea Picker & Breakout Group Generator (+ canvas section spawner), Bidirectional Sticky Notes ↔ Rich Table conversion, Section Hide/Reveal Curtain + Facilitator Super-Lock, Empathy Map 4-quadrant widget & Icebreaker prompts.
- **Phase 2:** Interactive Drag-Snap Kanban columns (WIP limits), Interactive Timeline/Roadmap bars, Planning Poker / RICE estimator, Dynamic Tables & paste-to-table, Rich Text H1–H3 headings & `@mention` autocomplete.
- **Phase 3:** Multi-room Breakout Boards, Real-Time Comment Sync over `/ws/collab` + reactions + notification inbox, Summon All & Take-the-Lead facilitator handoff, Huddle live captions + TURN relay + async Talktrack walkthroughs.
- **Phase 4:** Yjs CRDT sync + persistent WS rooms, Firebase Admin ID-token auth on all Express routes & WS, enforced 2FA/scopes, real DNS TXT verification, event-driven HMAC webhooks, Cloud Object Storage, R-tree spatial indexing, `WhiteboardEditor` modularization.
- **Phase 5:** Two-way Jira/Linear/GitHub OAuth sync, Slack/Teams/Google Workspace connectors, compressed `.drawio` & Miro/Lucid/Jamboard import, JPG export & Print tiling, Canvas ARIA DOM mirror & `aria-live` accessibility, automated Playwright E2E + observability.
