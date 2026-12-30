# RealWorld Backend (Node / Express / Prisma)

![RealWorld Backend](./docs/assets/project-logo.png)

A backend implementation of the [RealWorld](https://github.com/gothinkster/realworld) Conduit API built with Node.js 22, Express 5, TypeScript, Prisma 7, and PostgreSQL. Serves as the API for [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

## Quick Start

Both the backend (`http://localhost:30400/api`) and frontend (`http://localhost:30401`) can run locally or in Docker in any combination.

Requires Docker and Docker Compose (plus Node.js 22+ and Yarn for host development). On macOS, use [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [Colima](https://github.com/abiosoft/colima) (start it first):

```bash
colima start --cpu 2 --memory 2
```

### 1. Start the backend (`http://localhost:30400/api`)

- **Container (recommended):**

```bash
docker compose up -d
```

Add `--build` to rebuild after local code changes (`docker compose up -d --build`). PostgreSQL is exposed on `localhost:30432`; on first start, migrations run automatically and an empty database is seeded with demo data (`AUTO_SEED=true`).

- **Local Node (PostgreSQL in Docker):**

```bash
docker compose up -d db
yarn install
yarn db:migrate
yarn dev
```

`yarn install` automatically creates `.env` from `.env.example` and generates the Prisma client.

### 2. Optional: start the frontend (`http://localhost:30401`)

- **Container (no need to clone the frontend repo):**

```bash
docker run --rm -p 30401:80 ghcr.io/yurisldk/realworld:latest
```

- **Local frontend:** run `yarn install && yarn dev` in [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

### Notes & Cleanup

- Demo accounts (password for all: `test-password`): `maxuser@example.com`, `noimageuser@example.com`, `nobiouser@example.com`, `minuser@example.com`.
- Re-seed demo data while the API is running: `yarn db:seed`.
- Optional network latency simulation: set `MIN_REQUEST_DELAY_MS` / `MAX_REQUEST_DELAY_MS` in `.env` (defaults to `0`).
- Stop containers: `docker compose down` (and `colima stop` on macOS if using Colima).
- Reset database volume and re-seed: `docker compose down -v && docker compose up -d`.

## Tech Stack

- **Node.js 22**, **Express 5**, **TypeScript 5.9**
- **Prisma 7** (`@prisma/adapter-pg`), **PostgreSQL 15**
- **JWT** (`jsonwebtoken`, `express-jwt`), **bcryptjs**
- **Jest**, **ts-jest**, **axios** (unit and API E2E tests)
- **ESLint 9**, **Prettier**
- **Docker**, **Docker Compose**

## Project Structure

- `src/main.ts` — Express app setup, CORS, optional delay middleware, static `/assets`, global error handler
- `src/app/routes/` — domain routers (`article`, `auth`, `profile`, `tag`) and non-production `test` helpers
- `src/app/middleware/` — unified JSON error handler (`{ errors: Record<string, string[]> }`)
- `src/prisma/` — Prisma schema, SQL migrations, client factory, and git-ignored generated client
- `src/tests/` — Jest unit tests with mocked Prisma
- `e2e/` — API E2E tests running against a live API + PostgreSQL instance
- `docker/` — container entrypoint script (`entrypoint.sh`)

## Testing

- **Unit tests** (mocked Prisma, no database required):

```bash
yarn test
```

- **API E2E tests** (against a running API + PostgreSQL instance on `http://localhost:30400`):

```bash
docker compose up -d --build
yarn test:e2e
```

- **Full validation** (Prisma generation, TypeScript typecheck for app/build/e2e, ESLint, unit tests, production build):

```bash
yarn validate
```

## Scripts

| Script              | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `yarn dev`          | Start dev server with watch mode (`tsx watch`)           |
| `yarn build`        | Compile production build to `dist/api`                   |
| `yarn start`        | Run compiled production build (`node dist/api/main.js`)  |
| `yarn test`         | Run Jest unit tests                                      |
| `yarn test:e2e`     | Run API E2E tests against a running backend              |
| `yarn typecheck`    | Typecheck `src`, production build config, and `e2e`      |
| `yarn lint`         | Check ESLint rules across the repository (zero warnings) |
| `yarn lint:fix`     | Auto-fix ESLint issues                                   |
| `yarn format:check` | Check Prettier formatting                                |
| `yarn format`       | Format repository with Prettier                          |
| `yarn validate`     | Run full validation pipeline (`./scripts/validate.sh`)   |
| `yarn db:generate`  | Regenerate Prisma client                                 |
| `yarn db:migrate`   | Apply Prisma migrations (`prisma migrate deploy`)        |
| `yarn db:seed`      | Seed demo data via `/api/test-utils/seed-db`             |

## Docker & Deployment

Build the image locally:

```bash
docker build -t realworld-api .
```

Prebuilt multi-arch (`linux/amd64`, `linux/arm64`) release images are published to GitHub Container Registry:

```bash
docker pull ghcr.io/yurisldk/realworld-api:latest
```

## Related Links

- [Frontend (`realworld-react-fsd`)](https://github.com/yurisldk/realworld-react-fsd)
- [RealWorld API Spec](https://github.com/gothinkster/realworld/tree/main/api)
- [Issue Tracker](https://github.com/yurisldk/node-express-realworld-example-app/issues)
