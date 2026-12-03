#!/usr/bin/env bash
# Builds against a local Postgres and runs e2e/platform (members, admin, Research Forum).
# Usage: PLATFORM_DB=postgres://user:pass@localhost:5432/db npm run test:platform
# WARNING: the tests create and delete test users in that database.
set -euo pipefail
: "${PLATFORM_DB:?Set PLATFORM_DB to a throwaway local Postgres URL}"
export DATABASE_URL="$PLATFORM_DB"
export BETTER_AUTH_SECRET="test-secret-$(openssl rand -hex 16)"
export ORGANIZER_PASSWORD="organizer-test-password-1"
export BETTER_AUTH_URL="http://localhost:3250"
node scripts/migrate.mjs
if [ -z "${SKIP_BUILD:-}" ]; then npx next build; fi
npx playwright test -c playwright.platform.config.ts "$@"
