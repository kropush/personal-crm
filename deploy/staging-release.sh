#!/usr/bin/env bash
# Prints the requested SHA if it passed staging, or the most recent staging success.

set -euo pipefail

requested_sha="${1:-}"
filters=(-f branch=main -f event=push -F per_page=100)
if [[ -n "$requested_sha" ]]; then
  if [[ ! "$requested_sha" =~ ^[0-9a-f]{40}$ ]]; then
    echo "ERROR: Expected a full commit SHA." >&2
    exit 1
  fi
  filters+=(-f head_sha="$requested_sha")
fi

runs="$(gh api --method GET --paginate "repos/$GITHUB_REPOSITORY/actions/workflows/deploy.yml/runs" \
  "${filters[@]}" --jq '.workflow_runs[] | [.updated_at, .id, .head_sha] | @tsv' | sort -r)"

latest_sha=
latest_completion=
while IFS=$'\t' read -r updated_at run_id sha; do
  [[ -n "$run_id" ]] || continue
  # A workflow update cannot precede the completion of a job in that run.
  if [[ -n "$latest_completion" && "$updated_at" < "$latest_completion" ]]; then
    break
  fi
  completion="$(gh api --method GET --paginate "repos/$GITHUB_REPOSITORY/actions/runs/$run_id/jobs" \
    -f filter=all -F per_page=100 \
    --jq '.jobs[] | select(.name == "Deploy to staging" and .conclusion == "success") | .completed_at' |
    sort -r | sed -n '1p')"
  if [[ -n "$completion" && "$completion" > "$latest_completion" ]]; then
    latest_sha="$sha"
    latest_completion="$completion"
    if [[ -n "$requested_sha" ]]; then
      break
    fi
  fi
done <<<"$runs"

if [[ -z "$latest_sha" ]]; then
  echo "ERROR: No successful staging deployment found${requested_sha:+ for $requested_sha}." >&2
  exit 1
fi
printf '%s\n' "$latest_sha"
