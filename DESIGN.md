# Calque (`velumpro`) Design System (`DESIGN.md`)

## Deck editor

Use Canva Presentations as the primary workflow reference. Prioritize functional editing and easy navigation. Keep the page visually dominant with flat side panels and a thin translucent tool strip. Use consistent SVG strokes, readable labels and a restrained accent for selection. Avoid stacking outlined fields and boxed groups. Users should recognize the tools and see their effect on the page immediately.

## Approved suite direction

Use [direction 02](docs/design/calque-concepts/v2/README.md) for the public site and suite. Keep typography compact and confident. Use the folded Calque mark, two-tone studio symbols and monochrome utility icons. Bring color into product previews, studio identifiers, selected objects and meaningful status. Give each editor a layout suited to its primary task.

> Unified Design System for the entire Calque SaaS product (App Shell, Workspace Pages, Core UI Kit, Marketing/Public Routes, and all 8 Studios).
> **Precedence**: `DESIGN.md` and `AGENTS.md` are the authoritative source of tokens, elevation, spacing, typography, motion, and component contracts.

---

## Part I — App-Wide Calque Design System

### 1. Visual Principles & Baseline `impeccable detect` Findings
- **Studio Monochrome & Warm Matte Depth**: Warm stone/alabaster in Light mode (`#f3f3ef` canvas / `#fdfdfc` panel) and calm velvet slate in Dark mode (`#111215` canvas / `#1b1c21` panel) — never stark `#ffffff`/`#000000` glare in product workspace chrome.
- **Single Clear Accent**: Precision Cobalt-Indigo (`--velum-accent-brand`: `#3b4be0` Light / `#8090ff` Dark) reserved for primary CTAs, active nav/selection states, focus rings, and links.
- **Baseline Audit (`npx impeccable detect src/`)**:
  - Baseline scan flagged **7 primary findings** (`border-accent-on-rounded` via `border-b-2` on rounded cards/tabs in `App.tsx:3717`, `ShortcutsModal.tsx:175`, `WorkspaceDashboard.tsx:3576`; `overused-font` references in `App.tsx:1761`, `eraserConvertersEngine.ts:246`, `excalidrawEngine.ts:1191`, `frameEngine.ts:3562`) and **3 advisory notes** in `src/index.css` (`bounce-easing` at lines 2730 & 3200; `codex-grid-background` at line 818).
  - **System Rules Informed by Baseline**:
    1. Never combine `border-b-2` (or thick accent borders) with rounded cards/containers (`border-accent-on-rounded`); use `1px` hairline borders (`var(--velum-border)`), `StudioSegmentedControl` pill tabs, or clean underline bars on unrounded headers.
    2. Use exponential `ease-out` deceleration (`cubic-bezier(0.23, 1, 0.32, 1)`) everywhere — ban bounce/elastic cubic-beziers (`cubic-bezier(0.22, 1.32, 0.36, 1)`) and bounce keyframes in new or refactored UI motion.
    3. Restrict grid-line backgrounds strictly to interactive canvas/diagram stages — never use decorative grid gradients behind workspace chrome or landing sections.
    4. Route typography exclusively through `--sans`, `--font-display`, and `--mono` CSS tokens rather than hardcoding `font-family: Inter` / inline Google Font strings in UI components.

---

### 2. Semantic Color Tokens (Light & Dark)
All `.tsx` and `.css` UI chrome must consume semantic CSS custom properties defined in `src/index.css` (never raw hex values in JSX):

| Role | CSS Token | Light Value | Dark Value | Usage |
|---|---|---|---|---|
| App Canvas / Page | `--velum-bg` | `#f3f3ef` | `#111215` | Outer workspace shell & page background (`L0`) |
| Board / Stage Backdrop | `--velum-canvas-bg` | `#f9f9f6` | `#16171b` | Default studio canvas & preview well |
| Primary Surface / Panel | `--velum-surface` | `#fdfdfc` | `#1b1c21` | Sidebar, cards (`L1`), table surfaces, drawers |
| Muted / Subtle Surface | `--velum-surface-muted` | `#ecebe5` | `#24262d` | Secondary pills, table headers, input wells |
| Interactive Hover | `--velum-surface-hover` | `#e4e3dc` | `#2d3038` | Row/item hover & pressed states |
| Elevated Floating Surface | `--velum-surface-elevated` | `rgba(253,253,252,0.90)` | `rgba(27,28,33,0.90)` | Top bars, floating popovers (`L2`) |
| Subtle Hairline Border | `--velum-border` | `rgba(20,24,31,0.068)` | `rgba(255,255,255,0.075)` | `1px` dividers, card borders, sidebar edge |
| Control / Input Border | `--velum-border-strong` | `rgba(20,24,31,0.115)` | `rgba(255,255,255,0.14)` | Input, select, and button borders (`>= 3:1` contrast) |
| Primary Ink | `--velum-ink` | `#181a1f` | `#eceef2` | Headings, primary body copy, active icons |
| Secondary Ink | `--velum-ink-secondary` | `#434853` | `#c5c9d3` | Subheadings, descriptions, table secondary text |
| Muted Ink | `--velum-ink-muted` | `#525866` | `#8e94a4` | Metadata, timestamps, placeholders, subtle icons |
| Single Brand Accent | `--velum-accent-brand` | `#3b4be0` | `#8090ff` | Primary CTA, active selection, focus outline, links |
| Brand Accent Hover | `--velum-accent-brand-hover` | `#2f3ec7` | `#99a6ff` | Hover state of primary CTA |
| Brand Accent Soft | `--velum-accent-brand-soft` | `rgba(59,75,224,0.09)` | `rgba(128,144,255,0.14)` | Active nav pill, selection tint, soft highlight |
| On Brand Accent | `--velum-on-accent-brand` | `#ffffff` | `#111215` | Text & icons inside primary accent buttons |
| Focus Ring | `--velum-accent-ring` | `rgba(59,75,224,0.24)` | `rgba(128,144,255,0.30)` | `2px` `focus-visible` indicator |
| Success | `--velum-pine` / `--velum-success` | `#15803d` | `#22c55e` | Synced badges, passing verification (always + icon/text) |
| Warning | `--velum-brass` / `--velum-warning` | `#b45309` | `#fbbf24` | Pending/offline warnings (always + icon/text) |
| Danger | `--velum-danger` | `#b91c1c` | `#f87171` | Destructive actions, errors (`role="alert"`) |
| Modal Scrim | `--overlay-scrim` | `rgba(0,0,0,0.60)` | `rgba(0,0,0,0.60)` | Backdrop behind `L3` dialogs & command palette |
| Slim Dark Icon Rail | `--velum-rail-bg` | `#14161c` | `#0c0d11` | ClickUp-clarity workspace navigation anchor rail (`56px` desktop) |
| Studio Identity Palette | `--studio-{trace,huddle,schema,plan,frame,flow,atlas,deck}` | Amber/Rose/Cobalt/Emerald/Violet/Cyan/Orange/Pink | High-contrast dark equivalents | Semantic colored icon badges, filter pills, and tab icons (`src/utils/studioIdentity.tsx`) |

---

### 3. Spacing Rhythm, Radii & Breakpoints
- **Strict 4px / 8px Rhythm**:
  - Scale tokens: `--space-xxs: 4px`, `--space-xs: 8px`, `--space-sm: 12px`, `--space-md: 16px`, `--space-lg: 24px`, `--space-xl: 32px`, `--space-xxl: 48px`.
  - Page container padding: `24px` desktop (`px-6 py-6`), `16px` mobile (`px-4 py-4`).
  - Section gaps: `24px` (`space-y-6`) or `32px` (`space-y-8`); card internal padding: `16px` (`p-4`) compact or `20–24px` (`p-5`/`p-6`) standard.
  - Table / list row height: `36px–44px` compact/standard (`44px` minimum touch height on `< 640px`).
- **Control Heights**:
  - `xs`: `28px` (`h-7`) · `sm`: `32px` (`h-8`) · `md` (default): `36px` (`h-9`) · `lg`: `40px` (`h-10`) · mobile touch minimum: `44px` (`min-h-[44px]` on `< 640px`).
- **Border Radius Scale**:
  - `3px` (`--radius-xs`): keycaps, micro-tags
  - `6px` (`--radius-sm`): checkboxes, compact badges, table chips
  - `8px` (`--radius-md`): buttons, inputs, selects, dropdown items
  - `12px` (`--radius-lg`): cards, dropdown panels, popovers, drawers, dialogs
  - `9999px` (`--radius-pill`): segmented pills, status pills, avatars, pill buttons
- **Responsive Breakpoints**:
  - `< 640px` Mobile (design validation target: **`390×844`**)
  - `640px–1023px` Tablet / Compact sidebar drawer
  - `>= 1024px` Desktop collapsible sidebar (`240px` expanded / `56px` collapsed; design validation target: **`1440×900`**)

---

### 4. Elevation Hierarchy (Max 3 Levels: `L0–L3`)
Structure comes from spacing and `1px` hairline borders first — **never stack nested cards inside cards inside cards**.
- **`L0` Flat (`--shadow-l0`: `none`)**: Page background (`--velum-bg`), inline list rows, divider-separated sections.
- **`L1` Hairline Card (`--shadow-l1`)**: `1px solid var(--velum-border)` + `0 1px 2px rgba(...)` — project/file cards, table containers, settings panels.
- **`L2` Floating Layer (`--shadow-l2`)**: Popovers, `DropdownMenu`, `Tooltip`, floating studio toolbars, slide-over `Drawer`s.
- **`L3` Modal / Command Palette (`--shadow-l3`)**: `Dialog` modals and `Cmd+K` `CommandPalette` above `--overlay-scrim`.
- **Z-Index Layers**: Sticky header `10–40` · Dropdown/Popover `50` · Drawer/Overlay `60` · Modal/Command Palette `70` · Toast `80` · Tooltip `90`.

---

### 5. Typography Scale & Numeric Rules
- **Font Families**:
  - UI, Headings & Prose (`--sans` & `--font-display`): `"IBM Plex Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` — **single crisp grotesque** across all workspace UI chrome (never quirky display fonts on dense SaaS headings).
  - Mono (`--mono`): `"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace` — **reserved strictly for code, SQL, DSL, API routes, and keyboard keycaps (`⌘K`)**, never ordinary counts, dates, or labels.
- **Iconography & Restraint (Updated North-Star Direction 02 Split)**:
  - **1. Utility Navigation & Precision Studio Controls (`lucide-react`, `16px`, `strokeWidth={1.6}`)** — pure crisp monochrome outline icons across the `Home` / `Projects` sidebar (`Home`, `All files`, `Projects`, `Templates`, `Reference Library`, `Visual Styles`, `Folders`, `Settings`), unified `48px` studio headers, collapsible inspectors, and precision studio docks (`Frame`, `Deck`, `Flow`, `Atlas`, `Plan`). Retire legacy filled HD square badges on `Home` and `Projects`.
  - **2. Studio Identity (`src/components/icons/StudioSymbol.tsx` / `marks.svg`)** — two-tone geometric studio marks (`Trace`, `Huddle`, `Schema`, `Plan`, `Frame`, `Flow`, `Atlas`, `Deck`) consistently across sidebars, studio headers, `Home` cards, and file tables.
  - **3. Expressive Canvas Tool Docks (`src/components/icons/Instrument.tsx`)** — bespoke sculptural 3D-lit SVG drawing instruments reserved for **Trace** and **Huddle** floating docks (and Schema's colorful vertical rail).
  - Pair calm warm-white neutral surfaces (`#f7f7f6` sidebar, `#fdfdfc` canvas panels, single-row `48px` headers, crisp `1px` hairlines) with editorial canvas typography (**`DM Sans`** UI + **`Instrument Serif`** display option inside **Frame** & **Deck** canvases only + **`JetBrains Mono`** code/keycaps).
- **Type Scale**:
  - `11px` / `16px` (`--text-label`, `500–600`, uppercase tracking `+0.06em`): section micro-labels & keycaps
  - `12px` / `16px` (`400–500`): captions, table metadata, secondary badges
  - `13px` / `20px` (`--text-ui`, `400–500`): UI default (buttons, table cells, nav items, form inputs)
  - `14px` / `20px` (`400`): reading prose, descriptions, empty/error explanations
  - `16px` / `24px` (`600`): section headings, card titles
  - `20–22px` / `28px` (`600`, `-0.02em`): workspace page title
  - `28–44px` (`700`, `-0.03em`): marketing display headlines
- **Numeric Precision**: Apply `tabular-nums` on **every** numeric count, table column, timestamp, file size, percentage, price, and zoom readout.

---

### 6. Motion & Micro-Interaction Contract
- **Easing**: Exponential `ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`) for enters, popovers, drawers, and active transitions.
- **Durations**: `100ms` hover/press (`active:scale-[0.985]`) · `150ms` dropdowns/tooltips/tabs · `200ms–250ms` drawers/dialogs. **Never exceed `300ms`** on interactive UI controls.
- **Reduced Motion**: Strictly honor `@media (prefers-reduced-motion: reduce)` (`animation-duration: 0.01ms !important`, zero transform jumps).

---

### 7. Standard Core UI Kit Component Rules (`src/components/ui/`)
1. **`Button`**: Variants `primary | secondary | ghost | subtle | danger`; sizes `xs (28px) | sm (32px) | md (36px) | lg (40px) | icon`. Supports `loading` (`aria-busy="true"` + spinner + disabled). **Max 1 `primary` CTA per view/header**.
2. **`Field` + `Input` / `Textarea`**: Every input wraps inside `Field` with explicit `<label htmlFor>`, optional `hint`, and inline `error` wired via `aria-describedby` and `aria-invalid="true"`. Height `36px` (`44px` touch target on mobile).
3. **`Select` (`VelumSelect`)**: Keyboard-accessible (`ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Escape`), `aria-label={triggerAriaLabel}`, `visibleValueLabel`, semantic tokens only.
4. **`Table`**: `overflow-x-auto` wrapper, sticky/muted header (`36px`), `40–44px` rows, `tabular-nums` right-aligned numeric cells, row hover/focus-within action buttons + `...` menu.
5. **`Dialog` & `Drawer`**: Radix-backed focus trap, `Escape` close, backdrop click close, focus restoration to trigger. `Drawer` slides from right (`360–420px` desktop, full width on `390px` mobile) for inspectors/details.
6. **`DropdownMenu` & `Popover` & `Tooltip`**: Radix-backed collision-aware positioning (`L2`), `ArrowUp`/`ArrowDown`/`Escape` navigation, `150ms` tooltip delay.
7. **`EmptyState` & `ErrorState` & `Skeleton`**:
   - `Skeleton`: matches exact card grid / table row / detail header geometry.
   - `EmptyState`: optional hairline icon, concise title + plain explanation, **1-click primary CTA**.
   - `ErrorState`: `role="alert"`, specific failure message, working **Retry** button.
8. **`CalqueToast`**: Non-blocking status stack (`role="status"` / `aria-live="polite"`) for optimistic/pending completion & undo actions.
9. **`CommandPalette` (`Cmd+K` / `Ctrl+K`)**: Single unified `L3` (`560px`) palette across workspace, pages, AI pipelines, and studios with keyboard `ArrowUp`/`ArrowDown`/`Enter`/`Escape` and zero duplicate implementations.

---

## Part II — Calque Schema Studio (`.schema-eraser-studio`) Scoped Design System

> Scoped exclusively under `.schema-eraser-studio` (Light) and `.dark .schema-eraser-studio` (Dark) in `src/styles/schema-eraser.css` so every other studio (`Trace`, `Huddle`, `Plan`, `Frame`, `Flow`, `Atlas`, `Deck`) and marketing page remains untouched.

## 1. Visual Philosophy
- **Monochrome Whisper-Quiet Chrome:** ~90%+ neutral surfaces (`#FCFBF9` warm snow / `#FDFDFD` / `#FFFFFF` / `#242424` graphite / `#171717` charcoal buttons; Dark `#0F1013` / `#131418` / `#181A1F`). `#2866DF` (dark `#3898EC`) is reserved strictly for active selection rings, active tools, focus outlines, and links.
- **Crisp `3px` Technical Geometry:** `3px` inner chips/swatches/keycaps · `5px` inputs/small controls · `8px` buttons/toolbars/dropdowns · `12px` cards/floating bars/modals/drawers · `9999px` avatars/interactive pills.
- **Zero Permanent Right Inspector Wall:** Empty canvas remains maximally open; selection controls surface inside the **Floating Contextual Property Bar** (`38px`, `8px` radius, `--shadow-float`).
- **Per-User Independent Dark Mode:** `light | dark | system` synced on user preference with zero flash.

## 2. Exact Scoped CSS Tokens
- Surfaces: `--bg-page` (`#FCFBF9` / `#0F1013`), `--bg-surface` (`#FFFFFF` / `#181A1F`), `--bg-surface-low` (`#FDFDFD` / `#131418`), `--bg-surface-cool` (`#F2FAFB` / `#141B22`), `--bg-hover` (`#F2F6E8` / `#22252C`), `--bg-subtle` (`#F6F6F5` / `#1F2128`), `--bg-inverse` (`#171717` / `#F4F4F5`).
- Canvas grid: `--bg-canvas-dot` (`#DFDFDC` / `#262932`), `--bg-canvas-line` (`#ECECE8` / `#1D2027`), `--bg-canvas-line-major` (`#DEDED9` / `#292D36`).
- Text ramp: `--text-primary` (`#242424` / `#F6F6F6`), `--text-variant` (`#3A3A3A` / `#D1D4DC`), `--text-muted` (`#666666` / `#989DA8`), `--text-subtle` (`#878787` / `#6E7380` — placeholders, keycaps, icons ONLY), `--text-on-inverse` (`#FFFFFF` / `#111214`).
- Borders: `--border-default` (`#D0D0D0` / `#2F333D`), `--border-hairline` (`#ECECEC` / `#22252D`), `--border-strong` (`#A5A5A5` / `#4A505E`).
- Accents: `--accent-blue` (`#2866DF` / `#3898EC`), `--accent-blue-soft`, `--accent-blue-hover`, `--accent-cyan` (`#00A9E5`), `--accent-red` (`#EC2C40`), `--accent-amber` (`#B4780A`), `--accent-green` (`#16803C`).
- Elevation: `--shadow-card`, `--shadow-float`, `--shadow-popover`.
- Motion: `--ease-ui: cubic-bezier(0.2, 0, 0, 1)`, `--dur-fast: 150ms`, `--dur-norm: 200ms`, honoring `prefers-reduced-motion: reduce`.

## 3. Typography
- UI: `"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- Mono / Code / Tabular: `"JetBrains Mono", "Cascadia", ui-monospace, Menlo, monospace`
- Diagram Rough: `"Excalifont", "Shantell Sans", "Kalam", cursive` (self-hosted local woff2)
- Scale: Dashboard `22px/600` · Doc prose `15px/400` LH `1.65` (`max-width: 680px`) · UI Nav/Buttons `13–14px/500` · Meta/Chips `11–12px/500–600` · Keycaps `10–11px` mono (`3px` radius) · DSL Editor `12.5px` mono LH `1.6`.

## 4. HSL Identity Diagram Color Engine (`deriveDiagramSurface`)
Every element takes 1 identity color (`white | yellow | green | blue | purple | red | orange | black | teal | gray | lightblue` or any hex/CSS color):
- `pastel` (default): Shape fill `85%` L, Group/Lane/Pool fill `98%` L, Border/Icon `40–48%` L, Text `#242424`.
- `bold`: Shape fill `45–52%` L, Text `#FFFFFF` (≥ 4.5:1), Group header bold / body `94%` L.
- `outline`: Transparent fill, `1.5–2px` stroke in identity hue.
- Dark mode (hue-preserving, applied once): Shape fill `18–23%` L, Group fill `12–15%` L, Border `58–68%` L, Text `#ECEEF2`.
- 3 `styleMode` modes: `shadow` (`2px 3px 0` crisp offset), `plain` (flat vector), `watercolor` (unique-ID `<feTurbulence>` + `<feDisplacementMap>` filter bank).
- Badge anchors: 9 positions (`top-left`, `top-right`, `bottom-left`, `bottom-right`, `top`, `right`, `bottom`, `left`, plus edge `start/middle/end`).

## 5. 8-Pack Icon & SVG Pipeline (`packages/icons`)
Packs: `general`, `tech-logos`, `aws`, `azure`, `gcp`, `oci`, `k8s`, `network` + `custom` (team uploads via `/api/icons`).
- All uploaded SVGs pass fail-closed sanitization (no `<script>`, `<foreignObject>`, `on*`, `javascript:`, or external refs).
- Built-in offline crisp vector glyphs ensure immediate studio-grade rendering before optional vendor ZIP sync via `packages/icons/scripts/sync-icons.ts`.
- Virtualized `IconPicker`: `340×380px`, `12px` radius, `--shadow-popover`, auto-focused search, scrollable pack pills with counts, 6-column `44×44px` tile grid, keyboard navigation, bottom DSL key copy strip.

## 6. Backgrounds, Device Frames & Media
- 6 zoom-adaptive `CanvasBackground` modes (`dots`, `line`, `graph`, `solid`, `paper`, `image` with opacity/fit/lock/dim-dark/reset) stepping pitch `20→40→80px` at low zoom so patterns never blur.
- 5 inline SVG `DeviceFrames` (`browser`, `laptop`, `phone`, `tablet` portrait/landscape, `terminal`) with clipped viewport.
- Full image controls: upload/drop/paste (max 10 MB), aspect lock, crop overlay, opacity, border, radius, shadow, replace, and **`Send to AI`**.
- Reusable brand logo mark, Canvas vs Map wireframe picker cards, 7 hairline empty-state illustrations, transparency checkerboard utility, and per-instance `WatercolorFilterBank`.

## 7. `ActionRegistry` Contract
Single source of truth for Schema Studio actions (`id`, `label`, `icon`, `group`, `shortcut[]`, `isVisible`, `isDisabled`, `planGate`, `execute`). Powers bottom toolbar, floating contextual property bar, `/` insert menu, `⌘K` command palette, context menus, and keyboard shortcuts. Empty groups hide cleanly; gated items show a crisp `PRO` indicator.

---

## Part III — Unified Studio Header & Assistant ("Calque Swiss Draft")

Applies identically across **Schema**, **Trace**, and **Huddle** studio chrome:
- **Real Per-App Studio Icon**: Display each studio's own authentic app mark in its header — `SchemaLogoMark` (`//` red/blue) in Schema, `HdStudioBadge appType="sketch"` (amber) in Trace, and `HdStudioBadge appType="workshop"` (rose) in Huddle — never substitute a plain generic monochrome `C`.
- **Single `44px` Header Skeleton**:
  - Left: `CalqueStudioMark` (`32×32`) · borderless editable title (`14px` semibold, hover-tint only) · quiet `StudioSyncIndicator` dot.
  - Center (one app-specific slot): Schema segmented track (`Document | Both | Canvas`), Trace quiet 6-tool monochrome strip, or Huddle compact session/timer chip (`tabular-nums`).
  - Right: `Search` icon button (`32×32`, `⌘K` tooltip only — never a bordered `Ctrl K` text box) · `Present` icon (`32×32`) · optional live collaborator stack · **one solid primary CTA: `Share`** (`h-8 px-3.5 r:6px`, `var(--at-ink)` / `var(--bg-inverse)`) · `⋯` overflow menu (holds Theme, Comments, Inspector/Layers, Governance views, Creative Tools, Undo/Redo).
- **Single Control Grammar**: All studio header icon buttons are `32×32px`, `6px` radius, `1.5–1.7px` stroke, zero idle border. AI triggers live in the floating bottom-right command button (`⌘J`), never competing with `Share` inside the top header.
- **Mature SaaS Type & Crisp Ink Floor (User Taste Rule)**:
  - Default interactive UI text (tabs, menus, buttons, popovers, panels) is **`13px–13.5px`** (`15px` for editable board/file titles; `14px–15px` for reading prose). Reserve `12px` strictly for timestamps, line numbers, keycaps, and micro-metadata.
  - Maintain **`7.2:1+`** contrast on muted ink tokens (Light `--at-ink-muted` / `--text-muted`: `#4b5260`, warm `#544e46`; Dark: `#a6adbc`; code gutter `>= 5:1`). Avoid light-mode `-webkit-font-smoothing: antialiased` thinning on non-Retina displays so text reads crisp and authoritative.
- **Single `CalqueAssistantPopover` (`CanvasAiPopover.tsx`)**: Zero sparkle icon badges, zero greeting clichés, zero nested card-in-card borders, and zero default OS scrollbars. Structure: `40px` context strip (dot + title + count + `×`) → full-bleed borderless input with `1px` bottom hairline and `↵` submit → underline tabs (`Schema DSL | React JSX | Summary` etc.) → recessed `JetBrains Mono` code pane with line numbers & `.at-thin-scroll` → fixed bottom footer (`● Deterministic · Local` / provider status · `Copy` · primary action button).
