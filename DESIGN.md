---
name: Stationery Ops
description: A working stock ledger for a three-tier office inventory demo.
colors:
  paper: "#f4efe4"
  surface: "#fffdf7"
  paper-muted: "#ece4d4"
  rule: "#d8cbb4"
  ink: "#17140f"
  ink-muted: "#5c5445"
  oxide: "#a33a2a"
  oxide-deep: "#7f2a1e"
  oxide-soft: "#f4e3dc"
  bottle: "#1f5c3f"
  bottle-soft: "#e3efe6"
  ochre: "#7a4a0a"
  ochre-soft: "#f6ead2"
  brick: "#8f2418"
  brick-soft: "#f7e2df"
  rail: "#1b1813"
  rail-text: "#efe7d6"
  rail-muted: "#a89d8a"
typography:
  body:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "0.6rem"
    fontWeight: 600
    letterSpacing: "0.13em"
  heading:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "1.55rem"
    fontWeight: 650
    letterSpacing: "-0.015em"
  figure:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "1.9rem"
    fontWeight: 600
    letterSpacing: "-0.02em"
rounded:
  sm: "2px"
  md: "3px"
  lg: "4px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  section: "32px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "7px 11px"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "#f7f1e3"
    rounded: "{rounded.md}"
    padding: "7px 11px"
  button-primary-hover:
    backgroundColor: "{colors.oxide-deep}"
    textColor: "#ffffff"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "7px 8px"
  panel:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "0px"
  kpi-cell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "0px"
    padding: "14px 16px"
  pipeline-stage:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "0px"
    padding: "12px 14px"
---

## Overview

The interface reads as a well-kept stock ledger: warm paper, ink, hairline
rules, and one oxide-red mark where action is needed. The world is Operate mode
— precision and restraint, familiar web controls, density that suits a
walkthrough. The signature is the ruled account head (small-caps heading over a
double rule) and the KPI band as one ruled strip instead of a card wall.

## Colors

Paper is the ground; the working surface is a slightly lighter sheet. Ink is the
only strong text color. Oxide red is reserved for primary action, current
selection, links, and the pipeline bars; bottle green marks settled or incoming
quantities; ochre is a warning; brick is critical. The ink rail is the one dark
region and carries no accent beyond the active section's oxide edge.

- Body text is ink on paper; secondary text is muted ink, never a grey that
  belongs to no hue.
- Status tags tint their background from their hue (green, ochre, brick) and
  keep the hue as text.
- Selection is oxide with white text; the caret is oxide.

## Typography

One system sans for everything. The scale is fixed in rem: 1.55 heading, 1.9
figure, 0.875 body, 0.6–0.72 labels. Labels are uppercase with 0.12–0.16em
tracking; headings are sentence case with tight tracking. Every quantity,
balance, and count uses `font-variant-numeric: tabular-nums`. Prose stays under
75 characters; tables run denser by design.

## Layout

- Desktop: 232px ink rail, sticky, full height; content column up to 1320px.
- Tablet: rail becomes a top header; KPI band four columns; pipeline five.
- Mobile: two-row header (brand, then a horizontally scrolling section list);
  KPI band two columns with the last cell spanning the row; pipeline two
  columns with the last stage spanning; tables drop date, zone, and direction
  columns and carry the detail under the item.
- Vertical rhythm: 32px between sections, more space above a heading than
  below it; panel padding is vertical only because panels are ruled sections,
  not boxes.

## Elevation & Depth

There are no shadows. Depth comes from rule weight: a 1px rule between rows, a
2px top rule on the KPI band and pipeline, a 3px double rule under page headings
and above the demo strip. The only layering is the sticky rail and header, which
stay above content without a shadow.

## Shapes

Controls are squared at 3px, tags at 2px, the rail and panels at 0. Circles are
not used except the native radio and status glyphs. Icons are text or native
marks; there is no icon set in this demo.

## Components

- **Rail:** ink ground, 0.78rem uppercase links, 2px oxide left edge for the
  current section, synthetic-data note pinned at the bottom.
- **Demo strip:** ruled toolbar; uppercase micro-labels over selects; the reset
  action is a secondary button.
- **Page head:** h1 at 1.55rem over a 3px double ink rule; filters sit to the
  right at the same baseline.
- **KPI band:** one surface, 1px gutters, top 2px ink rule; label, figure,
  unit, status tag; hover tints the cell oxide-soft.
- **Pipeline:** five cells, stage label, tabular count, proportional oxide bar
  over a muted track.
- **Tables:** 0.6rem uppercase headers on a 1px ink rule, hairline row rules,
  right-aligned `num` cells, hover tint, signed quantities.
- **Buttons:** 1px ink-grey border, 3px radius; primary is ink with paper text
  and oxide-deep on hover; focus is a 3px oxide ring.
- **Inputs:** paper surface, 1px control border, 3px radius, oxide focus ring.
- **Status:** squared tinted tags, uppercase, 0.58rem; never pills.
- **Panels:** no background or border box; a 1px top rule, small-caps heading,
  hairline divider.

## Do's and Don'ts

- Do let rules carry structure; do not add cards, shadows, or rounded boxes.
- Do keep one accent doing real work (action, selection, links, pipeline);
  do not decorate with it.
- Do right-align and tabulate every figure; do not center numeric columns.
- Do keep standard web controls and navigation; the world lends type, palette,
  density, and the ruled signature only.
- Do use status tags sparingly and as words a user would say ("Stockout",
  "Low", "Needs attention").
- Don't use gradients, glass, icon tiles, emoji icons, or page-load motion.
- Don't wrap sections in cards or nest bordered boxes.
- Don't introduce a display face or a second accent color.
