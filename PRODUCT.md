# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Existing codebase: React 19, TypeScript, Vite, Vitest, Testing Library. Synthetic data behind typed repositories; no backend.

## Users

Primary audience for this surface: stakeholders in a walkthrough screen-share, evaluating the workflow and the BRD-driven delivery process. The demo also depicts the real operating roles: System Administrator, Admin Inventory Manager, Admin Approver, Zone Inventory Manager, Zone Approver, Branch Requester, Branch Receiver, Auditor.

## Product Purpose

A centralized stationery and office inventory demo for a three-tier office hierarchy (Branch → Zone → Admin). Requests move up the hierarchy, stock moves down, and every movement is traceable. Success is a stakeholder reading the whole request lifecycle and stock truth without explanation, in one sitting.

## Positioning

The hierarchy is the product mechanism: branch requests are fulfilled by their zone, zones replenish from admin, policy answers are explicit toggles, and stock changes land in an append-only ledger with before/after values. A generic inventory app cannot copy that without the office hierarchy and the BRD's open-question process.

## Operating Context

Browser-only demo on synthetic data. A demo bar switches role, office, and actor; "Reset demo data" restores fixtures. Filters and report selections live in the URL. Reports export CSV and print. No login, no server, no real office data.

## Capabilities and Constraints

Requests (draft → submit → decide → reserve → dispatch → receive → discrepancy → complete, plus cancel and replenish), catalog and office-scoped inventory, reasoned stock adjustments, purchase records, stock counts with variance posting, reports and KPIs, in-app notices, mock email, settings for policy toggles. Constraints: no authentication, no backend or database, no real procurement/provider integration, synthetic data only, quantities are whole units.

## Brand Commitments

None binding beyond the existing product name "Stationery Ops" and a calm, credible enterprise tone. No logo, palette, or type commitment was made by the user.

## Evidence on Hand

`BRD.txt`, `docs/specs/`, `docs/product/overview.md`, synthetic fixtures in `src/data/`, and a 371-test suite. There are no real customers, testimonials, press, benchmarks, or logos; future work must not fabricate them.

## Product Principles

1. The workflow is the product: every screen shows where a request or a stock item stands.
2. Auditability over decoration: every number traces to a ledger row or an event.
3. Policy is visible: decisions and toggles are first-class UI, not buried configuration.
4. Demo honesty: synthetic data is labelled, mocks are called mocks.
5. Calm density: operational clarity for a walkthrough, not visual noise.

## Accessibility & Inclusion

Keyboard reachable controls with visible focus, semantic tables and headings, live regions for async states, body text contrast at 4.5:1 and control boundaries at 3:1, and motion that respects reduced-motion. Screen-reader output is a known unverified gap.
