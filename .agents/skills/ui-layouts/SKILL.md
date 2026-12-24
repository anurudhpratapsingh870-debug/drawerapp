---
name: ui-layouts
description: Wireframes for screen types and responsive behaviour. Use when composing or redesigning a screen.
---
Every signed-in screen sits in one app shell.

## App shell
```
|sidebar| top bar                        |
| 240   | content (pad 24) | panel 320   |
```
Phone: sidebar becomes a drawer, panel a full screen.

## List or table
```
Title                              [+ New]
[Search] [Filter] [Sort]           [View]
table
pagination
```
## Detail
```
Parent / Item              [Edit] [...]
main content (max 720)   | properties
activity                 | (5 key, rest closed)
```
## Dashboard
```
Title                        [date range]
[stat] [stat] [stat]
[main chart                             ]
[needs attention]    [recent activity   ]
```
Only numbers that lead to a decision.

## Form and settings
```
section nav | Section title
            | one column, max 560
            | fields
            |            [Cancel] [Save]
```
## Canvas or editor
```
top bar: name | modes | share
tools |        canvas        | inspector
zoom (bottom left)
```
The canvas gets the most space. Inspector matches the selection.

## Gallery
```
Title  [search]
filters
[card] [card] [card]
```
Columns: 1 phone, 2 tablet, 3 to 4 desktop.

## Sign in and onboarding
One centred column, max 400, one task per step, skip where optional.

## Every layout
Define loading, empty, error, no permission, long content and many items before building.
