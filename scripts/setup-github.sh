#!/usr/bin/env bash
# Idempotent GitHub setup: labels, milestones, ruleset, board.
# Requires: gh auth with scopes repo, workflow, read:org, project.
set -euo pipefail

REPO="fardeenhb12/Dashboard-Project"
OWNER="fardeenhb12"
PROJECT_TITLE="Dashboard Project"

echo "== labels =="
labels=(
  "type:feature" "type:bug" "type:design" "type:chore" "type:docs" "type:spec"
  "area:dashboard" "area:requests" "area:inventory" "area:reports"
  "area:design-system" "area:process"
  "priority:p0" "priority:p1" "priority:p2"
  "human-approved"
)
for label in "${labels[@]}"; do
  gh label create "$label" --repo "$REPO" --force >/dev/null
  echo "  $label"
done

echo "== milestones =="
milestones=(
  "M0 Process"
  "M1 Core inventory"
  "M2 Request workflow"
  "M3 Reporting"
  "M4 Advanced"
)
existing_milestones=$(gh api "repos/$REPO/milestones?state=all" --jq '.[].title')
for milestone in "${milestones[@]}"; do
  if grep -qxF "$milestone" <<<"$existing_milestones"; then
    echo "  $milestone (exists)"
  else
    gh api "repos/$REPO/milestones" -f title="$milestone" >/dev/null
    echo "  $milestone (created)"
  fi
done

echo "== ruleset =="
ruleset_id=$(gh api "repos/$REPO/rulesets" --jq '.[] | select(.name == "main-protection") | .id' 2>/dev/null | head -n 1 || true)
if [[ -n "$ruleset_id" ]]; then
  gh api -X PUT "repos/$REPO/rulesets/$ruleset_id" --input scripts/ruleset.json >/dev/null
  echo "  main-protection (updated)"
else
  gh api -X POST "repos/$REPO/rulesets" --input scripts/ruleset.json >/dev/null
  ruleset_id=$(gh api "repos/$REPO/rulesets" --jq '.[] | select(.name == "main-protection") | .id')
  echo "  main-protection (created)"
fi

echo "== ruleset read-back =="
ruleset=$(gh api "repos/$REPO/rulesets/$ruleset_id")
check() { # name expected actual
  if [[ "$2" != "$3" ]]; then
    echo "  FAIL $1: expected $2, got $3"
    exit 1
  fi
  echo "  $1: $3"
}
check "enforcement" "active" "$(jq -r '.enforcement' <<<"$ruleset")"
check "rule types" "deletion,non_fast_forward,pull_request,required_status_checks" \
  "$(jq -r '[.rules[].type] | sort | join(",")' <<<"$ruleset")"
check "required checks" "guard,verify" \
  "$(jq -r '[.rules[] | select(.type == "required_status_checks") | .parameters.required_status_checks[].context] | sort | join(",")' <<<"$ruleset")"
check "merge methods" "squash" \
  "$(jq -r '[.rules[] | select(.type == "pull_request") | .parameters.allowed_merge_methods[]] | sort | join(",")' <<<"$ruleset")"
check "strict checks" "true" \
  "$(jq -r '.rules[] | select(.type == "required_status_checks") | .parameters.strict_required_status_checks_policy' <<<"$ruleset")"
check "bypass actors" "0" "$(jq -r '.bypass_actors | length' <<<"$ruleset")"

echo "== repo merge settings =="
gh api -X PATCH "repos/$REPO" \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -F delete_branch_on_merge=true >/dev/null
settings=$(gh api "repos/$REPO")
check "squash merge" "true" "$(jq -r '.allow_squash_merge' <<<"$settings")"
check "merge commits" "false" "$(jq -r '.allow_merge_commit' <<<"$settings")"
check "rebase merge" "false" "$(jq -r '.allow_rebase_merge' <<<"$settings")"
check "delete branch on merge" "true" "$(jq -r '.delete_branch_on_merge' <<<"$settings")"

echo "== board =="
project_number=$(gh project list --owner "$OWNER" --format json --jq \
  ".projects[] | select(.title == \"$PROJECT_TITLE\") | .number" | head -n 1)
if [[ -z "$project_number" ]]; then
  project_number=$(gh project create --owner "$OWNER" --title "$PROJECT_TITLE" --format json --jq '.number')
  echo "  created project #$project_number"
else
  echo "  project #$project_number (exists)"
fi

echo "== board statuses =="
project_id=$(gh api graphql -f query='
  query($owner: String!, $number: Int!) {
    user(login: $owner) { projectV2(number: $number) { id } }
  }' -f owner="$OWNER" -F number="$project_number" --jq '.data.user.projectV2.id')
field_id=$(gh api graphql -f query='
  query($owner: String!, $number: Int!) {
    user(login: $owner) {
      projectV2(number: $number) {
        field(name: "Status") { ... on ProjectV2SingleSelectField { id } }
      }
    }
  }' -f owner="$OWNER" -F number="$project_number" --jq '.data.user.projectV2.field.id')

gh api graphql -f query='
  mutation($fieldId: ID!) {
    updateProjectV2Field(input: {
      fieldId: $fieldId,
      singleSelectOptions: [
        { name: "Backlog",     color: GRAY,     description: "Not ready" },
        { name: "Ready",       color: BLUE,     description: "Spec and criteria set" },
        { name: "In Progress", color: YELLOW,   description: "Claimed and being worked" },
        { name: "In Review",   color: PURPLE,   description: "PR open, checks running" },
        { name: "Done",        color: GREEN,    description: "Merged and logged" }
      ]
    }) { projectV2Field { ... on ProjectV2SingleSelectField { id } } }
  }' -f fieldId="$field_id" >/dev/null
echo "  statuses set"

echo "== board workflows =="
workflows=$(gh api graphql -f query='
  query($owner: String!, $number: Int!) {
    user(login: $owner) {
      projectV2(number: $number) {
        workflows(first: 20) { nodes { name enabled } }
      }
    }
  }' -f owner="$OWNER" -F number="$project_number" \
  --jq '.data.user.projectV2.workflows.nodes[] | [.name, (.enabled | tostring)] | @tsv')
required_workflows=(
  "Item added to project"
  "Pull request linked to issue"
  "Item closed"
)
missing=0
for name in "${required_workflows[@]}"; do
  enabled=$(awk -F'\t' -v n="$name" '$1 == n { print $2 }' <<<"$workflows")
  if [[ "$enabled" == "true" ]]; then
    echo "  $name (enabled)"
  else
    echo "  $name (DISABLED)"
    missing=1
  fi
done
echo "  Also set auto-add: project menu > Workflows > Auto-add to project, filter 'is:issue is:open'."
if (( missing )); then
  echo "ACTION REQUIRED: enable the disabled workflows in the project UI:"
  echo "  https://github.com/users/$OWNER/projects/$project_number/workflows"
  echo "  The GraphQL API has no mutation to enable a built-in workflow."
  exit 1
fi

echo "DONE"
