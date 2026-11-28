#!/usr/bin/env bash
# Keeps the ten newest SHA-tagged builds of the CRM package in GHCR.

set -euo pipefail

package="users/${GITHUB_REPOSITORY%%/*}/packages/container/${GITHUB_REPOSITORY#*/}"
old_versions="$(gh api --paginate --slurp "$package/versions?per_page=100" | jq -r '
  add
  | map(select(any(.metadata.container.tags[]; test("^[0-9a-f]{40}$"))))
  | sort_by(.created_at, .id)
  | reverse
  | .[10:][]
  | .id
')"

while IFS= read -r version; do
  [[ -n "$version" ]] || continue
  echo "Removing GHCR build version $version"
  gh api --method DELETE "$package/versions/$version"
done <<<"$old_versions"
