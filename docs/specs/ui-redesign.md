# UI redesign: the ledger world

Status: **shipped** in #112. Direction chosen through the Impeccable roll
(seed `cf98db4006460fc5`, code-led, Operate mode); references from Mobbin.

## Problem

The incumbent admin look was a blue-grey SaaS template: eleven sections in a
crowded top bar, a wall of equal cards for the seven indicators, mixed control
shapes, and no visual story for stock moving down the hierarchy. In a
stakeholder walkthrough the workflow had to be explained rather than read.

## Direction

A working stock ledger, not an admin template. Ink on warm paper, hairline
rules, oxide red where action is needed. The world lends only type, palette,
density, and one signature move; navigation and controls stay standard web ones.

- **Palette:** paper `#f4efe4`, surface `#fffdf7`, ink `#17140f`, muted ink
  `#5c5445`, rule `#d8cbb4`, oxide `#a33a2a`, bottle green `#1f5c3f`, ochre,
  brick, and an ink rail `#1b1813`.
- **Type:** one system sans, fixed rem scale, small-caps labels with wide
  tracking, tabular numerals for every figure.
- **Density:** ruled rows (about 40px), one 32px section rhythm, no shadows.
- **Signature:** the ruled account head (small-caps heading over a double rule)
  and the KPI band as one ruled summary row instead of cards.

## Shell

- Desktop: 232px ink rail, sticky and full height; brand at the top, sections
  in one vertical list, synthetic-data note pinned at the bottom.
- Mobile: the rail becomes a two-row header; the section list scrolls
  horizontally and keeps the oxide underline for the current section.
- Demo strip: ruled toolbar under the header, holding role, office, actor, and
  reset; the synthetic-data statement stays visible.

## Dashboard modules

1. **KPI band.** Seven cells on one ruled strip with 1px rules; label,
   tabular figure, unit, and a squared status tag. Two columns on mobile, four
   at 768, seven at 1100.
2. **Request pipeline.** New module: stage counts from the existing fixture
   (Submitted, Under Review, Approved, Partially Approved, Dispatched), with a
   proportional oxide bar per stage. Counts follow the zone filter, not the
   date range, and the caption says so.
3. **Exceptions.** Low stock rows carry Stockout/Low tags; pending requests
   stay a plain ruled list with zone and item count.
4. **Movements.** Signed quantities (+ / − / ±), tabular figures, direction as
   secondary text; the date, zone, and direction columns collapse on mobile,
   where the item cell carries the detail.

## Shared components

Panels read as account heads, not cards: top rule, small-caps heading, hairline
divider. Buttons and inputs are squared at 3px with a 1px ink border and a 3px
focus ring. Status pills are squared tags. Report tabs are underlined small
caps. The stock ledger, catalog, purchases, counts, and settings screens inherit
all of it through `.panel`, `.transactions-table`, `.btn`, and `.filter-field`.

## References

Mobbin screens that informed the modules (pattern, not composition):

- [Square inventory table](https://mobbin.com/screens/36ae5076-f9b4-488d-a3b9-ace1d89c8aba)
  — grouped rail, dense table, tinted availability states.
- [Shopify inventory](https://mobbin.com/screens/d9deb551-88bf-4c93-91b3-43ef6659ccef)
  — ruled dense table with committed top chrome.
- [Expensify expenses](https://mobbin.com/screens/8abb0b20-a5ec-4c87-b7e8-c97c47654dda)
  — ledger rows, right-aligned amounts, grouped rail counts.
- [Plausible Analytics](https://mobbin.com/screens/31977113-7b1c-4c90-87f2-61278d5309d6)
  — one-row KPI strip with the chart below, not cards.
- [Monarch forecasting](https://mobbin.com/screens/2c38738f-b722-4686-afae-383351f74f7c)
  — a single panel holding a ruled metric row above a table.
- [Plane project activity](https://mobbin.com/screens/66f35733-2957-45ee-b424-b991b2ce4d4f)
  — activity list with tight icon, action, and timestamp rhythm.
- [Klaviyo activity feed](https://mobbin.com/screens/f509ead5-2779-4937-b9fd-b0ad4760ba5a)
  — name + event + time rows on hairlines.

## Non-goals

- No data-model, workflow, or routing changes beyond the pipeline counts.
- No custom form controls, no modal patterns, no page-load choreography.
- No dark mode yet; the rail is the dark element.

## Acceptance

- `npm run verify` passes (373 tests at the time of writing).
- Impeccable detector reports no findings.
- Captures reviewed at 1440×900 and 390×844.
- `DESIGN.md` records the built tokens and component language.
