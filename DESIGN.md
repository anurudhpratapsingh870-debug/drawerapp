# Calque Suite Design System (`DESIGN.md` — Figma Monochrome & Editorial Color-Block Standard)

## Overview

Calque's chrome — navigation, studio toolbars, primary actions (`button-primary`), selected tabs (`pricing-tab-selected`), typography, and structural hairlines — follows an editor-clean **black-and-white frame** inspired by Figma's design system.

- **Primary Monochrome System**: `{colors.primary}` (`#000000` Light / `#ffffff` Dark) carries primary CTAs, active tabs, and selection clarity; `{colors.canvas}` (`#ffffff` Light / `#0a0a0b` Dark) and `{colors.surface-soft}` (`#f7f7f5` Light / `#161618` Dark) keep containers crisp, quiet, and readable without gray mud.
- **Oversized Editorial & Semantic Color Blocks**: Narrative sections, canvas grouping regions, callout blocks, and studio badges pull strictly from the curated pastel & deep navy token set:
  - `{colors.block-lime}` (`#dceeb1`)
  - `{colors.block-lilac}` (`#c5b0f4`)
  - `{colors.block-cream}` (`#f4ecd6`)
  - `{colors.block-mint}` (`#c8e6cd`)
  - `{colors.block-pink}` (`#efd4d4`)
  - `{colors.block-coral}` (`#f3c9b6`)
  - `{colors.block-navy}` (`#1f1d3d`)
- **Shape & Pill Discipline**:
  - Text CTAs use `{rounded.pill}` (`50px`) in `button-primary`, `button-secondary`, and selected tab pills; compact toolbar toggles use `{rounded.sm}` (`6px`) inside clean containers; icon-only circular buttons use `{rounded.full}` (`9999px`); inputs & nested tiles use `{rounded.md}` (`8px`); cards, inspector panels, modals, and color-block containers use `{rounded.lg}` (`24px`) or `{rounded.md}`/`16px` where compact workspace chrome benefits from tighter containment.
- **Shadow Restraint**: `L0` flat hairlines (`#e6e6e6` / `#f1f1f1`) by default; `L2` (`0 4px 16px rgba(0,0,0,0.06)`) strictly on floating docks, menus, and hovered elevation; `L3` (`0 12px 32px rgba(0,0,0,0.18)`) on modals.
- **Scarce Accents**: `{colors.accent-magenta}` (`#ff3d8b`) strictly for single-shot promotional / snap highlights; `{colors.semantic-success}` (`#1ea64a`) strictly for clean verification checkmarks and semantic healthy states.

## Token Map (`src/index.css`)

- `--primary`: `#000000` (`.dark`: `#ffffff`)
- `--on-primary`: `#ffffff` (`.dark`: `#000000`)
- `--canvas`: `#ffffff` (`.dark`: `#0a0a0b`)
- `--inverse-canvas`: `#000000` (`.dark`: `#ffffff`)
- `--surface-soft`: `#f7f7f5` (`.dark`: `#161618`)
- `--hairline`: `#e6e6e6` (`.dark`: `#27272a`)
- `--hairline-soft`: `#f1f1f1` (`.dark`: `#1f1f23`)
- `--ink`: `#000000` (`.dark`: `#ffffff`)
- `--inverse-ink`: `#ffffff` (`.dark`: `#000000`)
- `--semantic-success`: `#1ea64a`
- `--accent-magenta`: `#ff3d8b`
- `--block-lime`: `#dceeb1`
- `--block-lilac`: `#c5b0f4`
- `--block-cream`: `#f4ecd6`
- `--block-mint`: `#c8e6cd`
- `--block-pink`: `#efd4d4`
- `--block-coral`: `#f3c9b6`
- `--block-navy`: `#1f1d3d`
- `--radius-xs`: `2px`
- `--radius-sm`: `6px`
- `--radius-md`: `8px`
- `--radius-lg`: `24px`
- `--radius-xl`: `32px`
- `--radius-pill`: `50px`
- `--radius-full`: `9999px`
- `--space-hair`: `1px`, `--space-xxs`: `4px`, `--space-xs`: `8px`, `--space-sm`: `12px`, `--space-md`: `16px`, `--space-lg`: `24px`, `--space-xl`: `32px`, `--space-xxl`: `48px`, `--space-section`: `96px`
