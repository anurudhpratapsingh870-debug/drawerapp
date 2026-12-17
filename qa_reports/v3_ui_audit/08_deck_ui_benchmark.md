# V3 Competitor Pixel, Typography & Usability Audit — Studio 8: Calque Deck (`/app/deck`)

**3 Live Benchmarks Audited**:
1. **Pitch** (`pitch.com/templates` & 37-slide `Launch` interactive deck preview)
2. **Gamma** (`gamma.app/docs/Rosso-...` interactive doc + `?mode=present` live deck player)
3. **Slides.com** (`slides.com/official-templates/isometric` Reveal.js stage, `Esc` Overview Grid, Share layout options, Fullscreen)

*(Edit-mode creator auth gates noted at `auth.pitch.com/login`, `gamma.app/signin`, and `slides.com/users/sign_in`.)*

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **Pitch** | **Gamma** | **Slides.com** | **Calque Deck Baseline (`1326×946`) & `V3` Target** |
| :--- | :--- | :--- | :--- | :--- |
| **Typography Stack** | **`DM Sans`** (`400/500/600/700`, regular & italic) | **`Inter`** (`100..900`) + Typekit display accents | Crisp sans headings + Reveal.js typographic scale | Calque uses `Inter` + monospace badge accents (`56px` header, `28px` mode pills, `32px` action buttons) |
| **Thumbnail / Outline Rail** | **`153×86.1px`** 16:9 2-col thumbnail grid (`16px` gap/pitch), crisp active **`#6B53FF` purple ring** | Collapsible **`338px`** left `Template settings` inspector → expands card outline on collapse | Press **`Escape`** anywhere to zoom into full-screen **Slide Overview Grid** | Keep `216px` left slide rail with crisp `16:9` thumbnails, **`2px` vivid drop-insertion line**, and add **`Esc` -> `Grid 2`** instant overview zoom! |
| **Top Bar & Mode Controls** | `68.6×40px` `Share`, `32×32px` circular Prev/Next arrows on stage | Compact **`49px`** top bar (`Present 95.3×32px` + split `32×32` menu, `Settings 102×32px`) | Floating dark **`36×36px`** corner controls (`Fullscreen`, `Share`, `Next`), `173×28` CTA | Tighten Deck header (`48–52px`), use `32px` uniform CTAs (`Present ⌘P`), and show Pitch-style `32×32` stage arrows on hover |
| **Presenter & Dark Stage Surface** | `--background: #FCFCFD`, `--grey0: #F8F8FA`, `--border: #E0E1E6`, `--action: #6B53FF`, Dark Player **`#0D0E13`** + soft violet tint (`--grey8: #2A2C37`) | Dark top `49px` bar + rich atmospheric card stage (`1192×848px`); **`?mode=present` bottom segmented progress bar** | Full-bleed dark `#000`/`#111` `/fullscreen` stage | Adopt Pitch's rich **`#0D0E13` / `#141416` dark stage** + Gamma's subtle **segmented bottom progress strip** in Presenter/Live mode (`#6B53FF` or theme accent)! |
| **Share / Embed Modal Clarity** | 3-item quick Share popover (`Copy shareable link`, Twitter, LinkedIn) | Instant `?mode=present` deep link per card `#card-...` | **`482×40` URL bar + 4 visual layout radio cards (`Default / Fullscreen / Scroll / Autoplay`) + `Link to current slide`** | Upgrade `DeckShareModal` / `Live Audience` with Slides.com-style **4 visual presentation cards** + **`Link to Current Slide`** toggle! |

---

## 2. Usability, Simplicity & Feature Takeaways for Calque Deck V3

1. **Gamma Card Collapse + Focused Stage (`338px` Collapsible Inspector)**: Keeping settings/brand/speaker inspector collapsible lets the 16:9 stage breathe effortlessly.
2. **Dark-Mode Trace Portal Readability**: Automatically invert/adapt dark sketch strokes inside Dark Mode `DeckSlideStage` portals (`#e4e4e7` / `#c5b0f4` on `#141416`) so wireframes pop cleanly like Pitch templates.
3. **Stage-Clamped `[0..1]` Laser & Live Pen (`D`) + Instant `/poll` Persistence**: Clamp Presenter laser dot cleanly inside `aspect-video` container bounds and flush fresh `/poll` live votes straight to `/api/workspace/state` + IDB.
4. **Non-Destructive Layout Switching + Native `.pptx` Export + `Escape` Overview Zoom**: Switch slide layouts while preserving text/KPI/portal content, and let `Esc` toggle smoothly into Slide Grid overview (Slides.com UX).

---

## 3. Saved Competitor Screenshots
- **Pitch**: `C:\Users\dextop\.gemini\antigravity\brain\ad102102-5314-4e0f-a9d7-0a7c7b4168c3\browser_sandbox\screenshots\step_2.png`, `step_4.png`, `step_6_shot_1.png`, `step_8_shot_1.png`, `step_12_shot_1.png`, `step_12_shot_2.png`
- **Gamma**: `...\step_14.png`, `step_20.png`, `step_34_shot_1.png`, `step_36_shot_1.png`, `step_36_shot_2.png`, `step_38_shot_1.png`
- **Slides.com**: `...\step_42.png`, `step_47_shot_1.png`, `step_49_shot_1.png`, `step_49_shot_2.png`, `step_51_shot_1.png`, `step_51_shot_2.png`, `step_53.png`
