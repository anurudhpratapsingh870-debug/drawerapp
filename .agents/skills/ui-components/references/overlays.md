# Overlays
All: close on Escape, return focus to the trigger, stay inside the viewport.

## Tooltip
```
 [ Archive   E ]
        v
```
- Short label only, no buttons. Delay 400ms, shows on focus too. Never the only way to learn something on touch.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/

## Popover
- Small interactive content near its trigger. 240 to 360 wide, pad 12.
- Ref: https://ui.shadcn.com/docs/components/popover

## Dropdown menu
```
| icon Rename        R |
| icon Duplicate       |
|----------------------|
| icon Delete (danger) |
```
- Items 32. Group with dividers, destructive last. One submenu level. Arrows and type-ahead.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/ and https://ui.shadcn.com/docs/components/dropdown-menu

## Context menu
- Shortcut to actions that are also available visibly. Same order as the dropdown.
- Ref: https://ui.shadcn.com/docs/components/context-menu

## Dialog
```
| Title                          x |
| body, scrolls                    |
|               [Cancel] [Primary] |
```
- 400, 560 or 720 wide. Trap focus. Never stack dialogs. Warn before losing input. Phone: full screen.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/

## Confirm dialog
```
| Delete "Q3 report"?              |
| This removes 12 files for good.  |
|          [Cancel] [Delete report]|
```
- Only for hard-to-undo actions; otherwise offer Undo. Focus starts on Cancel.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/

## Drawer
```
page                | Title      x |
page stays visible  | details      |
                    | [actions]    |
```
- View or edit one item while keeping the list. 400 to 560 wide. Phone: bottom or full screen.
- Ref: https://ui.shadcn.com/docs/components/sheet
