#!/usr/bin/env bash
# Fail when a pull request changes a protected path without the human-approved
# label. Reads the file list from the GitHub API so renames are visible: the
# API reports both .filename and .previous_filename.
#
# Required env: REPO (owner/name), PR_NUMBER. Optional: LABELS (JSON array).
# The workflow runs this from the base branch, so a PR cannot rewrite it.
set -euo pipefail

: "${REPO:?REPO is required}"
: "${PR_NUMBER:?PR_NUMBER is required}"
labels="${LABELS:-}"
if [ -z "$labels" ]; then
  labels=$(gh api "repos/$REPO/pulls/$PR_NUMBER" --jq '[.labels[].name]')
fi

protected_re='^(AGENTS\.md|CONTRIBUTING\.md|docs/product/|src/styles/tokens\.|\.github/|scripts/|package\.json|package-lock\.json|eslint\.config\.js|tsconfig(\.[A-Za-z0-9_-]+)?\.json|vite\.config\.|vitest\.config\.)'

changed=$(gh api --paginate "repos/$REPO/pulls/$PR_NUMBER/files?per_page=100" \
  --jq '.[] | .filename, (.previous_filename // empty)')

protected=$(printf '%s\n' "$changed" | grep -E "$protected_re" || true)

if [ -z "$protected" ]; then
  echo "No protected paths changed."
  exit 0
fi

if printf '%s' "$labels" | grep -q '"human-approved"'; then
  echo "Protected paths changed; human-approved label present:"
  printf '%s\n' "$protected"
  exit 0
fi

echo "Protected paths changed without the human-approved label:"
printf '%s\n' "$protected"
exit 1
