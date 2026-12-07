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
ruleset_names=$(gh api "repos/$REPO/rulesets" --jq '.[].name' 2>/dev/null || true)
if grep -qxF "main-protection" <<<"$ruleset_names"; then
  echo "  main-protection (exists)"
else
  gh api -X POST "repos/$REPO/rulesets" --input scripts/ruleset.json >/dev/null
  echo "  main-protection (created)"
fi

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

echo "DONE"
