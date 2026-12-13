# Stationery Inventory Dashboard

A UX-led demo of a centralized stationery and office inventory system for a
three-tier office structure: Branch → Zone → Admin. Requests move up, stock moves
down, and every movement is traceable.

Built from `BRD.txt` as a spec-driven exercise: every feature starts as a spec,
becomes tickets, and lands through a reviewed PR.

## Status

M2 complete. Working demo on synthetic data:

- Admin, zone, and branch dashboards with URL-backed filters and drill links.
- Stationery catalog and office-scoped inventory.
- Request workflow end to end: draft → submit → decide (full, partial, reject) → reserve →
  dispatch → receive → discrepancy → complete, with cancellation, replenisment, timeline,
  notices, and the append-only stock ledger.
- Real list screens for requests, transfers, and the ledger.
- Reporting: KPI cards, eight reports, URL filters, CSV download, and print view.

M4 is complete for the demo (catalog management, stock adjustments and audit, purchase
records, stock counts, policy toggles, mock email, consumption forecast); the ticket table
is in `docs/specs/advanced.md`.

## Stack

React 19, TypeScript, Vite, Vitest, Testing Library, ESLint, Prettier.
Synthetic data behind a typed repository interface. No backend.

## Setup

```bash
npm ci
npm run dev
```

## Verify

```bash
npm run verify
```

Runs lint, typecheck, tests, the guard regression test, and build in order.
CI runs the same command.

## For agents

Read `AGENTS.md` first. Read `CONTRIBUTING.md` for the human process.
Session handoffs live in `docs/status/`; `npm run worklog` lists the last merges.

Project skills are not committed. Restore:

```bash
npx skills@latest add mattpocock/skills -a antigravity
```

## Docs map

| Path | What |
|---|---|
| `BRD.txt` | Source business requirements |
| `PRODUCT.md` | Product truth: users, purpose, constraints, principles |
| `DESIGN.md` | Built design system: tokens, type, components, rules |
| `docs/product/` | Overview, glossary, open questions |
| `docs/specs/` | Feature specs |
| `docs/adr/` | Architecture decisions |
| `docs/superpowers/specs/` | Process design |
| `docs/superpowers/plans/` | Implementation plans |
| `docs/status/` | Per-agent session notes; `npm run worklog` lists merges |

## License

Private demo. Not for redistribution.
