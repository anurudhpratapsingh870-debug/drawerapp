# Schema Studio (Architect) — Eraser.io Full Parity Audit & Checklist

> **Scope invariant:** Strictly limited to **Schema Studio (`architect`)** UI, design system, CSS tokens (`.schema-eraser-studio`), icon pipeline, canvas backgrounds, device frames, illustrations, image tools, ActionRegistry, floating contextual property bar, drawers, and modals. All other studios (`sketch`/Trace, `workshop`/Huddle, `plan`, `frame`, `flow`, `atlas`, `deck`) and marketing landing pages remain untouched.

## 1. Layout Shell, Header & Navigation
- [x] Scoped Eraser.io monochrome chrome tokens (`#FCFBF9` warm snow / `#FDFDFD` / `#FFFFFF` / `#242424` graphite / `#171717` charcoal buttons; Dark `#0F1013` / `#131418` / `#181A1F`; Accent `#2866DF` / dark `#3898EC`)
- [x] Crisp `3px / 5px / 8px / 12px / 9999px` radii scale & hairline borders (`1px solid var(--border-hairline)`)
- [x] Per-user independent theme toggle (`light | dark | system`) persisted to account/localStorage with zero flash (verified live in Light & Dark Chromium via UI popover)
- [x] Top workspace bar / HUD single-row layout (`Document | Split | Canvas` & `Edit | Explore`) with zero wrap and monochrome charcoal `Present` CTA
- [x] Collapsible Left Sidebar (`Stencils` | `Outline` | `Pages`) + flush hairline border
- [x] Draggable split-pane divider
- [x] No permanent right inspector wall — empty canvas stays open; contextual controls appear in the **Floating Property Bar** when elements are selected, while full Code/AI/Properties/Verify/ADR drawers remain accessible and mutually exclusive

## 2. Core Diagram, Stencil & Schema Features (100% Zero Feature Loss)
- [x] Core Infrastructure stencils (`API GW`, `Load Bal`, `Service`, `Kafka`, `Redis`, `Postgres`, `Storage`, `Lambda`, `VPC Zone`, `Swimlane`)
- [x] Data & Zones stencils (`ERD Table` PK/FK, `Private Subnet`)
- [x] Extended C4 Model stencils (`Person`, `External`, `System`, `Container`, `Component`) + SLA Protocol Pill + Stakeholder Status Badge
- [x] Hierarchical Outline tree (`Frames → VPC/Subnets → Services`) with click-to-select & focus
- [x] Multi-page switcher (`+ New Page`, page element count, `Load Sample Architecture`)
- [x] C4 Abstraction Level switcher (`L1 Context | L2 Container | L3 Detail`) + Drill-Down Breadcrumbs + `Up 1 Level`
- [x] Bottom-Center Primary Action Toolbar (`Select (V)`, `Connect`, `Zone`, `ERD`, `Arrange`, `LR`, `TD`, `Legend`, **`/ Insert`**)
- [x] Draggable-Edit Banner (`N moved` + `Reset Layout` restoring DSL coordinates)
- [x] Bottom-Right Zoom Pill (`[−] [85%] [+] [Fit] [Map]`) + Background Switcher Popover (`Bg`) + `?` Shortcuts

## 3. Document Split Pane & Rich Technical Writing
- [x] Centered `680px` editorial prose (`ArchitectDocSplitPane`)
- [x] Hover anchor copy links on H1–H3
- [x] Live Figure Embed Cards (`Expanded` preview ↔ `Collapsed` pill)
- [x] Hairline Markdown tables, syntax-styled code blocks, inline `[[figure:...]]` & embedded DSL snippet `Compile to Canvas`
- [ ] `+` Wikilinks & `@` Mentions quick-insert popovers (deferred for follow-up inside `ArchitectDocSplitPane`)
- [ ] Floating `36px` Bottom Formatting Strip (deferred for follow-up inside `ArchitectDocSplitPane`)
- [ ] Inline doc image resize/align/caption/lightbox (deferred for follow-up inside `ArchitectDocSplitPane`)

## 4. Hybrid Diagram-as-Code DSL & Properties
- [x] `ArchitectDslPanel` (syntax highlighting, live compile, 5 canonical grammars + Freeform JSON, format, convert-to-freeform, sync to Atlas, drift highlight)
- [x] `SchemaActionRegistry` (`src/utils/schemaActionRegistry.ts`) centralizing commands, shortcuts, visibility, plan gates, and `⌘K` palette
- [x] **Floating Contextual Property Bar** (`SchemaFloatingPropertyBar.tsx`, `38px`, `8px` radius, `--shadow-float`) swapping dynamically for:
  - [x] Shape / Service / Group (identity color swatch, fill style `pastel|bold|outline`, icon picker trigger, quick rename, blast radius)
  - [x] Connector / Arrow (ERD cardinality `1:1 | 1:N | N:M`, routing `elbow | curved | straight`, protocol label)
  - [x] ERD Table (`Edit Columns`)
  - [x] Image Element (opacity, border, corner radius toggle, **`Send to AI`**)
  - [x] DSL / Freeform Diagram (`Edit Code`, `Freeform`, `Verify`)

## 5. Complete 8-Pack Icon & SVG Pipeline (`packages/icons`)
- [x] `packages/icons/scripts/sync-icons.ts` (CLI importer script with `--aws-zip`, `--azure-zip`, `--gcp-zip`, `--oci-zip`, `--k8s-zip`, `--cisco-zip` flags using `fflate`)
- [ ] External vendor icon ZIP bundles downloaded/bundled locally (CLI script ready; offline built-in geometric SVGs shipped below)
- [x] `packages/icons/scripts/build-manifest.ts` (outputs manifest & search index)
- [x] `packages/icons/scripts/sanitize-svg.ts` (fail-closed sanitizer stripping `<script>`, `<foreignObject>`, `on*`, `javascript:`, external refs + `<defs>` ID prefixing — unit tested)
- [x] Offline built-in crisp geometric SVGs: **70 icons across ALL 8 packs** (`general`: 20, `tech-logos`: 12, `aws`: 10, `azure`: 6, `gcp`: 6, `oci`: 4, `k8s`: 6, `network`: 6)
- [x] `packages/icons/src/manifest.ts`, `resolver.ts` (DSL lookup, aliases, dark-mode swap, custom team icons, dashed `?` fallback — unit tested), `IconGlyph.tsx`
- [x] `IconPicker` (`340×380px`, `12px` radius, `--shadow-popover`, auto-focused search, scrollable pack pills with counts, 6-col `44×44px` grid, keyboard navigation, DSL key copy strip, `Custom` tab)
- [x] Custom Team Icon Upload UI wired to live `GET/POST /api/icons` (fail-closed sanitization, kebab-case DSL key)

## 6. Canvas Backgrounds, Device Frames, Illustrations & Image Studio
- [x] Zoom-adaptive **`SchemaCanvasBackground`** SVG pattern component (6 modes: `dots`, `line`, `graph`, `solid`, `paper`, `image` with opacity/fit/dim-dark/reset — `computeAdaptivePitch` unit tested)
- [x] **`WatercolorFilterBank`** unique-ID `<defs>` (`feTurbulence` + `feDisplacementMap`) mounted per diagram instance
- [x] 5 Crisp Inline SVG **`SchemaDeviceFrames`** (`Browser`, `Laptop`, `Phone`, `Tablet` portrait/landscape, `Terminal`) with theme-aware vector chrome
- [x] **`SchemaIllustrations`** (brand mark, New File mini-wireframes Canvas vs Map, 7 hairline empty-state illustrations)
- [x] Transparency checkerboard utility (`.er-checkerboard`)

## 7. Overlays, Map Mode, Drawers & Enterprise Modals
- [x] `ArchitectFilterBar` (`Ctrl+3`) with non-match dimming
- [x] `ArchitectFlowPlayerBar` (`Ctrl+2`) with step playback & auto-generate
- [x] `ArchitectRecordDrawer` (`Ctrl+1`) slide-over & drill-down links
- [x] `ArchitectVerifyDrawer` (non-mutating report, pulsing highlight hook, `Not an issue` dismiss, custom rules, wired to `/api/diagrams/verify`)
- [x] `ArchitectAdrDrawer` (create/edit/delete/link ADRs)
- [x] `ArchitectModelsView`, `ArchitectProposalsView`, `ArchitectReviewsView` (inheriting scoped Eraser.io hairline surface tokens via `.schema-eraser-studio`)
- [x] `EraserbotGitSyncModal` (connected to `/api/eraserbot/evaluate-pr` & `/api/git/validate-pr`)
- [x] `SchemaCommandPalette` (`⌘K`, `560px`) powered by `SchemaActionRegistry` (capture-phase intercepted; verified live that only 1 palette opens)
- [x] `SchemaInsertMenu` (`/` Insert, `340×420px`) fuzzy search across Figure, AI Diagram, DSL grammars, VPC, ERD, 8-pack Icons, Image Upload, Device Frames, Code Block (verified live)
- [x] `SchemaExportModal` (`560px`) with transparency checkerboard, `solid | transparent | grid` toggle, Light/Dark theme sync, balanced 4+4 format grid wired to real `/api/export/diagram` (`.svg`, `.drawio`, `.bpmn`, `.vsdx`, `.pptx`, `.md`, `.html`) (verified live)
- [x] `SchemaShareModal` (`460px`) with 6 `linkAccess` modes & signed embed tokens wired to `/api/embedTokens`
- [x] `SchemaCustomStyleModal` split live-preview editor (`Brief ≤300w`, 3-role semantic `Palette`, Light/Dark toggle, wired to `/api/styles`)
- [x] `SchemaPresetsDrawer` (`Rules | Templates | References` underline tabs, wired to `/api/presets`)
- [x] `SchemaShortcutsModal` (`?` key)
- [x] `Blast Radius` floating impact pill with upstream/downstream jump buttons
