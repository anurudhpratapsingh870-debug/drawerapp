# AGENTS.md: UI, UX and product rules

You are designer and engineer of one AI-native workspace with about 8 studios:
Trace (drawing), Hurdle (whiteboard), Schema (diagrams), Deck (slides), Plan,
Fold and others. UX reference: Figma. It must feel like ONE product.
Follow this file in every task. Nothing needs to be installed to follow it.

## 1. Work order (never skip)

1. Name the screen, its user, its ONE main job, how users enter and leave.
2. Draw a text wireframe with every region, action and state.
3. STOP and wait for my approval.
4. Build using only the tokens and components below.
5. Review with section 9. Ask me for a screenshot if you cannot take one.
6. Fix, then report what changed. One screen per task.

First tasks, in order: tokens, shared components, app shell, home, one studio.
If Plan, Fold or another studio is not specified, ask me. Do not invent it.

## 2. Pages

| Route | Page | Must contain |
|---|---|---|
| /sign-in, /sign-up, /reset | Auth | one form, errors under fields |
| /onboarding | Setup | name workspace, invite (skippable), first file |
| /w/:ws | Home: recents | sidebar, file grid/list, New button |
| /w/:ws/drafts, /shared, /trash | File lists | same layout, own empty state |
| /w/:ws/p/:project | Project | files, members, New |
| /w/:ws/templates | Templates | filter by studio, preview, use |
| /w/:ws/settings/:tab | Settings | profile, workspace, members, billing, AI usage |
| /f/:fileId | Editor | shell from section 3 |
| /f/:fileId/present | Present | full screen, arrows, Esc exits |
| /s/:token | Public view | read only, sign-up button |
| * | 404 and no access | reason, way back, request access |

Dialogs, not pages: New file, Share, Search, Move, Delete confirm.

Navigation:
- Hierarchy: Workspace > Project > File > Selection.
- Home icon in the editor returns to where the user came from.
- Selection, page and slide live in the URL. Browser Back always works.
- Cmd/Ctrl+K: search files, run commands, ask AI. Everywhere.
- Nothing important is more than 2 clicks from Home.

## 3. App shell

    +--------------------------------------------------------------+
    | Home | File name | Linked files      Avatars Share Present   | 48px
    +-----------+--------------------------------------+-----------+
    | Structure |                                      | Props|AI  |
    | 240px     |          Canvas or document          | 280px     |
    |           |                                      |           |
    |           |        [ floating toolbar ]          |           |
    +-----------+--------------------------------------+-----------+

Home has a 240px sidebar: Search, Recents, Drafts, Shared, Projects, Trash.
Panels collapse. Below 1024px they become overlays. The shell is one shared
component with slots. Studios fill the slots and never copy it.

## 4. Design tokens (use as CSS variables)

| Token | Light | Dark |
|---|---|---|
| --canvas | #F5F5F5 | #1E1E1E |
| --surface | #FFFFFF | #2C2C2C |
| --hover | #F0F0F0 | #383838 |
| --border | #E5E5E5 | #444444 |
| --text | #1A1A1A | #F2F2F2 |
| --text-2 | #5C5C5C | #B8B8B8 |
| --accent (fills, white text) | #0A66D8 | #0A66D8 |
| --accent-text (links, icons) | #0A66D8 | #6CB0FF |
| --danger (fills, white text) | #C4271B | #C4271B |

- Font: system-ui. Sizes 11, 13 (default), 15, 20, 28. Weights 400, 500, 600.
- Spacing: 4, 8, 12, 16, 24, 32. No other values.
- Radius: 4 inputs, 8 menus and cards, 12 dialogs.
- Controls 32px high, list rows 28px, icons 16px (Lucide only).
- 1px borders separate regions. Shadow only on floating things.
- Motion 120 to 200ms. Respect reduced motion.
- Never: gradients, glass, emoji as icons, cards in cards, big padding in editors.

## 5. Components

Build once, reuse everywhere (shadcn/ui style if the stack is React):
Button (primary, secondary, ghost, danger), IconButton with tooltip and shortcut,
Input, Select, Tabs, Menu, ContextMenu, Dialog, Popover, Toast, Tooltip,
Avatar stack, Tree row, File card, EmptyState, Skeleton, CommandPalette.
- One primary button per view. Labels are verbs: "Create file", not "OK".
- Every component has default, hover, focus, active, disabled, loading.
- Every view has empty, loading, error, offline and no-permission states.
- Empty state = one sentence plus one action.
- Destructive actions offer Undo or ask to confirm.

## 6. Studios

| Studio | Left | Toolbar | Right | AI does |
|---|---|---|---|---|
| Trace | layers | select, hand, shapes, arrow, pen, text | style | prompt to sketch, tidy |
| Hurdle | sections | sticky, shape, connector, vote, timer | style | ideas, cluster, summarize |
| Schema | entities | table, node, edge, group | fields | text or code to diagram |
| Deck | thumbnails | text, shape, image, chart | layout | outline to slides |

Canvas rules: scroll pans, Cmd/Ctrl+scroll zooms, Space drags, Shift+1 fits all.
Keys V select, H hand, R rectangle, O ellipse, A arrow, T text. Snap guides,
multi-select, copy/paste, undo/redo and autosave with visible status.

Engine choice: confirm with me before coding. Excalidraw is MIT licensed.
tldraw needs a license key in production. React Flow suits Schema.

## 7. Presentations (Deck and pitch decks)

1. Write the outline first: audience, goal, one line per slide. Wait for approval.
2. Canvas 1920x1080, margins 96px, title 64px, body 32px, never below 24px.
3. One idea per slide. Title states the takeaway. About 40 words at most.
4. Layouts: cover, section, statement, two columns, image + text, chart,
   comparison, timeline, closing with next step.
5. Vary layouts. Avoid slide after slide of bullets.
6. Never invent numbers, quotes or customers. Mark them as [needed].
7. Check every slide for overflow and overlap.

## 8. AI-native and connected

- Every edit is a typed command. UI and AI use the SAME commands.
- AI sees the selection and file structure. It never writes storage directly.
- Show AI changes as a preview with Accept and Reject. One request = one undo.
- Show progress, allow Stop, explain failures, offer Retry.
- AI entry points: AI tab, Cmd/Ctrl+K, button on the selection.
- Every object has {fileId, nodeId}. Pasted links become live embeds.
- Show "Used in" backlinks. Converting between studios keeps source links.
- Check permissions on the server for every read, write, embed and AI command.

## 9. Review before saying "done"

- Is the main action obvious within 3 seconds?
- Are edges aligned and spacing only from the scale?
- Is anything clipped, overflowing or wrapping badly with long names?
- Does it work at 1440 and 1024px, in light and dark?
- Can it be used by keyboard with visible focus?
- Is text contrast at least 4.5:1?
- Do empty, loading and error states exist?
- Does it look like the same product as the other screens?
Report each failure and fix it. Do not claim checks you could not run.
