# Versions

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
