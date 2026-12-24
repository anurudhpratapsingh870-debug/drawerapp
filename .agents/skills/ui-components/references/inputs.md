# Inputs

## Field (wraps every input)
```
Label                 (optional)
[ control                      ]
Help text, or error with icon
```
- Label always visible, gap 6. Placeholder is an example, never the label.
- Validate on blur or submit, clear the error as soon as it is fixed.
- On failed submit, focus the first invalid field. Keep what the user typed.
- Width hints at expected length.

## Text input
```
[ icon? | value                | clear? ]  h32, pad 10, border-control
```
- Correct type, autocomplete and phone keyboard. Never block paste.
- Read-only differs from disabled: it can be focused and copied.
- Ref: https://ui.shadcn.com/docs/components/input

## Textarea
- At least 3 rows, grows to 10 then scrolls. Counter only near a limit.
- Ref: https://ui.shadcn.com/docs/components/textarea

## Search
```
[ Q  Search projects...        x | Ctrl K ]
```
- Debounce about 250ms. Escape clears. No results names the query and offers a reset.

## Number
```
[ prefix | 1,250.00 | unit ]
```
- Right aligned in tables. Format on blur. Scroll wheel must not change values.

## Select
```
[ Selected value            v ]
  | * Option one              |
  |   Option two              |
```
- 5 to 15 fixed options. Fewer: radios. More: combobox. Menu at least as wide as trigger.
- Ref: https://ui.shadcn.com/docs/components/select

## Combobox
```
[ type to filter           v ]
  | match  · secondary info  |
  | + Create "text"          |
```
- Arrows move, Enter picks, Escape closes. Loading, empty and error rows. Virtualise long lists.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/ and https://ui.shadcn.com/docs/components/combobox

## Date picker
```
[ 12 Jan 2027        cal ]
  Today | Next week     < Month >  grid
```
- Typing allowed. Unambiguous format in the user's locale. Show time zone when time matters.
- Ref: https://ui.shadcn.com/docs/components/date-picker

## File upload
```
+ - - - - - - - - - - - - - - - +
|  Drop files or  [Browse]      |
|  Types and size limit         |
+ - - - - - - - - - - - - - - - +
 name.pdf   ====60%====    x
```
- Per-file progress, retry and remove. State limits before upload.
