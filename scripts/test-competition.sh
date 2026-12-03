#!/usr/bin/env bash
# Builds with the competition switched on against a local Postgres and runs e2e/competition.
# Usage: COMP_DB=postgres://user:pass@localhost:5432/db npm run test:competition
# WARNING: the tests delete all competition data in that database.
set -euo pipefail
: "${COMP_DB:?Set COMP_DB to a throwaway local Postgres URL}"
export DATABASE_URL="$COMP_DB"
export BETTER_AUTH_SECRET="test-secret-$(openssl rand -hex 16)"
export ORGANIZER_PASSWORD="organizer-test-password-1"
export COMP_TEST=1
export BETTER_AUTH_URL="http://localhost:3240"
node scripts/migrate.mjs
npx next build
npx playwright test -c playwright.competition.config.ts "$@"
