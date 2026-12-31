#!/usr/bin/env bash
set -euo pipefail

gh pr create \
  --assignee @me \
  --base prod \
  --head main \
  --title "Deploy $(date +%F)" \
  --body-file -
