# Selection

## Checkbox
```
[x] Label          16 box, gap 8, label clickable
```
- Zero or more choices, applied on save. Parent shows mixed state.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/

## Radio group
```
(*) Option    short explanation
( ) Option
```
- One of 2 to 5, all visible. Stack vertically. Arrows move.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/radio/

## Switch
```
Setting name                 [ o=]
What turning it on does
```
- Applies immediately; show saved or revert with an error. Never inside a form that needs Save.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/switch/

## Slider
```
Label   o======O------   60%
```
- For approximate values. Always pair with the number; allow typing when precision matters.
- Ref: https://www.w3.org/WAI/ARIA/apg/patterns/slider/

## Tag input
```
[ (design x) (billing x) type...   ]
```
- Enter adds, Backspace removes last, duplicates rejected, wraps to new lines.
