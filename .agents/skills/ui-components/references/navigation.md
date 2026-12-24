# Navigation

## Sidebar
```
Workspace v
Search      Ctrl K
> Home
> Projects          12
  SECTION NAME as sentence case
---
Settings
```
- 240 wide, collapses to 56 with tooltips. Items 32 high, icon 20, gap 8.
- Current item: fill plus weight. 2 levels at most. Phone: drawer.
- Ref: https://ui.shadcn.com/docs/components/sidebar

## Top bar
```
Parent / Current        [actions] [Primary]
```
- 48 high, sticky. Page identity left, actions right. Title truncates, actions never do.

## Tabs
```
Overview   Activity   Settings
========
```
- Peer views of one object. 2 to 7, short nouns. State in the URL. Scroll on phone.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/

## Breadcrumb
```
Home / ... / Project / Item
```
- Shows hierarchy, not history. Collapse the middle. Current item is not a link.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/

## Pagination
```
21-40 of 312        [<] [>]   Rows [20 v]
```
- Keep page, sort and filters in the URL.

## Command palette
```
[ Type a command or search...          ]
 Recent
  > Create project               C
 Navigate
  > Go to settings             G S
```
- Ctrl/Cmd K. Fuzzy match, grouped, keyboard only works, shows shortcuts.
- Ref: https://ui.shadcn.com/docs/components/command

## Stepper
```
(1) Account --- (2) Team --- (3) Done
```
- Real sequences only, 3 to 5 steps. Back keeps data. Phone: "Step 2 of 3".

## Tree
```
v Folder
    > Subfolder
    - File
```
- Indent 16. Right and left expand and collapse. Truncate names with full name on hover.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/treeview/
