# Contributing

This repository is a demo of a professional, spec-driven delivery process. The
process is enforced by GitHub rules, CI, and templates — not by memory.

## Setup

```bash
npm ci
npm run dev
```

## Ticket lifecycle

1. **Spec.** A feature area has a spec in `docs/specs/`. No spec, no feature.
2. **Ticket.** The spec is cut into issues with acceptance criteria, a test plan,
   and a spec link. A ticket without those stays in Backlog.
3. **Ready.** A human or the spec owner moves it to Ready.
4. **Claim.** Assign the issue to yourself and comment the branch name.
5. **Branch.** `<type>/<issue>-<slug>`, e.g. `feat/12-admin-shell`.
6. **PR.** Link the issue with `Closes #12`. Fill every template section.
7. **Review.** Required check `verify` must be green. Protected paths also need
   the `human-approved` label.
8. **Merge.** Squash, delete the branch. `npm run worklog` shows the line on
   `main`; nothing is written by a bot.

## Definition of done

- Acceptance criteria met, each one demonstrated in the PR.
- `npm run verify` passes; output pasted.
- Tests cover the new behavior and failed before the change.
- Docs and spec updated when behavior changed.
- Board card closed; `npm run worklog` shows the merge line.

## Protected paths

`AGENTS.md`, `CONTRIBUTING.md`, `docs/product/**`, `src/styles/tokens.*`,
`.github/**`, `scripts/**`, `package.json`, `package-lock.json`,
`eslint.config.js`, `tsconfig*.json`, `vite.config.*`, `vitest.config.*`.

A PR touching any of them fails the `guard` check until the `human-approved`
label is added. The human owns that decision. An agent adds the label only when
the human explicitly asks in that session and names the PR, and the agent
records the ask in the PR under "Decisions". Without an ask, the agent asks the
human rather than adding the label or leaving the PR silently blocked.
`CODEOWNERS` notifies the human; it does not gate, because
GitHub does not allow self-approval on a single account. The `pull_request`
trigger only completes; the decision runs from the default branch on
`workflow_run`, so a PR cannot rewrite the check that evaluates it.

## Merge rule

The PR author merges after green checks. The human approves protected-path PRs
with `human-approved`; if they ask an agent to add it for a named PR, that ask
covers only that PR.

## Agent notes

OpenCode and Antigravity work one at a time, never concurrently. Each session
ends with a commit, a push, an updated PR, and an issue comment. Session notes
live in `docs/status/opencode/` and `docs/status/antigravity/`; each agent owns
its own folder and never edits the other's.

**Readiness check, first session of each agent:** ask the agent to quote the
`## Never` section of the root `AGENTS.md`. Record pass or fail in that session's
note. A pass means the project contract is visible to the agent.

If Antigravity cannot read the root `AGENTS.md`, mirror it to `.agent/AGENTS.md`
and note the fact here. `.agent/` is gitignored, so record the restore step in
the session note rather than relying on the file being committed.

## Skills restore

Project skills are vendored and not committed. Restore with:

```bash
npx skills@latest add mattpocock/skills -a antigravity
```
