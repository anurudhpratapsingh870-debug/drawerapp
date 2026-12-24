# Actions

## Button
```
[ 12 | icon 16 | 8 | Label | 12 ]   h32
```
- Variants: primary, secondary (bordered), ghost, danger. Sizes 28, 32, 40.
- Label is verb plus object: "Create project". 500 weight, one line.
- Loading: spinner replaces icon, width stays, repeat clicks blocked.
- Disabled: explain why nearby if it is not obvious.
- Order in dialogs and forms: cancel, then primary on the right. Phone: full width, primary on top.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/button/ and https://ui.shadcn.com/docs/components/button

## Icon button
```
[ icon ]  32x32
```
- Ghost by default. Needs an accessible name and a tooltip with shortcut.
- Use only for widely known icons; otherwise add a label.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/button/

## Split button
```
[ Save | v ]
```
- Left runs the default action; right opens related actions. Two separate tab stops.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/

## Link
- Goes somewhere; a button does something. Underlined inside text.
- New tab only when leaving would lose work, and show an external icon.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/link/

## Toggle group
```
[ List | *Board* | Calendar ]
```
- 2 to 4 short views or modes. Exactly one selected, shown by fill and weight.
- Arrow keys move within the group. More than 4: use a select.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/radio/

## Toolbar
```
[view switch]        [Filter] [Sort] [...] [+ Primary]
```
- At most 2 visible actions, 1 primary, then overflow. One row, gap 8.
- On selection, swap to bulk actions with a count and clear button.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/
