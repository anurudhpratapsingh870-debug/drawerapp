---
trigger: glob
globs: "*.tsx, *.jsx, *.css"
---

# UI Craft Rules (`*.tsx`, `*.jsx`, `*.css`)

1. **Semantic Tokens Only (No New Hardcoded Hexes)**:
   - Use semantic CSS tokens from `DESIGN.md` (`var(--velum-bg)`, `var(--velum-canvas-bg)`, `var(--velum-surface)`, `var(--velum-surface-muted)`, `var(--velum-surface-hover)`, `var(--velum-surface-elevated)`, `var(--velum-border)`, `var(--velum-border-strong)`, `var(--velum-ink)`, `var(--velum-ink-secondary)`, `var(--velum-ink-muted)`, `var(--velum-accent-brand)`, `var(--velum-accent-brand-hover)`, `var(--velum-accent-brand-soft)`, `var(--velum-on-accent-brand)`, `var(--velum-accent-ring)`, `var(--velum-pine)`, `var(--velum-brass)`, `var(--velum-danger)`).
   - Inside `.schema-eraser-studio`, use the scoped `--bg-*`, `--text-*`, `--border-*`, and `--accent-*` tokens from `src/styles/schema-eraser.css`.
   - **Ban** new hardcoded hex colors (`bg-[#...]`, `text-[#...]`, `border-[#...]`) in UI components outside token stylesheets (`src/index.css`, `src/styles/schema-eraser.css`) and canvas/diagram data color presets.

2. **Strict Reuse of `src/components/ui/` Primitives**:
   - Import shared UI primitives from `@/src/components/ui` (`Button`, `Badge`, `Dialog`, `Drawer`, `DropdownMenu`, `Tooltip`, `Popover`, `Field`, `Input`, `Textarea`, `Select`, `Table`, `Skeleton`, `EmptyState`, `ErrorState`, `CommandPalette`, `CalqueToastProvider` / `useCalqueToast`, `StudioTopBar`, `StudioInspectorDrawer`, `StudioSegmentedControl`, `StudioSyncIndicator`, `RouteUnavailableCard`).
   - Never create ad-hoc `<div role="dialog">` modals, absolute-positioned custom dropdown menus without keyboard/Escape support, or duplicate buttons/selects.

3. **All 5 UI States**:
   - Every async/interactive view or panel must support **Populated**, **Skeleton Loading** (`Skeleton`), **Empty State** (`EmptyState` with 1-click primary CTA), **Recoverable Error** (`ErrorState` with failure cause + Retry), and **Optimistic / Pending** (`loading` / `aria-busy` + `CalqueToast` or `StudioSyncIndicator`).

4. **Progressive Disclosure & Visual Restraint**:
   - Maximum **1 primary CTA** (`Button variant="primary"`) per header/view.
   - Move secondary, bulk, and destructive actions into `DropdownMenu` (`...`), row hover/focus-within actions, slide-over `Drawer`s, or `Cmd+K`.
   - Never nest cards inside cards inside cards. Prefer spacing (`16px` / `24px`), then `1px` hairline dividers (`var(--velum-border)`), then a single `L1` surface card.

5. **Accessibility, Typography & Responsive Resilience**:
   - Every `<input>`, `<textarea>`, and `<select>` must have an accessible `<label htmlFor>` (via `Field`) or explicit `aria-label`, plus `aria-invalid` and `aria-describedby` when showing validation errors.
   - Apply `tabular-nums` (`tabular-nums` class or `font-mono tabular-nums`) on all numeric cells, counts, timestamps, metrics, percentages, and zoom indicators.
   - Constrain flexible text/titles in flex/grid rows with `min-w-0 truncate` so long filenames/titles never cause horizontal overflow.
   - Ensure touch targets on `< 640px` viewports are at least `44×44px` (`min-h-[44px] min-w-[44px]`).
   - Keep interactive transitions `<= 250ms` (`100ms–200ms`) with `ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`), visible `2px` `focus-visible` ring, and full `prefers-reduced-motion: reduce` support.
