# Design: Spec-driven delivery process and dual-agent workspace

**Date:** 2026-12-07
**Status:** Draft for approval
**Repo:** https://github.com/fardeenhb12/Dashboard-Project (public, empty, `main` default)

## 1. Intent

Fardeen is a UX designer building the Centralized Stationery & Office Inventory
Management System described in `BRD.txt`, while learning UX practice in the open.
Two coding agents share this folder: OpenCode (this session) and Antigravity
(Gemini). The process must be professional enough to hand to an employer, and
transparent enough that either agent can pick up the other's work without asking.

The product itself is not yet the subject of this document. This document defines
the environment and the process the product will be built through.

## 2. Goals

1. Every unit of work exists as a GitHub issue (ticket) with acceptance criteria
   before code is written.
2. Every change reaches `main` through a reviewed pull request with passing checks.
3. A spec exists for each feature area before tickets are cut from it.
4. Either agent can determine, from the repo and GitHub alone, what changed, why,
   what was verified, and what is still open.
5. The workflow is enforced by tooling where possible (branch protection, CI,
   templates) rather than by memory or goodwill.
6. The process is documented well enough that a new contributor (human or agent)
   can follow it on day one.

## 3. Non-goals

- Building product features. This phase delivers process, repo scaffolding, and
  the first two specs.
- Multi-user collaboration features in the product.
- Hosting, cloud infrastructure, or procurement integration.
- A custom project-management tool. GitHub Projects is the board.

## 4. Anti-goals (failures even if the system "works")

- Direct commits to `main`.
- Tickets without acceptance criteria or a linked spec.
- An agent editing the other agent's session notes.
- A green build hiding a failing test, or a check disabled to make a PR pass.
- Secrets in the repository.
- One giant PR spanning several tickets.
- Two agents working the same ticket at once.

## 5. Constraints and facts

- `gh` is not installed; Homebrew is absent; no SSH keys. Git HTTPS works via an
  existing credential helper (verified with `git ls-remote` / `git credential fill`).
- No git identity is configured on this machine.
- Antigravity reads `~/.gemini/config/AGENTS.md` plus project `.agent/skills`;
  OpenCode reads `~/.config/opencode/AGENTS.md` plus `~/.config/opencode/skills`.
  The two global files are mirrored copies and are not to be edited separately.
- Matt Pocock's 40 skills are installed under `.agents/skills/` for Antigravity.
  The pipeline will use `to-spec`, `to-tickets`, `implement-spec`, `code-review`,
  `diagnose`/`diagnosing-bugs`, and `writing-plans`.
- The BRD is a business document, not a UX spec. It contains §16 open assumptions
  (branch stock tracking, approval authority, allocation policy, procurement scope,
  consumption tracking, emergency requests, physical verification, multi-unit).
- Stack is decided: React + TypeScript + Vite with a mock-data layer (§7.10).

## 6. Approaches considered

**A. GitHub as single source of truth (chosen).** Git and GitHub hold all state:
specs and ADRs in the repo, tickets in issues, board in Projects v2, sync through
branches and PRs. Agents use `git` and `gh`. Trade-off: setup cost and discipline;
benefit: tool-agnostic, auditable, nothing proprietary.

**B. Repo-only board.** Issues and a markdown board live in the repo; no Projects,
no CI gates. Cheaper, but no automation and a weaker audit trail. Rejected: the
brief explicitly asks for a proper GitHub board.

**C. Agent-native automation (GitHub MCP + hooks).** Both agents connect through
the GitHub MCP server with a PAT, and hooks auto-post comments and move cards.
Strong automation, but two MCP configs, token-on-disk exposure, and harder
debugging. Rejected as the backbone; one element (auto-logging on merge) is kept.

## 7. Decided design

### 7.1 Repository shape

```
AGENTS.md                     project rules for both agents (authoritative)
CONTRIBUTING.md               the process, written for humans
README.md                     product + environment overview
BRD.txt                       source business requirements (unchanged)
.github/
  ISSUE_TEMPLATE/{feature,bug,design,decision}.yml
  PULL_REQUEST_TEMPLATE.md
  CODEOWNERS
  workflows/ci.yml
  workflows/guard-trigger.yml  untrusted trigger on pull_request
  workflows/guard.yml          trusted gate, runs on workflow_run
docs/
  superpowers/specs/          design docs (this file)
  specs/                      product specs, one per feature area
  adr/                        architecture decision records
  product/                    BRD distillation, UX principles, glossary
  status/
    opencode/                 session notes (agent-owned)
    antigravity/              session notes (agent-owned)
scripts/verify.sh             single entry point: lint, typecheck, test, guard, build
scripts/guard.sh              protected-path decision, run from the base branch
scripts/guard.test.sh         guard regression tests (rename and label cases)
scripts/setup-github.sh       labels, milestones, ruleset, repo settings, board
scripts/worklog.sh            merged history from git
```

### 7.2 Ticket model

- One issue per independently reviewable change, sized to one PR.
- Required fields: context, scope, out of scope, acceptance criteria, test plan,
  spec link, verification commands.
- Templates: `feature` (default), `bug`, `design`, `decision` (ADR proposal).
- Labels: `type:*` (feature, bug, design, chore, docs, spec), `area:*` (dashboard,
  requests, inventory, reports, design-system, process), `priority:p0|p1|p2`.
- Milestones map to BRD phases: M0 Process, M1 Core inventory & org, M2 Request
  workflow, M3 Transparency & reporting, M4 Advanced control.
- A ticket is only "Ready" when it has acceptance criteria and a spec link.

### 7.3 Board

GitHub Projects v2, one project: **Dashboard Project**.
Columns: Backlog → Ready → In Progress → In Review → Done.
Built-in workflows, enabled in the project UI: item added → Backlog; pull
request linked to an issue → In Progress; item closed → Done. In Review stays
manual, because GitHub offers no built-in workflow for review requested. The
GraphQL API has no mutation to enable a built-in workflow, so
`scripts/setup-github.sh` verifies the three and names the UI step instead of
pretending to configure them. Auto-add uses the project filter `is:issue
is:open`, also a UI setting.
Ownership rule: an issue is claimed by assigning it and commenting the branch name.
Only the assignee works it. Unassigned issues are fair game.

### 7.4 Branch, commit, PR, merge

- Branch: `<type>/<issue>-<slug>`, e.g. `feat/12-admin-dashboard-shell`.
- Commits: conventional style with the issue number in the body (`Refs #12`).
- PR: links the issue (`Closes #12`), uses the template, includes screenshots for
  UI changes, and lists the exact verification commands and their output.
- Merge: squash only, branch deleted. Linear history on `main`. The ruleset sets
  `allowed_merge_methods: ["squash"]`, and the repository disables merge commits
  and rebase merges.
- `main` protection: require PR, require CI checks, require branch up to date,
  no force push, no deletion. Direct pushes blocked for everyone.
- Who merges: the PR author merges after green checks. Protected paths —
  `AGENTS.md`, `CONTRIBUTING.md`, `docs/product/**`, `src/styles/tokens.*`,
  `.github/**`, `scripts/**`, `package.json`, `package-lock.json`,
  `eslint.config.js`, `tsconfig*.json`, `vite.config.*`, `vitest.config.*` —
  trigger a CI check that fails unless the PR carries the `human-approved` label.
  The list includes the check definitions themselves, so a PR cannot weaken
  `verify` or `guard` in the same change that needs them. `CODEOWNERS` is a
  notification helper only; on a single account it cannot gate, because GitHub
  forbids self-approval.
- Enforcement is a repository ruleset on `main`: PR required, checks `verify` and
  `guard` required, no force push, no deletion, admins included. No bypass actors:
  GitHub rejects the Actions integration as a bypass actor on a user-owned repo,
  so the worklog is generated instead of committed (§7.6). `guard` runs on
  `workflow_run` for `guard-trigger`: GitHub reads `guard.yml` from the default
  branch, checks out `main`, reads the changed-file list and labels from the API,
  and posts its status to the PR head SHA. The `pull_request` trigger from the PR
  head only completes; it makes no decision. If a PR deletes or disables the
  trigger, the required status is never posted and the merge is blocked. A PR
  cannot rewrite the workflow that evaluates it, and renaming a file cannot hide
  it. `pull_request_target` is not used: since 2026-12-03 every run of that event
  fails at startup with zero jobs.
- The label gate is soft. GitHub records which account added the label, but both
  agents and the human use one account, so it cannot tell them apart. Delegation
  must be written in a PR comment; `AGENTS.md` forbids agents from adding the
  label without it.

### 7.5 Spec pipeline (the "specwise" process)

1. **Distil** — BRD → `docs/product/overview.md` (scope, hierarchy, roles,
   statuses, KPIs) and `docs/product/open-questions.md` from BRD §16.
2. **Spec** — per feature area, `to-spec` produces `docs/specs/<area>.md`:
   user stories, flows, data, states (empty, loading, error, partial), edge cases,
   acceptance criteria, out-of-scope.
3. **Ticket** — `to-tickets` cuts the spec into issues with acceptance criteria.
4. **Implement** — `implement-spec` works one ticket on its branch.
5. **Review** — `code-review` against the spec, then PR checks.
6. **Log** — `npm run worklog` prints the merged history from git.

Specs are versioned with the code; a changed spec is its own PR.

### 7.6 Agent synchronization protocol

Agents are used **one at a time** (token/usage limits decide which). Work is
serial, so the protocol is a handoff contract, not a locking scheme. No worktrees;
one working tree is correct.

Authoritative rule in root `AGENTS.md`, mirrored nowhere else:

- **Before work:** `git pull --rebase`, run `npm run worklog`, read the issue,
  its spec, and open PRs touching the same area.
- **Claim:** assign the issue, move the card, comment the branch name.
- **During work:** do not edit files owned by an open PR from the other agent.
- **Finish:** push branch, open PR, run `scripts/verify.sh`, paste results, move
  the card, leave a session note in the agent's own `docs/status/<agent>/` file.
- **Handoff:** a ticket left unfinished gets a comment on the issue with what is
  done, what is left, and the branch name. The issue is unassigned until claimed.
- **Never:** push to `main`, rewrite shared files without a ticket, touch the other
  agent's session notes, or leave uncommitted work at the end of a session.
- **End of session, always:** commit, push the branch, open or update the PR, and
  post an issue comment: done / left / branch / next command. Uncommitted work is
  the only unrecoverable state, so it is forbidden.
- **Conflicts:** none expected, because sessions are serial. If one agent finds a
  dirty tree it did not create, it stops and reports instead of guessing.

**Readiness check:** the first session of each agent must quote the `## Never`
section of the root `AGENTS.md` and record pass or fail in its session note. Do
not assume an agent reads the project file because it reads a global one.

The worklog is generated, not committed: `npm run worklog` prints the
first-parent history of `main`, one line per squash-merged PR
(`2026-12-07 | a1b2c3d | feat: admin shell (#12)`). A bot cannot append to a
protected `main` without a bypass actor, and GitHub does not allow the Actions
integration as a bypass actor on a user-owned repository. Generation from git
keeps the record truthful and conflict-free.

### 7.7 CI

`ci.yml` on PR and `main`: install → lint → typecheck → unit tests → build.
Node 24, npm cache. Checks are required by branch protection. Playwright smoke
tests are added once the first screen exists (later ticket, not now).

### 7.8 Verification

`scripts/verify.sh` runs the project's real checks in order and fails fast:
lint, typecheck, unit tests, build. Agents must paste its output in the PR.
Until the stack is chosen, the script is a stub that exits non-zero with a clear
message — it must never silently pass.

### 7.9 Auth and identity (prerequisite, human step)

- Install GitHub CLI standalone (no Homebrew, no sudo) into `~/.local/bin` and
  verify `gh --version`.
- Authenticate with a fine-grained or classic PAT (`repo`, `workflow`,
  `read:org`, `project`) via `gh auth login --with-token`. Token stays in the
  macOS keychain, never in the repo.
- Set repo-local git identity: `fardeenhb12` and
  `115166125+fardeenhb12@users.noreply.github.com` (noreply, no personal email).
- Both agents invoke the same `gh` binary; no per-agent credentials.

### 7.10 Stack

- React 19 + TypeScript + Vite. App shell with React Router.
- State: local component state plus React Query for server-shaped mock data. No
  global store until a ticket proves it is needed.
- Styling: plain CSS modules and CSS custom properties for design tokens. No UI
  kit before the design system ticket.
- Tests: Vitest + Testing Library; Playwright smoke added with the first screen.
- Quality: ESLint (flat config) + Prettier; `tsc --noEmit` for typecheck.
- Data: synthetic fixtures behind a typed repository interface, so a real API can
  replace it without touching screens.
- Node 24 (installed); npm 11 (installed).

## 8. What the builder decides

- Exact issue-template field wording and YAML syntax.
- Actions versions and cache details.
- Whether to scaffold a minimal app shell now (to make CI non-trivial) or land it
  with the first feature ticket.
- File and label wording, within the taxonomy above.

## 9. Risks

- Public repo, demo scope: no real office data, no colleague names, no internal
  screenshots. Synthetic fixtures only. A leaked credential is the only real risk;
  the token lives in the keychain, never in the tree.
- Two agents + one human can still collide on the same file. The claim protocol
  and PR-linked cards are the mitigation; it is not a lock.
- Token scope creep: a PAT with `project` and `repo` can do real damage. Keep it
  scoped, revoke when done.
- Branch protection cannot be configured without `gh` auth; it is part of M0.

## 10. Success criteria

1. `gh` authenticated; `main` protected; CI green on an empty-but-valid PR.
2. Board exists with five columns and auto-moves verified on a test issue.
3. First real spec (`admin-dashboard`) exists and cuts into tickets.
4. Each agent completes one ticket independently, and the other can state what
   changed by reading the WORKLOG and PR alone.
5. `docs/product/open-questions.md` records every BRD §16 assumption with an owner.

## 11. Open questions for Fardeen

1. **Answered: stack.** Real web app. React 19 + TypeScript + Vite (§7.10).
2. **Answered: public.** Demo project, no confidential data. Public gives unlimited
   Actions and free branch protection. Synthetic data rule stays (§9).
3. **Answered: serial use.** One agent at a time, chosen by token budget. No
   worktrees; handoff is commit + push + PR + issue comment (§7.6).
4. **Answered: merge rule.** Agents merge routine green PRs. Protected paths need
   the `human-approved` label, checked in CI. Soft gate by design (§7.4).
