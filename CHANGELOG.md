# Versions

## 3.0.0 (2027-01-02)

### ⚠️ Breaking Changes

- Aligned the HTTP contract with the official `realworld-apps/realworld` OpenAPI and Hurl API specifications
- Removed `id` from `User` responses (`createUser`, `getCurrentUser`, `updateUser`) and `body` from article list responses (`GET /api/articles`, `GET /api/articles/feed`)
- Changed default `User.image` to `null` (`alter_user_image_default_null` migration) and normalized empty `bio`/`image` strings in `PUT /api/user` to `null`
- Updated status codes and error keys: `401` (`errors.credentials`) on invalid login, `409` (`errors.username`/`errors.email`) on duplicate registration, `201` on comment creation, `401` (`errors.token`) on missing/invalid auth, and resource-specific keys on `403`/`404`
- Enforced email format validation (`422`) and NIST 800-63B password rules (minimum 8 characters, no trimming of valid passwords)

### 🚀 Features

- Added the official `realworld-apps/realworld` Hurl API conformance suite (13/13) to CI alongside unit and E2E suites
- Allowed duplicate article titles with unique generated slugs, sorted `tagList` alphabetically, set default `limit=20`, and made `GET /api/tags` public without the 10-tag cap
- Added Markdown formatting (headings, lists, blockquotes, inline code, code blocks) to demo seed articles in `src/prisma/seed.ts`
- Documented `realworld-apps/realworld` as the API contract source of truth in `AGENTS.md`

### 🐛 Bug Fixes

- Verified article existence before comment lookup in `DELETE /api/articles/:slug/comments/:id` (`404` `article` vs `comment`)
- Added Dependabot configuration and resolved transitive security advisories (`mysql2`, `picomatch`, `flatted`, `js-yaml`)

## 2.0.0 (2026-12-31)

### ⚠️ Breaking Changes

- Upgraded runtime and core stack to Node.js 22, Express 5, TypeScript 5.9 (strict mode), Prisma 7, and ESLint 9; removed Nx workspace wrapper
- Removed the `User.demo` flag and demo-user visibility filtering (`20261229184500_drop_user_demo` migration)
- Standardized error responses (`401`, `403`, `404`, `422`, `500`) to `{ errors: Record<string, string[]> }` without exposing raw Prisma errors
- Removed `POST /api/test-utils/seed-db` in favor of Prisma seeding (`yarn prisma db seed`)

### 🚀 Features

- Added multi-arch (`linux/amd64`, `linux/arm64`) Docker builds and simplified `docker-compose.yml` onboarding with PostgreSQL healthchecks and `AUTO_SEED=true`
- Moved demo data seeding to `src/prisma/seed.ts` with idempotent `demo` / `alice` / `bob` accounts
- Added full API E2E test coverage (`yarn test:e2e`), Husky + `lint-staged` + `commitlint` hooks, and cross-platform scripts
- Added API rate limiting (`express-rate-limit`, configurable via `RATE_LIMIT_MAX`) with unified `429` error responses
- Added `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, GitHub issue/PR templates, and `LICENSE`

### 🐛 Bug Fixes

- Fixed comment deletion authorization (`403` vs `404`), favorite-state leakage across users, and route validation edge cases

## 1.2.0 (2026-04-26)

### 🚀 Features

- Updated environment configuration and Docker setup

## 1.1.1 (2025-06-29)

### 🐛 Bug Fixes

- Temporarily skipped test step in CI/CD workflow

## 1.1.0 (2025-06-29)

### 🐛 Bug Fixes

- Fixed CD pipeline issues
- Fixed test suite errors

### 🚀 Features

- Added test endpoint

## 1.0.0 (2025-06-15)

### 🐛 Bug Fixes

- Fixed missing GHCR authentication in release pipeline

### 🚀 Features

- Integrated initial demo environment configuration
- Enhanced CI/CD workflows and GitHub Actions
- Added environment variable support across application layers
