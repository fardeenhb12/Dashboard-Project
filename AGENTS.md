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

Always finish with all five:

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
- Add the `human-approved` label on your own judgment. Add it only when the human explicitly asks
  in this session and names the PR; the ask covers that PR only, never a future one. Without that
  ask, ask the human instead of adding the label or leaving the PR silently blocked, and record
  the ask in the PR under "Decisions".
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

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
