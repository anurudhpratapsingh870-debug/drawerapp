---
name: ui-components
description: Detailed specs for every UI component. Use when creating, changing or reviewing a component.
---
Read only the file that holds your component.

| File in references/ | Components |
|---|---|
| actions.md | Button, Icon button, Split button, Link, Toggle group, Toolbar |
| inputs.md | Field, Text input, Textarea, Search, Number, Select, Combobox, Date picker, File upload |
| selection.md | Checkbox, Radio group, Switch, Slider, Tag input |
| navigation.md | Sidebar, Top bar, Tabs, Breadcrumb, Pagination, Command palette, Stepper, Tree |
| overlays.md | Tooltip, Popover, Dropdown menu, Context menu, Dialog, Confirm dialog, Drawer |
| feedback.md | Toast, Inline alert, Banner, Progress, Spinner, Skeleton, Empty state, Error state |
| data.md | Table, List row, Card, Badge, Avatar, Stat, Accordion, Chart |

## Every component must have
Purpose, anatomy, sizes, variants, states (default, hover, focus-visible, active, selected, disabled, loading, error, where they apply), keyboard behaviour, long-content behaviour, phone behaviour and a /ui-kit entry in both themes.

Focus ring: 2px accent, 2px offset.

## Component not listed
Write the same items first, get approval, add it here, then build.

## Build
Reuse the project's library. If none exists and the stack is React, use shadcn/ui on accessible primitives.
