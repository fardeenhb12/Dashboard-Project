#!/usr/bin/env bash
# Regression tests for scripts/guard.sh. A fake gh supplies the changed-file
# list and labels, so the test proves rename, protected-path, and label rules
# without a PR.
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cat > "$tmp/gh" <<'FAKE'
#!/usr/bin/env bash
case "$*" in
  *"/files"*) printf '%s\n' "${FAKE_CHANGED:-}" ;;
  *)          printf '%s' "${FAKE_LABELS:-[]}" ;;
esac
FAKE
chmod +x "$tmp/gh"

fail=0
run_case() {
  local name=$1 expected=$2 changed=$3 labels=${4-[]} fake_labels=${5:-[]}
  local got
  set +e
  PATH="$tmp:$PATH" REPO=test/repo PR_NUMBER=1 LABELS="$labels" \
    FAKE_CHANGED="$changed" FAKE_LABELS="$fake_labels" \
    bash "$root/scripts/guard.sh" >/dev/null 2>&1
  got=$?
  set -e
  if [ "$got" -ne "$expected" ]; then
    echo "FAIL $name (expected $expected, got $got)"
    fail=1
  else
    echo "ok   $name"
  fi
}

run_case "ordinary source" 0 "src/App.tsx"
run_case "agent contract" 1 "AGENTS.md"
run_case "contribution guide" 1 "CONTRIBUTING.md"
run_case "renamed agent contract" 1 $'AGENTS-RULES.md\nAGENTS.md'
run_case "renamed product doc out of tree" 1 $'docs/overview.md\ndocs/product/overview.md'
run_case "workflow" 1 ".github/workflows/ci.yml"
run_case "guard script" 1 "scripts/guard.sh"
run_case "package manifest" 1 "package.json"
run_case "lockfile" 1 "package-lock.json"
run_case "eslint config" 1 "eslint.config.js"
run_case "tsconfig" 1 "tsconfig.app.json"
run_case "vite config" 1 "vite.config.ts"
run_case "vitest config" 1 "vitest.config.ts"
run_case "design tokens" 1 "src/styles/tokens.css"
run_case "label passed in, approved" 0 "AGENTS.md" '["human-approved","type:chore"]'
run_case "label fetched, approved" 0 "AGENTS.md" "" '["human-approved","type:chore"]'
run_case "label fetched, missing" 1 "AGENTS.md" "" '["type:chore"]'
run_case "label lookalike" 1 "AGENTS.md" '["not-human-approved"]'

[ "$fail" -eq 0 ] || exit 1
echo "GUARD TESTS OK"
