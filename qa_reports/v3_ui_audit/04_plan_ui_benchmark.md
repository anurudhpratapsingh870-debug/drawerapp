# V3 Competitor Pixel, Typography & Usability Audit — Studio 4: Calque Plan (`/app/plan`)

**3 Benchmarks Audited**:
1. **GitHub Projects v2** (`https://github.com/orgs/github/projects/4247` — Public Board, Table, Roadmap, Slice Pivot, Side Drawer, Insights)
2. **Trello** (`trello.com/b/ZqN99gGN` & `trello-development-roadmap` — Board, Table, Timeline, Filter Popover, Card Modal)
3. **Linear** (`linear.app` — Interactive Dark UI showcase + Changelog Light/Dark UI + CSS Tokens; live workspace requires login at `linear.app/login`)

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **GitHub Projects v2** | **Trello (Atlassian)** | **Linear (Showcase / Tokens)** | **Calque Plan Baseline & `V3` Target** |
| :--- | :--- | :--- | :--- | :--- |
| **Kanban Column Width & Gap** | **`348px`** col, **`10px`** gap (`~15.5px` padding) | **`272px`** col, **`12px`** gap (`8px` padding) | Sleek `~280–310px` calm lists/cols | Currently 5 cols clip `"Shipped"` at `1280px`! Set responsive **`min-w-[232px] max-w-[300px]`** (`10px` gap, `8px` pad) so all 5 fit cleanly at `1280×800` |
| **Card Padding & Badge Height** | **`317×96px`** card (`8px` v-gap); crisp **`20px` height pills** (`GA`, `Enterprise`) | **`256px`** wide (`36–116px` tall); **`40×8px` compact color bars** → `56×16px` text pills on 1 click! | Minimal 1-line ID (`LIN-104`) + micro priority icon + full-wrap title | Adopt **ID + badge top row (`20px`) → full 2-line wrap Title → compact footer** (never squash Title to `"G..."`!) |
| **Table Header & Row Height** | Sticky Header **`34px`**, Data Row **`37px`** | Sticky Header **`33px`**, Data Row **`42px`** | Clean **`36–40px`** list rows | Standardize `Table` view at **`34px` header / `38px` spreadsheet rows** (`Tab`/`Enter` inline edit) |
| **Roadmap / Timeline Grid** | **`56px`** dual header (`32px` mo + `24px` tick), **`40px` row height**, **`18×28px` milestone node**, red `Today` line | Collapsible swimlane headers `176×32px`, `Week/List`, weekend shading | Clean cycle bars + draggable right-edge handles | Fix **`PlanViews.tsx:590` `e.stopPropagation()`** on right edge resize (`>= 40px` row height, `56px` dual header, red `Today` line) |
| **Detail Inspector Pattern** | **URL-synced right Side Drawer** (`?pane=issue`, keeps board visible!) | Centered `584×672px` Modal (blocks background board) | Full-focus slide/detail or modal | Adopt **GitHub's non-blocking Right Side Drawer** (`420px`) keeping Kanban/Roadmap visible behind it! |
| **Filter & View Config UX** | Single **`30px` tokenized filter bar** (`is:open has:status`) + **`80.7×32px` View Config Popover** | `384×684px` Filter popover (`labels/due/members`) | Instant `Cmd+K` / `F` key filters | Keep single slim `30px` filter bar + filter-reactive column/WIP/metrics totals! |
| **Tokens / Colors** | `#ffffff` / `#f6f8fa`, `#d0d7de` hairline borders | Semantic pastel+ink pairs (`#EFFFD6/#5B7F24`, `#FFECEB/#C9372C`, `#FFF5DB/#BD5B00`) | `--border-radius: 8px`, Dark `--normal-border: hsl(0,0%,20%)`, `--normal-bg-hover: hsl(0,0%,12%)` | Use Linear's crisp `hsl(0,0%,20%)` dark hairlines + Atlassian semantic pill pairs + `8px` radius |

---

## 2. Usability & Clickflow Takeaways for Calque Plan V3

1. **Progressive Label Density (`Trello` + `GitHub`)**: Show clean ID + `20px` crisp pills without overcrowding cards; support compact color bars vs expanded label tags toggle (`1` click).
2. **Non-Blocking Right Detail Drawer (`GitHub`)**: Clicking a task opens the inspector drawer synced cleanly so users never lose spatial context of surrounding sprint tasks.
3. **Working Edge Resize + Cascade Shift**: Fix `PlanViews.tsx:590` `e.stopPropagation()` cleanly + add `"Cascade Shift Downstream"` on `Blocks` conflict + `J/K/X/P/S/C` Linear keyboard speed!

---

## 3. Saved Competitor Screenshots
- **GitHub Projects v2**: `C:\Users\dextop\.gemini\antigravity\brain\a1ecc2a4-3076-4702-b4f5-cc4558935f89\browser_sandbox\screenshots\step_45.png`, `step_53_shot_1.png`, `step_56.png`, `step_56_shot_1.png`, `step_64_shot_1.png`, `step_68.png`, `step_75_shot_1_gh_insights_loaded.png`
- **Trello**: `...\step_26_shot_1.png`, `step_30_shot_1.png`, `step_30_shot_2.png`, `step_34_shot_1.png`, `step_34_shot_2.png`, `step_40_shot_1.png`, `step_89.png`
- **Linear**: `...\step_8.png`, `step_10_shot_1.png`, `step_89_shot_1_linear_issue_preview.png`
