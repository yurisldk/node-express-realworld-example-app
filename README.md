# RealWorld Backend — Node/Express/Prisma

![Node/Express/Prisma Example App](project-logo.png)

## Description

A full-featured backend implementation of the RealWorld API specification using Node.js (Express), Prisma ORM, and PostgreSQL. Supports CRUD, authentication, tests, migrations, and Docker deployment. Serves as the backend for [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

## Technologies

- Node.js 22, Express 5
- TypeScript
- Prisma ORM 7
- PostgreSQL
- Jest (unit/e2e tests)
- ESLint 9, Prettier
- Docker, Docker Compose

## Directory Structure

- `src/app/routes/` — main routes (article, auth, profile, tag)
- `src/prisma/` — Prisma schema, migrations, client
- `src/tests/` — unit tests for services
- `e2e/` — e2e tests (Jest)
- `src/assets/` — static files

## Quick Start

Both the backend (`http://localhost:30400/api`) and frontend (`http://localhost:30401`) can run locally or in Docker in any combination.

Requires Docker and Docker Compose (plus Node.js and Yarn for local host development). On macOS, you can use [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [Colima](https://github.com/abiosoft/colima) (start it first):

```bash
colima start --cpu 2 --memory 2
```

### 1. Start the backend (`http://localhost:30400/api`)

- **Container (recommended):**

```bash
docker compose up -d
```

Add `--build` to rebuild the image after local code changes (`docker compose up -d --build`). PostgreSQL is exposed on `localhost:30432`; on first start, migrations run automatically and an empty database is seeded with demo data (`AUTO_SEED=true`).

- **Local Node (PostgreSQL in Docker):**

```bash
docker compose up -d db
yarn install
yarn migrate
yarn dev
```

`yarn install` automatically creates `.env` from `.env.example` and generates the Prisma client.

### 2. Optional: start the frontend (`http://localhost:30401`)

- **Container (no need to clone the frontend repo):**

```bash
docker run --rm -p 30401:80 ghcr.io/yurisldk/realworld:latest
```

- **Local frontend:** run `yarn install && yarn start` in [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

### Notes & Cleanup

- Demo accounts (password for all: `test-password`): `maxuser@example.com`, `noimageuser@example.com`, `nobiouser@example.com`, `minuser@example.com`.
- Optional: re-seed demo data while the API is running with `yarn db:seed`, or set `MIN_REQUEST_DELAY_MS` / `MAX_REQUEST_DELAY_MS` in `.env` to simulate network latency (defaults to `0`).
- Stop containers: `docker compose down` (and `colima stop` on macOS if using Colima).
- Reset and re-seed demo data: `docker compose down -v && docker compose up -d`.

## Verification

```bash
yarn validate
```

Runs Prisma client generation, TypeScript typecheck, ESLint, unit tests, and production build.

## Deployment

Build image:

```bash
docker build -t realworld-api .
```

## Links & Contacts

- [RealWorld API Spec](https://github.com/gothinkster/realworld/tree/main/api)
- [Frontend](https://github.com/yurisldk/realworld-react-fsd)
- [Issue tracker](https://github.com/yurisldk/node-express-realworld-example-app/issues)
