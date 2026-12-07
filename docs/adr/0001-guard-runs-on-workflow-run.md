# 0001 — Guard runs on workflow_run

**Status:** Accepted
**Date:** 2026-12-07
**Issue:** #15

## Context

The `guard` check must fail a PR that changes a protected path without the
`human-approved` label. A `pull_request` workflow is read from the PR head, so a
PR can rewrite the check that evaluates it or the `verify` script it depends on.

`pull_request_target` should solve this: GitHub reads the workflow from the base
branch. Since 2026-12-03, however, every `pull_request_target` run in this
repository and elsewhere fails at startup with zero jobs. It is not usable.

## Decision

Split the gate into two workflows.

- `guard-trigger.yml` runs on `pull_request` (opened, synchronize, reopened,
  labeled, unlabeled). It does nothing but complete. It is untrusted and comes
  from the PR head.
- `guard.yml` runs on `workflow_run` for `guard-trigger`. GitHub reads it from
  the default branch. It checks out `main`, reads the changed files and labels
  from the API, and posts the `guard` status to the PR head SHA.

The decision never executes PR code. Renames are visible because the file list
comes from the API, which reports `previous_filename`. Labels are fetched at
decision time, so adding `human-approved` triggers a fresh evaluation.

## Consequences

- A PR can delete or break `guard-trigger.yml`, but then the trusted run never
  happens, the required `guard` status is missing, and the merge is blocked. The
  failure mode is closed, not open.
- The gate needs one bootstrap PR: the old `guard-protected.yml` stays until the
  new chain is on `main`, then a second PR deletes it.
- `workflow_run.pull_requests[0].number` is assumed populated for same-repository
  PRs. Fork PRs are untested; the gate fails closed if the number is missing.
- Two workflows carry the word "guard". Only the status context `guard` is
  required, and only `guard.yml` posts it.
