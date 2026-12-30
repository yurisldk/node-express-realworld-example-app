#!/usr/bin/env bash
# Runs core validation checks for node-express-realworld-example-app without mutating source files.
#
# Usage: ./scripts/validate.sh
# Runs: Prisma client generation, TypeScript typecheck, ESLint, unit tests, and production build.
# Exit code: 0 when all checks pass, 1 when any check fails, 2 on setup errors.
# Written for macOS bash 3.2: no mapfile, no associative arrays.

set -o pipefail

root=$(cd -P "$(dirname "$0")/.." && pwd) || exit 2
cd "$root" || exit 2

[ -d "$root/node_modules/.bin" ] || { echo "Missing node_modules/.bin; run 'yarn install' first." >&2; exit 2; }

status=0
summary=()

run() {
  local name=$1
  shift
  echo
  echo "=== $name"
  if "$@"; then
    summary+=("$name: PASS")
  else
    summary+=("$name: FAIL")
    status=1
  fi
}

run db-generate ./node_modules/.bin/prisma generate
run typecheck ./node_modules/.bin/tsc --noEmit
run typecheck-build ./node_modules/.bin/tsc --noEmit -p tsconfig.build.json
run typecheck-e2e ./node_modules/.bin/tsc --noEmit -p e2e/tsconfig.json
run lint ./node_modules/.bin/eslint . --max-warnings 0
run unit-tests ./node_modules/.bin/jest
run build ./node_modules/.bin/tsc -p tsconfig.build.json

echo
echo "=== Summary"
for line in "${summary[@]}"; do echo "  $line"; done
exit $status
