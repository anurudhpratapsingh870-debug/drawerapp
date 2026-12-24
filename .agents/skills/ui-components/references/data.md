# Data display

## Table
```
[ ] Name ^        Status     Owner     Amount  ...
[ ] Atlas         (Active)   Priya     1,200   ...
```
- Rows 36, compact 32. Sticky header. Text left, numbers right, tabular.
- Sort, filter and selection; bulk bar on selection. Row actions on hover and focus, always shown on touch.
- Loading, empty, no results and error states. Virtualise above a few hundred rows.
- Phone: list rows, not a squeezed table.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/table/ and https://ui.shadcn.com/docs/components/data-table

## List row
```
(icon) Title                      meta   ...
       One line of secondary text
```
- Whole row opens the item; inner controls work separately. 40 or 56 high.

## Card
```
| preview          |
| Title            |
| One line of text |
```
- Only for items worth scanning visually. Pad 16. One main click target.
- Ref: https://ui.shadcn.com/docs/components/card

## Badge
```
( o Active )   h20, 12px
```
- Status, not a button. Fixed meaning per colour, with text.
- Ref: https://ui.shadcn.com/docs/components/badge

## Avatar
- 20, 24, 32, 40. Initials fallback. Stack up to 3 then +N. Ref: https://ui.shadcn.com/docs/components/avatar

## Stat
```
Revenue
₹4,20,000
+8% vs last month
```
- Always state the period and comparison. Real data only. Locale number format.

## Accordion
```
> Advanced settings
```
- Secondary content. Header is a button. Show errors hidden inside. Ref: https://www.w3.org/WAI/ARIA/apg/patterns/accordion/

## Chart
- Pick by question: trend line, comparison bar, share stacked bar.
- Title, units, legend or direct labels, tooltip, empty state, table alternative. Bars start at zero.
