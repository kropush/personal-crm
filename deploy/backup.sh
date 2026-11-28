#!/usr/bin/env bash
# Backs up the production database using the same lock as deployment and restore.

set -euo pipefail

source "$(dirname -- "${BASH_SOURCE[0]}")/database.sh"
configure_environment prod
lock_environment 3600

# Compose requires a tag even for commands that only use Postgres.
export APP_TAG=initial
app_tag="$(installed_app_tag)"
backup_database daily "${app_tag:-initial}"
