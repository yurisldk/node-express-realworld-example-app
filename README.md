# RealWorld Backend

[RealWorld](https://github.com/gothinkster/realworld) Conduit API built with Node.js 22, Express 5, TypeScript, Prisma 7, and PostgreSQL. Serves as the backend for [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

## Quick Start

Requires Docker with Docker Compose.

```bash
docker compose up -d   # PostgreSQL (:30432) + API on http://localhost:30400/api
```

On first start, Prisma migrations run and an empty database is seeded with demo data automatically (`AUTO_SEED=true`).

<details>
<summary>Local Node dev, frontend pairing, demo accounts, and cleanup</summary>

**Run API on host with PostgreSQL in Docker** (requires Node.js 22+ and Yarn):

```bash
docker compose up -d db
yarn install           # creates .env from .env.example and generates Prisma client
yarn db:migrate
yarn dev
```

**Start the frontend (`http://localhost:30401`):**

```bash
docker run --rm -p 30401:80 ghcr.io/yurisldk/realworld:latest
```

Or run `yarn install && yarn dev` in [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

**Demo accounts** (password for all: `demo1234`):
`demo@example.com`, `alice@example.com`, `bob@example.com`.

**Useful options:**

- Rebuild container after local changes: `docker compose up -d --build`
- Simulate network latency: set `MIN_REQUEST_DELAY_MS` / `MAX_REQUEST_DELAY_MS` in `.env`
- Stop containers: `docker compose down` (add `-v` to wipe and re-seed DB)
- macOS with Colima: `colima start --cpu 2 --memory 2` before starting, `colima stop` when done

</details>

## Structure

```mermaid
flowchart LR
  client["Client / Frontend"] --> express["Express 5 (routes, error handler)"]
  express --> prisma["Prisma 7 (@prisma/adapter-pg)"]
  prisma --> pg["PostgreSQL 15"]
```

- `src/main.ts` — Express setup, CORS, optional delay middleware, static `/assets`, global error handler
- `src/app/routes/` — domain routers (`article`, `auth`, `profile`, `tag`) and non-production `test` helpers
- `src/app/middleware/` — unified JSON error handler (`{ errors: Record<string, string[]> }`)
- `src/prisma/` — Prisma schema, SQL migrations, demo seed (`seed.ts`), and client factory
- `src/tests/` & `e2e/` — Jest unit tests (mocked Prisma) and API E2E tests (live API + Postgres)
- `docker/` — container entrypoint (`entrypoint.sh`)

## Commands

| Command           | What it does                                                             |
| ----------------- | ------------------------------------------------------------------------ |
| `yarn dev`        | Start dev server in watch mode (`tsx watch`)                             |
| `yarn build`      | Compile production build to `dist/api`                                   |
| `yarn test`       | Run Jest unit tests (no database required)                               |
| `yarn test:e2e`   | Run API E2E tests (requires running API + Postgres on `:30400`)          |
| `yarn lint`       | Run ESLint across the repository (`--fix` to auto-fix)                   |
| `yarn validate`   | Run Prisma generate, TypeScript (`src`/build/`e2e`), ESLint, Jest, build |
| `yarn db:migrate` | Apply Prisma migrations (`prisma migrate deploy`)                        |

Other tools via Yarn: `yarn prisma generate` (regenerate Prisma client), `yarn prisma db seed` (seed empty DB with demo data), `yarn prettier --write .` (format files).

## Docker

Build locally or pull the multi-arch (`linux/amd64`, `linux/arm64`) release image from GitHub Container Registry:

```bash
docker build -t realworld-api .
docker pull ghcr.io/yurisldk/realworld-api:latest
```

## Contributing

Pull requests are welcome, including AI-assisted ones. See [CONTRIBUTING.md](CONTRIBUTING.md) for workflow details and [AGENTS.md](AGENTS.md) for repository conventions.
