# Calque (`velumpro`) Engineering & UI Governance (`AGENTS.md`)

> Always-on workspace rules for every agent, subagent, and contributor working on Calque.

## 1. Before Writing Any UI Code
1. Read `PRODUCT.md`, `DESIGN.md`, and `.agents/rules/ui-craft.md`.
2. For any UI task, follow `.agents/skills/ui-orchestrator/SKILL.md` (`ux-architect` -> build -> `design-critic` -> `qa-verifier`).
3. Check `src/components/ui/` and `src/components/` before creating any new component.
4. **Never**:
   - Create a second version of an existing component or duplicate `Cmd+K` / modal / select / toast primitives.
   - Hard-code hex colors, ad-hoc shadows, or arbitrary spacing in `.tsx` UI chrome; use semantic tokens from `DESIGN.md`.
   - Remove an existing feature or alter underlying business logic during a UI quality pass.
   - Invent fake metrics, fake teammates, or placeholder testimonials in product screens.
   - Say "done" without passing every check in the **Completion Gate** below (including live screenshots at `1440px` and `390px`).

### Skill & Spec Precedence
When guidance disagrees: **`DESIGN.md`** and **`AGENTS.md`** win, then **`.agents/rules/ui-craft.md`**, then **`ui-*` skills**, then external skills (`frontend-design` is for marketing pages and taste checks, not overriding product tokens; `web-design-guidelines` runs during review).

---

## 2. Mandatory 5 UI States (Every Async & Interactive View / Component)
Every list, detail page, inspector drawer, AI panel, integration panel, and modal flow must cleanly render all 5 states:
1. **Populated** — Vault-backed or server-backed data, aligned left edges, right-aligned numeric columns with `tabular-nums`, and explicit truncation (`min-w-0 truncate`).
2. **Matched Skeleton Loading** — Layout-matched skeleton (`Skeleton`, `SkeletonCardGrid`, `SkeletonTableRows`, or `.oc-skel-bar`) matching exact card/row geometry. Zero blank flashes or standalone unstyled spinners.
3. **Helpful Empty State** — Plain-language title + explanation + **1-click primary CTA** (`EmptyState` primitive) to create, reset filters, or connect.
4. **Recoverable Error State** — `role="alert"` (`ErrorState` primitive) showing a clear, specific failure cause and a working **Retry** action. Never swallow errors silently (`.catch(() => {})`).
5. **Optimistic / Pending Feedback** — Disabled/loading control state (`aria-busy="true"`), optimistic update, and non-blocking confirmation via `CalqueToast` (`useCalqueToast` / `emitCalqueToast`) or `StudioSyncIndicator`.

---

## 3. Progressive Disclosure & Layout Restraint
- **Maximum 1 primary CTA** per header or view (`Button variant="primary"`). Shell utility buttons (such as `topbar-new-file-btn` in `AppWorkspaceShell.tsx`) must remain `secondary` so they never compete with the active view's primary CTA.
- **Tuck secondary & destructive actions away**: place them in `...` `DropdownMenu`s, row hover/focus-within actions, slide-over `Drawer`s, or the global `Cmd+K` Command Palette.
- **No nested cards inside cards inside cards**: separate content first with spacing (`16px` / `24px`), second with a `1px` hairline divider (`var(--velum-border)`), and third with a single L1 surface card.
- **Zero horizontal overflow**: keep tables inside `overflow-x-auto` containers and long titles inside `min-w-0 truncate` flex children across `1440px` desktop and `390px` mobile.

---

## 4. Accessibility, Keyboard Navigation & Motion
- **Full Keyboard Access**:
  - `Tab` / `Shift+Tab` reaches every interactive control in logical DOM order.
  - `Enter` / `Space` activates buttons and list items; `ArrowUp` / `ArrowDown` / `Home` / `End` navigates menus, `Select` options, and Command Palette results.
  - `Escape` closes the topmost dialog, drawer, popover, or menu and restores focus to its trigger.
  - `Cmd+K` / `Ctrl+K` opens the Command Palette.
- **Visible Focus Ring**: Every interactive control must show a crisp `2px` `focus-visible` ring (`var(--velum-accent-ring)` / `var(--velum-accent-brand)`). Never suppress `:focus-visible` without a visible replacement.
- **Form Accessibility**: Wrap inputs with `Field` (explicit `<label htmlFor>` or `aria-label`), link hints/errors via `aria-describedby`, and set `aria-invalid="true"` on validation errors.
- **Numeric Precision**: Apply `tabular-nums` on all numeric table cells, counts, timestamps, percentages, pricing, and zoom indicators.
- **Motion Discipline**: Interactive transitions must stay `< 300ms` (`100ms–250ms`) using `ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`), strictly honoring `@media (prefers-reduced-motion: reduce)`.

---

## 5. Preserved Regression Invariants (`src/utils/wave1..5Regressions.test.ts`)
Any refactor to shared primitives, shells, or studios **must preserve** the source-scan and DOM invariants verified by `src/utils/wave1Regressions.test.ts` through `wave5Regressions.test.ts`:
- `VelumSelect.tsx`: `aria-label={triggerAriaLabel}` and `visibleValueLabel`.
- `StudioSyncIndicator.tsx`: `role="status"` without `aria-live=`.
- `StudioSegmentedControl.tsx`: `role="tab"` and `aria-selected={active}` without `aria-pressed=`.
- `ArchitectWorkbenchShell.tsx` & `WhiteboardEditor.tsx`: `data-testid="architect-left-sidebar"` (`absolute lg:static`), `data-testid="workshop-header-room-compact-popover"`, responsive `Share`/`Present` spans, and `'#111216'`.
- `SketchDesignShell.tsx`, `FrameStudioApp.tsx`, `DeckModalsAndPanels.tsx`, `WorkspaceDashboard.tsx`, `WorkspaceTeamPlanView.tsx`, `TemplateStudioView.tsx`, `DeckPublicRoutes.tsx`, `InteractiveEmbedViewer.tsx`, `App.tsx`, and `src/index.css` (`@media (prefers-reduced-motion: reduce)` with `animation-duration: 0.01ms !important`).
- `.schema-eraser-studio` scoping in `src/styles/schema-eraser.css` must remain isolated and intact.

---

## 6. Completion Gate (Mandatory Before Reporting "Done")
1. **`npm run lint`** (`tsc --noEmit`) exits `0`.
2. **`npm run qa`** (with `QA_SKIP_LIVE=1` offline + live server smoke check against `/api/health`) passes all tests and bundle budgets (`<= 3 MiB` per asset).
3. **`npx impeccable detect`** passes cleanly on all modified UI files.
4. **Live Browser QA (`1440px` desktop + `390px` mobile, Light + Dark)** confirms:
   - Zero clipped/overlapping elements and `scrollWidth <= innerWidth`.
   - All 5 UI states verified in the running app.
   - Full keyboard tabbing, `Escape` dismissal, and `Cmd+K` navigation.
   - Zero `console.error`, uncaught `pageerror`, or unexpected HTTP `5xx` network failures.

---

## 7. Permanent Feature Workflow (Step 6)
All new product features and UI changes follow the 4-command standing loop:
1. **`/grill-me`** — Interrogate the user job, edge cases, failure modes, and all 5 UI states before designing anything.
2. **`/plan`** — Invoke `ux-architect` with `PRODUCT.md` and `DESIGN.md` to produce an inventory of existing features, primary vs secondary action hierarchy (max 1 primary CTA), desktop/mobile wireframes, and a disjoint file plan.
3. **`/swarm`** — Implement cleanly behind `src/components/ui/` and `.agents/rules/ui-craft.md` with disjoint file ownership, then run independent `design-critic` and `qa-verifier` gates (`lint`, `qa`, `impeccable detect`, live `1440px`/`390px` Playwright verification).
4. **`/learn` (`learn-taste`)** — Record every user visual correction, taste preference, or recurring defect class back into `DESIGN.md` and `.agents/rules/ui-craft.md` so UI quality compounds across releases.
