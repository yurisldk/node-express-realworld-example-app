# Contributing

Thanks for taking an interest in contributing to `node-express-realworld-example-app`.

## Local setup

```bash
docker compose up -d db
yarn install
yarn db:migrate
yarn dev
```

## Workflow

- Keep pull requests focused and scoped to one change.
- Preserve the RealWorld API contract; call out any breaking or schema-changing edits explicitly.
- After editing `src/prisma/schema.prisma`, run `yarn prisma generate` and add a migration.
- Run `yarn validate` before opening a pull request (and `yarn test:e2e` for API or DB behavior changes).
- Use [Conventional Commits](https://www.conventionalcommits.org/) (enforced by `commitlint` in `.husky/commit-msg`, max 72 characters in the subject line).

## AI-assisted contributions

AI coding assistants and agents are welcome - this repository includes [AGENTS.md](AGENTS.md) so your tools can pick up the project structure, contract rules, and verification commands automatically.

The expectations are the same as for any pull request:

- Understand the code you submit and be ready to discuss it in review.
- Run `yarn validate` locally and make sure checks pass.
- Write pull request descriptions and review replies in your own words.
