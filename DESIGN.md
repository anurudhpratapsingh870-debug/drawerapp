# Calque Schema Studio — Eraser.io Design System (`DESIGN.md`)

> Scoped exclusively under `.schema-eraser-studio` (Light) and `.dark .schema-eraser-studio` (Dark) so every other studio (`Trace`, `Huddle`, `Plan`, `Frame`, `Flow`, `Atlas`, `Deck`) and marketing page remains untouched.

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
- UI: `"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (or `"Inter var"` when installed locally)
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
