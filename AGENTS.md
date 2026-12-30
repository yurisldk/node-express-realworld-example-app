# RealWorld Backend (Node / Express / Prisma)

## Repository

- Public open-source implementation of the RealWorld Conduit API (`Node.js`, `Express 4`, `TypeScript`, `Prisma 4`, `PostgreSQL`, `Nx 17`). Serves as the backend for `realworld-react-fsd`.
- `.env.example` holds local demo defaults (`PORT=30400`, PostgreSQL on `30432`, `AUTO_SEED=true`); `.env` is git-ignored and created automatically on `yarn install`. Never commit real credentials or personal data.
- Commit only on explicit request. Never push without confirmation and never bypass git hooks with `--no-verify`.

## Structure

- `src/main.ts` - Express setup, CORS, artificial request latency middleware (`MIN_REQUEST_DELAY_MS` / `MAX_REQUEST_DELAY_MS`), static `/assets`, global error handler (`HttpException`, `UnauthorizedError`).
- `src/app/routes/routes.ts` - mounts domain routers under `/api`: `article`, `auth`, `profile`, `tag`.
- `src/app/routes/test/` - non-production test helpers (`/api/test-utils/reset-db`, `/api/test-utils/seed-db`), gated by `NODE_ENV !== 'production'` and `Authorization: Bearer <TEST_UTILS_TOKEN>`.
- `src/prisma/` - `schema.prisma`, SQL migrations, `prisma-client.ts`.
- `src/tests/` - Jest unit tests using mocked Prisma (`prisma-mock.ts`).
- `e2e/` - Jest e2e tests against a running API instance.

## Engineering Rules

- **API contract**: preserve the RealWorld API specification (routes, status codes, JSON envelopes `{ user }`, `{ profile }`, `{ article }`, `{ articles, articlesCount }`, `{ comment }`, `{ comments }`, `{ tags }`, and `Token <jwt>` / `Bearer <jwt>` auth headers). Call out any breaking or schema-changing edits explicitly.
- **Prisma**: after changing `src/prisma/schema.prisma`, regenerate the client (`npx prisma generate`) and add a migration for schema changes.
- **Minimal diff**: keep changes scoped to the task; do not refactor untouched template code or mix unrelated cleanups.
- **Tests**: add or update focused unit tests in `src/tests/` when changing service or utility behavior; observe a new test fail before passing.
- **No check weakening**: never silence errors with `@ts-ignore`, `eslint-disable`, or skipped tests.

## Verification

- Run project validation: `yarn validate` or `./scripts/validate.sh` (Prisma client check, `tsc --noEmit`, unit tests, build).
- Key commands:
  - Generate Prisma client: `npx prisma generate`
  - Typecheck: `yarn typecheck`
  - Unit tests: `NX_DAEMON=false yarn test`
  - Build: `NX_DAEMON=false yarn build`
  - Lint: `NX_DAEMON=false yarn lint` (pre-existing errors exist in untouched template files; do not introduce new lint errors in changed files).
- Report only commands actually run and observed results.
