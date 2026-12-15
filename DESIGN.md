# Design System — Stationery Ops

<!-- impeccable:design-schema 1 -->

## Palette

```
--bg: #f7f8fa           /* Cool-neutral workspace canvas */
--surface: #ffffff      /* Primary card, panel, and sidebar surface */
--surface-muted: #f4f5f7 /* Table header, secondary container, hover fill */
--border: #e5e7eb       /* 1px hairline dividers between rows, panels, and stats */
--control-border: #7d838e /* Form and secondary button border (>=3:1 against #ffffff) */
--text: #111318         /* Primary ink */
--text-muted: #5b616e   /* Labels, timestamps, and metadata */
--accent: #14161b       /* Primary charcoal CTA, active report tab, selection */
--accent-strong: #000000
--accent-soft: #eef0f3  /* Active navigation item tint */
--tier-rail: #111318    /* Narrow left workspace tier rail */
--tier-rail-text: #f9fafb
--tier-rail-muted: #9ca3af
--success-bg: #e7f6ee
--success-text: #0f6844
--warning-bg: #fef3dc
--warning-text: #854d0e
--danger-bg: #fdebec
--danger-border: #f3b7bc
--danger-text: #a11a26
--info-bg: #eaf2ff
--info-text: #1849a9
--focus: #1d4ed8
```

## Typography

- **Family**: `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` for all body, labels, headings, and tabular data.
- **Scale & hierarchy**:
  - `h1`: `1.5rem` (`24px`), weight `700`, tracking `-0.025em`.
  - Panel `h2`: `1rem` (`16px`), weight `600`, over full-width `1px` hairline rule.
  - Section `h3`: `0.75rem` (`12px`), uppercase, weight `700`, tracking `0.04em`.
  - KPI metric figures: `1.5rem` (`24px`), weight `700`, `font-variant-numeric: tabular-nums`.
  - Minimum UI text size: `0.75rem` (`12px`) across labels, badges, and table headers to preserve legibility on screen-shares.

## Spacing & Radius

- **Radii**: `6px` (`--radius-sm` for buttons, inputs, nav items), `10px` (`--radius` for panels and stat strips), `999px` (pills and progress tracks).
- **Elevation**: Soft `0 1px 2px rgba(17, 19, 24, 0.04)` paired with crisp `1px solid var(--border)` hairlines; no heavy shadows, gradients, or glass blur.

## Layout & Components

- **Two-tier left navigation**: `56px` dark tier switcher rail (`Admin`, `Zone`, `Branch`) paired with a `216px` white grouped sidebar (`Overview`, `Requests`, `Stock`, `Admin`) that preserves active office query params across scoped routes.
- **Slim top utility bar**: Compact horizontal demo switcher (`Demo view`, `Office`, `Demo actor`, `Reset demo data`) with inline restore feedback.
- **Collapsible horizontal stat strip**: Single container with vertical `1px` hairline dividers between KPIs (`7` on Admin/Zone, `4` on Branch without stock tracking, `4` on Inventory summary).
- **Request pipeline & stock health**: Multi-segment horizontal proportion bar linking to filtered queues; inline semicircular stock health gauges alongside numeric `Available` balances on `/inventory`.

## Do & Don't

- **Do** keep `1px` hairline rules and high-contrast ink over `#ffffff` carrying structure.
- **Do** right-align all numeric columns (`.num`) with `tabular-nums`.
- **Do** preserve `>= 24px` (`44px` on mobile) interactive target sizing and `3px solid` focus rings.
- **Don't** drop below `12px` (`0.75rem`) on functional UI copy.
- **Don't** add unrequested gradients, `backdrop-filter`, or heavy SaaS card nesting.
