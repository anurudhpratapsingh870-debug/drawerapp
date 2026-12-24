---
name: ui-orchestrator
description: Entry point for all UI work. Use to audit, design, build, review or migrate any component, layout or screen.
---
# Pipeline
One unit per run: one component, one layout or one batch of screens.

| Stage | Owner / Subagent | Reads | Produces | Gate |
|---|---|---|---|---|
| 1 Frame & Design | `ux-architect` (planning-only) | `PRODUCT.md`, `DESIGN.md`, `AGENTS.md`, `ui-layouts`, `ui-foundations`, target code | feature inventory, user job, 5-state spec, primary vs secondary CTA plan, desktop (`1440px`) + mobile (`390px`) wireframe | covers every current feature, max 1 primary CTA |
| 2 Build | Implementer (follows `AGENTS.md` & `.agents/rules/ui-craft.md`) | approved spec, `DESIGN.md`, `ui-components`, `ui-writing` | clean UI using `src/components/ui/` & semantic tokens | `npm run lint`, `npm run qa`, all 5 states implemented |
| 3 Visual & Craft Critique | `design-critic` (read-only) | `DESIGN.md`, `.agents/rules/ui-craft.md`, `ui-review`, `ui-writing`, `web-design-guidelines` | scored critique (`>= 90` pass), token/contrast/rhythm audit, `npx impeccable detect` findings | score `>= 90`, zero blockers |
| 4 A11y & Live QA | `qa-verifier` (read-only) | `AGENTS.md`, `ui-accessibility`, `ui-review` | `npm run lint`, `npm run qa`, `break-ui` stress results, `1440px`/`390px` Light+Dark Playwright verification | zero console/network errors, full keyboard nav, zero overflow |
| 5 Approve | Lead / User | before/after evidence & gate outputs | explicit pass or revision items | all gates green |

## Orchestration rules
- Give each subagent the task, file paths, and the previous stage's output.
- `ux-architect` is planning-only; `design-critic` and `qa-verifier` are strictly read-only on product code and never edit source files.
- Implementers fix issues surfaced by `design-critic` or `qa-verifier`, then the critics/verifiers re-check.
- After 2 failed fix rounds, stop and escalate the exact blocker to the caller/user.
- Run implementers in parallel only when file ownership is strictly disjoint. Design tokens and shared primitives in `src/components/ui/` go sequentially before screen migrations.
- Always enforce `AGENTS.md` and `.agents/rules/ui-craft.md` on every `.tsx`, `.jsx`, and `.css` change.

## Extra checks
- Run `npx impeccable detect` and `web-design-guidelines` on changed files during critique/review. Where any external guideline conflicts with `DESIGN.md`, `DESIGN.md` and `AGENTS.md` win.
