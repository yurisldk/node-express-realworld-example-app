# RealWorld Backend — Node/Express/Prisma

![Node/Express/Prisma Example App](project-logo.png)

## Description

A full-featured backend implementation of the RealWorld API specification using Node.js (Express), Prisma ORM, and PostgreSQL. Supports CRUD, authentication, tests, migrations, and Docker deployment. Serves as the backend for [realworld-react-fsd](https://github.com/yurisldk/realworld-react-fsd).

## Technologies

- Node.js, Express
- TypeScript
- Prisma ORM
- PostgreSQL
- Nx
- Jest (unit/e2e tests)
- Docker, Docker Compose

## Directory Structure

- `src/app/routes/` — main routes (article, auth, profile, tag)
- `src/prisma/` — Prisma schema, migrations, client
- `src/tests/` — unit tests for services
- `e2e/` — e2e tests (Jest)
- `src/assets/` — static files

## Quick Start (Docker — Recommended)

Requires Docker and Docker Compose (for macOS, either [Docker Desktop](https://www.docker.com/products/docker-desktop/) or the lightweight open-source [Colima](https://github.com/abiosoft/colima) runtime via Homebrew).

```bash
docker compose up -d
```

- API: `http://localhost:30400/api`
- PostgreSQL: `localhost:30432`
- On first start, migrations run automatically and an empty database is seeded with demo users, articles, tags, and comments (`AUTO_SEED=true`).

Demo accounts (password for all: `test-password`):

- `maxuser@example.com`
- `noimageuser@example.com`
- `nobiouser@example.com`
- `minuser@example.com`

Stop containers:

```bash
docker compose down
```

Reset and re-seed demo data (removes the database volume and starts fresh):

```bash
docker compose down -v && docker compose up -d
```

## Local Development (API on Host, PostgreSQL in Docker)

1. Start PostgreSQL:

```bash
docker compose up -d db
```

2. Install dependencies (automatically creates `.env` from `.env.example` and generates Prisma client):

```bash
yarn install
```

3. Apply database migrations and start the dev server:

```bash
yarn migrate
yarn dev
```

- API: `http://localhost:30400/api`
- Optional: re-seed demo data while the API is running with `yarn db:seed`.
- Optional: set `MIN_REQUEST_DELAY_MS` and `MAX_REQUEST_DELAY_MS` in `.env` to simulate network latency (defaults to `0`).

## Verification

```bash
yarn validate
```

Runs Prisma client generation, TypeScript typecheck, unit tests, and production build.

## Deployment

Build image:

```bash
docker build -t realworld-api .
```

## Links & Contacts

- [RealWorld API Spec](https://github.com/gothinkster/realworld/tree/main/api)
- [Frontend](https://github.com/yurisldk/realworld-react-fsd)
- [Issue tracker](https://github.com/yurisldk/node-express-realworld-example-app/issues)
