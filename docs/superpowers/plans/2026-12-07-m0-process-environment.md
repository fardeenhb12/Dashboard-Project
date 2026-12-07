# M0: Process and Agent Workspace — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn an empty GitHub repo into an enforced, spec-driven workspace where OpenCode and Antigravity hand off work through tickets, specs, PRs, and CI.

**Architecture:** GitHub is the single source of truth. Process rules live in `AGENTS.md`; enforcement lives in branch protection, required CI checks, and two small workflows (protected-path gate, worklog). Product work starts only after M0.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest, ESLint, Prettier, GitHub Actions, GitHub CLI (`gh`), GitHub Projects v2.

**Spec:** `docs/superpowers/specs/2026-12-07-process-and-agent-collaboration-design.md`

## Global Constraints

- Repo: `fardeenhb12/Dashboard-Project`, public, default branch `main`.
- Node 24, npm 11. macOS arm64. Shell: zsh.
- Branch names: `<type>/<issue>-<slug>`. Commits: conventional, issue in body.
- Direct pushes to `main` are forbidden after Task 7.
- No secrets in the tree. `GH_TOKEN` never printed.
- All sample data synthetic. No real office names, people, or screenshots.
- Verification entry point: `npm run verify` (lint, typecheck, test, build).
- Protected paths: `AGENTS.md`, `CONTRIBUTING.md`, `docs/product/**`, `src/styles/tokens.*`.
- Do not edit `.agents/skills/**` or `.agent/skills/**`; they are vendored tooling.

## Review Focus

1. **Worklog loop.** The worklog workflow commits to `main`; if it reacts to its own commit, it loops forever. Test: after the first run, assert no second run is queued (Task 8).
2. **Protection bypass.** A direct push must fail once protection is on. Test: attempt a direct push, expect rejection (Task 7).
3. **Silent verification.** `verify.sh` must never pass while checks are absent. Test: run it before the app exists, expect non-zero (Task 5).
4. **Guarded path without label.** A PR touching `AGENTS.md` must fail the gate; adding `human-approved` must turn it green (Task 8).
5. **Fresh-clone parity.** A clean clone must install and verify identically. Test: temp clone, `npm ci`, `npm run verify` (Task 6).
6. **Token scope.** `gh` without `project` scope cannot build the board. Test: `gh auth status` lists required scopes before Task 7 runs.

---

### Task 0: Install and authenticate GitHub CLI

**Files:** none in repo. Writes `~/.local/bin/gh`.

**Interfaces:**
- Produces: `gh` on `PATH`, authenticated for `fardeenhb12` with scopes `repo`, `workflow`, `read:org`, `project`.

- [ ] **Step 1: Download the latest standalone binary**

```bash
GH_TAG=$(curl -fsSL https://api.github.com/repos/cli/cli/releases/latest | python3 -c 'import sys,json;print(json.load(sys.stdin)["tag_name"])')
curl -fsSL -o /tmp/gh.zip "https://github.com/cli/cli/releases/download/${GH_TAG}/gh_${GH_TAG#v}_macOS_arm64.zip"
unzip -oq /tmp/gh.zip -d /tmp/gh
install -m 755 /tmp/gh/gh_*/bin/gh ~/.local/bin/gh
```

- [ ] **Step 2: Verify install**

Run: `gh --version`
Expected: version line, exit 0.

- [ ] **Step 3: Human step — authenticate**

The human runs, in their own terminal (the executor stops and asks first):

```bash
gh auth login -h github.com -s repo,workflow,read:org,project -w
```

- [ ] **Step 4: Verify scopes**

Run: `gh auth status`
Expected: `Logged in to github.com account fardeenhb12` and token scopes include `project`, `repo`, `workflow`.

- [ ] **Step 5: Verify repo access**

Run: `gh repo view fardeenhb12/Dashboard-Project --json name,visibility,defaultBranchRef`
Expected: `"visibility":"PUBLIC"`, default branch `main`.

---

### Task 1: Initialize the repo and push `main`

**Files:**
- Create: `.gitignore`
- Track: `BRD.txt`, `docs/superpowers/specs/2026-12-07-process-and-agent-collaboration-design.md`, `docs/superpowers/plans/2026-12-07-m0-process-environment.md`, `skills-lock.json`

**Interfaces:**
- Produces: a git repo whose `origin/main` exists, so later tasks can branch and open PRs.

- [ ] **Step 1: Write `.gitignore`**

```gitignore
node_modules/
dist/
coverage/
.DS_Store
*.local
.env
.env.*
.agent/
.agents/
```

- [ ] **Step 2: Initialize and set repo-local identity**

```bash
git init -b main
git config user.name "fardeenhb12"
git config user.email "115166125+fardeenhb12@users.noreply.github.com"
git remote add origin https://github.com/fardeenhb12/Dashboard-Project.git
```

- [ ] **Step 3: Verify ignored tooling and tracked files**

Run: `git status --short`
Expected: `BRD.txt`, `docs/`, `skills-lock.json` listed; no `.agent/`, no `.agents/`, no secrets.

- [ ] **Step 4: First commit**

```bash
git add .gitignore BRD.txt docs skills-lock.json
git commit -m "chore: initialize workspace with BRD, design doc, and M0 plan"
```

- [ ] **Step 5: Push and verify**

```bash
git push -u origin main
```
Run: `git ls-remote origin main`
Expected: one SHA, matches `git rev-parse HEAD`.

---

### Task 2: Root instructions — `AGENTS.md`, `CONTRIBUTING.md`, `README.md`

**Files:**
- Create: `AGENTS.md`, `CONTRIBUTING.md`, `README.md`

**Interfaces:**
- Produces: `AGENTS.md` sections `## Before work`, `## During work`, `## End of session`, `## Never`, read by both agents. Produces the verification contract `npm run verify`.

- [ ] **Step 1: Write `AGENTS.md`**

Content requirements (exact headings, plain prose, no filler):

- Project one-liner and link to spec, BRD, board.
- `## Before work`: pull, read `docs/status/WORKLOG.md`, claim ticket by assigning it and commenting the branch name, read the linked spec.
- `## During work`: one ticket, one branch, `<type>/<issue>-<slug>`; never edit files owned by another open PR; never edit the other agent's `docs/status/<agent>/` notes.
- `## End of session`: commit, push, open or update PR, post issue comment with done / left / branch / next command; no uncommitted work.
- `## Never`: push `main`, force-push, add `human-approved` label, commit secrets, skip `npm run verify`, edit `.agents/skills/**`.
- `## Verification`: `npm run verify` is the only accepted proof; paste output in the PR.
- `## If a rule conflicts`: human's direct instruction wins; otherwise spec > plan > this file.

- [ ] **Step 2: Write `CONTRIBUTING.md`**

Human-facing version of the same process: setup, ticket lifecycle, branch naming, PR template fields, review gate, merge rule, definition of done, release note rules.

- [ ] **Step 3: Write `README.md`**

Sections: What this is (link BRD), Status (M0: process only), Stack, Setup (`npm ci`, `npm run dev`), Verify (`npm run verify`), Agent setup (`.agents/skills` restore with `npx skills@latest add mattpocock/skills -a antigravity`), Docs map, License note.

- [ ] **Step 4: Verify both agents can see the rules**

OpenCode: this file is project-level; confirm with `ls AGENTS.md`.
Antigravity: human opens the project and asks "what does AGENTS.md say?". If it cannot answer, copy `AGENTS.md` to `.agent/AGENTS.md` and record it in `CONTRIBUTING.md`.
Expected: both agents quote the `## Never` section.

- [ ] **Step 5: Commit**

```bash
git add AGENTS.md CONTRIBUTING.md README.md
git commit -m "docs: add agent protocol, contribution guide, and README"
```

---

### Task 3: Product docs from the BRD

**Files:**
- Create: `docs/product/overview.md`, `docs/product/open-questions.md`, `docs/product/glossary.md`

**Interfaces:**
- Produces: `open-questions.md` table keyed `Q-01`…`Q-08` from BRD §16; `overview.md` sections Hierarchy, Roles, Statuses, KPIs; `glossary.md` terms used by specs.

- [ ] **Step 1: Write `overview.md`**

Distil BRD §1, §3, §4, §12, §13: hierarchy diagram (text), role list, 13 statuses, KPI list. One screen per section. Link `BRD.txt`.

- [ ] **Step 2: Write `open-questions.md`**

Table: `ID | Question | Why it changes the UI | Default until answered | Owner`. All eight BRD §16 items, IDs Q-01…Q-08. Defaults are design toggles, not guesses (e.g. Q-01 branch stock tracking → feature flag).

- [ ] **Step 3: Write `glossary.md`**

Terms with one-line definitions: Admin/Zone/Branch Office, request, replenishment, dispatch, receipt, reservation, partial approval, stock ledger, adjustment, discrepancy, SKU, reorder level.

- [ ] **Step 4: Verify links and counts**

Run: `grep -c '^| Q-0' docs/product/open-questions.md`
Expected: `8`.

- [ ] **Step 5: Commit**

```bash
git add docs/product
git commit -m "docs: distil BRD into overview, open questions, glossary"
```

---

### Task 4: GitHub templates and CODEOWNERS

**Files:**
- Create: `.github/ISSUE_TEMPLATE/feature.yml`, `bug.yml`, `design.yml`, `decision.yml`, `.github/PULL_REQUEST_TEMPLATE.md`, `.github/CODEOWNERS`

**Interfaces:**
- Produces: the PR body sections `What changed`, `How verified`, `Unverified or risky`, `Decisions` — the worklog and review process read these. Produces the label vocabulary used by Task 7.

- [ ] **Step 1: Write `feature.yml`**

Required fields: context, scope, out of scope, acceptance criteria (checklist), spec link, test plan, verification commands. Default labels `type:feature`.

- [ ] **Step 2: Write `bug.yml` and `design.yml` and `decision.yml`**

Bug: reproduce, expected, actual, environment, severity. Design: problem, user, principle, options, decision, links. Decision: context, options, trade-offs, chosen, consequences (ADR shape).

- [ ] **Step 3: Write `PULL_REQUEST_TEMPLATE.md`**

```markdown
## What changed
## How verified
<!-- paste `npm run verify` output -->
## Unverified or risky
## Decisions
## Checklist
- [ ] Closes #
- [ ] Spec linked
- [ ] `npm run verify` pasted
- [ ] Screenshots for UI changes
```

- [ ] **Step 4: Write `CODEOWNERS`**

```
*            @fardeenhb12
AGENTS.md    @fardeenhb12
CONTRIBUTING.md @fardeenhb12
docs/product/ @fardeenhb12
src/styles/tokens.* @fardeenhb12
```

Note in `CONTRIBUTING.md`: CODEOWNERS notifies, it does not gate (single account).

- [ ] **Step 5: Verify YAML parses**

Run: `python3 -c "import yaml,glob;[yaml.safe_load(open(f)) for f in glob.glob('.github/ISSUE_TEMPLATE/*.yml')];print('ok')"`
Expected: `ok`.

- [ ] **Step 6: Commit**

```bash
git add .github
git commit -m "chore: add issue and PR templates plus CODEOWNERS"
```

---

### Task 5: App scaffold and real verification

**Files:**
- Create: `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`, `src/test/setup.ts`, `eslint.config.js`, `.prettierrc`
- Create: `scripts/verify.sh`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `lint`, `typecheck`, `test`, `verify`. `verify` runs lint → typecheck → test → build and exits non-zero on first failure. Produces the `App` component rendered in `main.tsx`.

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "dashboard-project",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "verify": "bash scripts/verify.sh"
  }
}
```

Install: `npm i react react-dom` and `npm i -D typescript vite @vitejs/plugin-react vitest jsdom @testing-library/react @testing-library/jest-dom eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh globals prettier`.

- [ ] **Step 2: Write `scripts/verify.sh`**

```bash
#!/usr/bin/env bash
set -euo pipefail
echo "== lint =="      && npm run lint
echo "== typecheck ==" && npm run typecheck
echo "== test =="      && npm run test
echo "== build =="     && npm run build
echo "VERIFY OK"
```

- [ ] **Step 3: Write the failing test**

`src/App.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

test("renders the project name", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: /stationery dashboard/i })).toBeInTheDocument();
});
```

- [ ] **Step 4: Run it and confirm failure**

Run: `npm run test`
Expected: FAIL — `App` has no such heading (component is a placeholder).

- [ ] **Step 5: Implement `App` and wire `main.tsx`**

`src/App.tsx` renders `<main><h1>Stationery Dashboard</h1><p>M0: process setup.</p></main>`.
`src/main.tsx` mounts `<App />` into `#root`.
`index.html` provides `#root`.

- [ ] **Step 6: Run it and confirm pass**

Run: `npm run test`
Expected: 1 test passed.

- [ ] **Step 7: Prove `verify.sh` fails when a check fails**

Temporarily break a type (`const x: number = "a"`), run `npm run verify`, expect non-zero and `typecheck` failure. Revert.

- [ ] **Step 8: Run full verification**

Run: `npm run verify`
Expected: ends with `VERIFY OK`, exit 0.

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html src scripts/verify.sh eslint.config.js .prettierrc
git commit -m "feat: scaffold React app with lint, typecheck, test, build"
```

---

### Task 6: CI workflow

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Produces: required check context `verify` on every PR.

- [ ] **Step 1: Write `ci.yml`**

```yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run verify
```

- [ ] **Step 2: Push on a branch and open a PR**

```bash
git switch -c chore/1-ci
git add .github/workflows/ci.yml
git commit -m "chore: add CI verify workflow"
git push -u origin chore/1-ci
gh pr create --title "chore: CI verify workflow" --body "Closes #1" --fill
```

- [ ] **Step 3: Verify the check runs**

Run: `gh pr checks --watch`
Expected: `verify` passes.

- [ ] **Step 4: Prove fresh-clone parity**

```bash
git clone https://github.com/fardeenhb12/Dashboard-Project.git /tmp/dp-clone
cd /tmp/dp-clone && git fetch origin chore/1-ci && git switch chore/1-ci && npm ci && npm run verify
```
Expected: `VERIFY OK`.

- [ ] **Step 5: Merge and clean up**

```bash
gh pr merge --squash --delete-branch
git switch main && git pull
```

---

### Task 7: Branch protection, labels, milestones, board

**Files:**
- Create: `scripts/setup-github.sh`, `scripts/ruleset.json`

**Interfaces:**
- Produces: protected `main` via a repository ruleset; labels listed below; milestones `M0`–`M4`; project `Dashboard Project` with statuses Backlog, Ready, In Progress, In Review, Done.

- [ ] **Step 1: Write the label and milestone section of `scripts/setup-github.sh`**

Labels: `type:feature|bug|design|chore|docs|spec`, `area:dashboard|requests|inventory|reports|design-system|process`, `priority:p0|p1|p2`, `human-approved`.
Milestones: `M0 Process`, `M1 Core inventory`, `M2 Request workflow`, `M3 Reporting`, `M4 Advanced`.
Use `gh label create --force` and `gh api .../milestones`.

- [ ] **Step 2: Write `scripts/ruleset.json`**

Rulesets are used instead of classic protection because only rulesets can bypass for one actor (the worklog bot) while blocking everyone else, including admins.

```json
{
  "name": "main-protection",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": { "required_approving_review_count": 0 } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [
          { "context": "verify" },
          { "context": "guard" }
        ] } }
  ],
  "bypass_actors": [
    { "actor_id": 15368, "actor_type": "Integration", "bypass_mode": "always" }
  ]
}
```

`15368` is the GitHub Actions app. It lets only `.github/workflows/worklog.yml` push to `main`.

- [ ] **Step 3: Create the ruleset and verify**

```bash
gh api -X POST repos/fardeenhb12/Dashboard-Project/rulesets --input scripts/ruleset.json
gh api repos/fardeenhb12/Dashboard-Project/rulesets --jq '.[].name'
```
Expected: `main-protection` listed; `gh api .../rulesets/<id> --jq '.bypass_actors'` shows the Integration.

- [ ] **Step 4: Prove a direct push is rejected**

```bash
git switch main && echo test >> README.md && git commit -am "test: direct push" && git push
```
Expected: rejected by the ruleset. Then `git reset --hard origin/main`.

- [ ] **Step 5: Create the board and statuses**

```bash
gh project create --owner @me --title "Dashboard Project"
```

Then set the Status field options to exactly: `Backlog`, `Ready`, `In Progress`, `In Review`, `Done` (GraphQL `updateProjectV2Field`). Add built-in workflows: auto-add issues, item closed → Done.

- [ ] **Step 6: Verify board**

Run: `gh project view --owner @me`
Expected: project exists; statuses listed in order.

- [ ] **Step 7: Commit the script**

```bash
git switch -c chore/2-github-setup
git add scripts/setup-github.sh scripts/ruleset.json
git commit -m "chore: add idempotent GitHub setup script and ruleset"
git push -u origin chore/2-github-setup
gh pr create --fill --title "chore: GitHub setup script"
gh pr merge --squash --delete-branch
```

---

### Task 8: Protected-path gate and worklog workflows

**Files:**
- Create: `.github/workflows/guard-protected.yml`, `.github/workflows/worklog.yml`

**Interfaces:**
- Produces: check context `guard` (fails protected-path PRs without `human-approved`). Produces `docs/status/WORKLOG.md` line format: `YYYY-MM-DD | #PR | message | actor`.

- [ ] **Step 1: Write `guard-protected.yml`**

On `pull_request`, `fetch-depth: 0`; compute changed files with `git diff --name-only origin/${{ github.base_ref }}...HEAD`; fail when any path matches `AGENTS.md`, `CONTRIBUTING.md`, `docs/product/`, `src/styles/tokens.` and `contains(github.event.pull_request.labels.*.name, 'human-approved')` is false.

- [ ] **Step 2: Write `worklog.yml`**

On `push` to `main`, skip when `github.actor == 'github-actions[bot]'`. Permissions `contents: write`. Extract PR number from the squash message; append one line; commit and push. Ensures the bot's own push is skipped, so no loop.

- [ ] **Step 3: Create `docs/status/WORKLOG.md`**

```markdown
# Worklog

Appended on merge to `main`. One line per merged PR. Do not edit by hand.
```

- [ ] **Step 4: Test the gate (expected failure)**

```bash
git switch -c docs/3-test-gate
echo "test" >> AGENTS.md
git commit -am "docs: test gate"
git push -u origin docs/3-test-gate
gh pr create --fill --title "test: guarded path"
gh pr checks --watch
```
Expected: `guard` fails.

- [ ] **Step 5: Test the gate (expected pass)**

```bash
gh pr edit --add-label human-approved
gh pr checks --watch
```
Expected: `guard` passes. Merge with squash.

- [ ] **Step 6: Test the worklog and loop guard**

Run: `gh run list --workflow worklog.yml --limit 3`
Expected: one run for the merge; no second run triggered by the bot commit. Then `cat docs/status/WORKLOG.md` shows one line with the PR number.

- [ ] **Step 7: Verify protection is still active after the PR**

Run: `git push` on `main`
Expected: rejected.

- [ ] **Step 8: Commit and merge through PR**

```bash
git switch -c chore/4-workflows
git add .github/workflows/guard-protected.yml .github/workflows/worklog.yml docs/status/WORKLOG.md
git commit -m "chore: add protected-path gate and worklog automation"
git push -u origin chore/4-workflows
gh pr create --fill --title "chore: guard and worklog workflows"
gh pr merge --squash --delete-branch
```

---

### Task 9: First spec and tickets

**Files:**
- Create: `docs/specs/admin-dashboard.md`

**Interfaces:**
- Produces: `docs/specs/admin-dashboard.md` with user stories, states, acceptance criteria. Produces issues `#5`+ on the board, one per independently reviewable slice.

- [ ] **Step 1: Write the spec with the `to-spec` skill**

Input: `BRD.txt` §6.1, §7, §12, §13; `docs/product/overview.md`; `docs/product/open-questions.md`. Cover: role-specific dashboard, the eight FR-05 indicators, loading/empty/error/partial states, responsive breakpoints, data shown for each of the three roles, and explicit toggles for Q-01 to Q-03. Acceptance criteria must be testable by a human reviewer.

- [ ] **Step 2: Human reviews the spec before tickets are cut**

Present the spec. Fardeen confirms or edits. This is a gate; do not cut tickets first.

- [ ] **Step 3: Cut tickets with the `to-tickets` skill**

One issue per slice, each with acceptance criteria, spec link, test plan. Create with `gh issue create --template feature.yml`.

- [ ] **Step 4: Add tickets to the board and milestone**

```bash
gh project item-add <number> --owner @me --url <issue-url>
```
Every issue gets `M1 Core inventory` and the matching `area:*` label.

- [ ] **Step 5: Verify**

Run: `gh issue list --milestone "M1 Core inventory"`
Expected: at least three tickets, each linking the spec.

- [ ] **Step 6: Commit the spec through a PR**

```bash
git switch -c docs/5-admin-dashboard-spec
git add docs/specs/admin-dashboard.md
git commit -m "docs: add admin dashboard spec"
git push -u origin docs/5-admin-dashboard-spec
gh pr create --fill --title "docs: admin dashboard spec"
gh pr edit --add-label human-approved
gh pr merge --squash --delete-branch
```

---

## M0 Definition of Done

- `main` protected; direct push rejected; `verify` required.
- `guard` fails unlabeled protected-path PRs and passes with the label.
- One WORKLOG line per merged PR; no loop.
- Fresh clone: `npm ci && npm run verify` → `VERIFY OK`.
- Board exists with five statuses; labels and milestones exist.
- `AGENTS.md` readable by both agents.
- First real spec ticket exists (admin dashboard) and is on the board.
