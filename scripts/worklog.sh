#!/usr/bin/env bash
# Print the merged history of main, one line per squash-merged PR.
# Usage: npm run worklog [-- count]
set -euo pipefail
count="${1:-30}"
git log --first-parent --date=short --pretty=format:'%ad | %h | %s' -n "$count"
echo
