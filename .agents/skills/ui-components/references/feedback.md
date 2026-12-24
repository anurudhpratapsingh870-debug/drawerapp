# Feedback

## Toast
```
| ok  Project archived      [Undo]  x |
```
- Confirms a result. Bottom right, max 3, about 5s, pauses on hover.
- Never the only place for an error that needs action.
- Ref: https://ui.shadcn.com/docs/components/sonner

## Inline alert
```
| ! Payment failed. Update the card.  [Update] |
```
- Sits beside the thing it concerns. Stays until resolved.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/alert/

## Banner
- Page or account wide, below the top bar. One at a time.

## Progress
```
Importing 45 of 120     =====------   [Cancel]
```
- Use when amount is known. Ref: https://ui.shadcn.com/docs/components/progress

## Spinner
- Unknown wait inside a control or small area. Show only after about 300ms.

## Skeleton
```
[##########      ]
[######          ]
```
- Matches the final layout so nothing jumps. Keep old data visible while refreshing.
- Ref: https://ui.shadcn.com/docs/components/skeleton

## Empty state
```
        No invoices yet
  Invoices appear after your first sale.
          [Create invoice]
```
- Separate copy for first use, no search results and no permission.

## Error state
```
     Couldn't load projects
  Check your connection and try again.
            [Retry]
```
- What happened and what to do. Keep the user's input. No raw stack traces.
