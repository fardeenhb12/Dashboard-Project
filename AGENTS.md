# Agent Protocol

This file is the contract for every coding agent working in this repository:
OpenCode and Antigravity alike. Read it before touching anything.

## Project

Centralized Stationery & Office Inventory Management System — a demo dashboard
built from `BRD.txt`. React 19 + TypeScript + Vite. Synthetic data only.

- Business requirements: `BRD.txt`
- Process design: `docs/superpowers/specs/2026-12-07-process-and-agent-collaboration-design.md`
- Product summary: `docs/product/overview.md`
- Board: GitHub Projects, "Dashboard Project"

## Before work

1. `git switch main && git pull --rebase`
2. Run `npm run worklog` — the last merged changes, one line each.
3. Pick a board ticket in **Ready** with acceptance criteria and a linked spec.
   Unassigned means available.
4. Claim it: assign the issue to yourself and comment the branch name you will use.
5. Read the issue, its spec, and any open PR touching the same area.

## During work

- One ticket, one branch: `<type>/<issue>-<slug>`, e.g. `feat/12-admin-shell`.
- Commit in coherent units. Reference the issue: `Refs #12`.
- Do not edit files that an open PR from the other agent owns.
- Do not edit the other agent's notes in `docs/status/<agent>/`.
- Keep the ticket's scope. New scope gets a new issue.

## End of session

Always finish with all four:

1. Commit and push the branch.
2. Open or update the PR. Link the issue with `Closes #12`.
3. Run `npm run verify` and paste the real output in the PR.
4. Comment on the issue: done / left / branch / next command.
5. Write a session note in `docs/status/<agent>/YYYY-MM-DD-<ticket>.md`:
   done / left / branch / next command. Commit it with the work.

Uncommitted work is forbidden at session end. It is the only state the next
agent cannot recover.

## Never

- Push to `main`. It is protected and will reject you.
- Force-push any branch.
- Add the `human-approved` label. Only the human adds it.
- Commit secrets, tokens, `.env` files, or real office data.
- Skip `npm run verify` or paste output you did not run.
- Edit `.agents/skills/**` or `.agent/skills/**`. They are vendored tooling.
- Merge a PR whose required checks are not green.

## Verification

`npm run verify` runs lint, typecheck, test, and build in order and fails fast.
It is the only accepted proof. "Looks right" and "should work" are not evidence.
If a check cannot run, say so in the PR under "Unverified or risky".

## When rules conflict

A direct instruction from the human wins. Otherwise: spec > plan > this file.
Record the decision in the PR under "Decisions".
