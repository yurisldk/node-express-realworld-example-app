import 'dotenv/config';
import prisma from './prisma-client';
import { createUser } from '../app/routes/auth/auth.service';
import { followUser } from '../app/routes/profile/profile.service';
import {
  addComment,
  createArticle,
  favoriteArticle,
} from '../app/routes/article/article.service';

const DEMO_PASSWORD = 'demo1234';

async function createSeedUser(input: {
  email: string;
  username: string;
  password: string;
  bio: string;
}): Promise<{ id: number; username: string }> {
  await createUser(input);
  return prisma.user.findUniqueOrThrow({
    where: { username: input.username },
    select: { id: true, username: true },
  });
}

export async function seedDemoData(): Promise<void> {
  const demo = await createSeedUser({
    email: 'demo@example.com',
    username: 'demo',
    password: DEMO_PASSWORD,
    bio: 'Exploring RealWorld Conduit built with React and Express.',
  });
  const alice = await createSeedUser({
    email: 'alice@example.com',
    username: 'alice',
    password: DEMO_PASSWORD,
    bio: 'Frontend engineer writing about React, TypeScript, and architecture.',
  });
  const bob = await createSeedUser({
    email: 'bob@example.com',
    username: 'bob',
    password: DEMO_PASSWORD,
    bio: 'Backend developer focused on Node.js, PostgreSQL, and clean APIs.',
  });

  await followUser(alice.username, demo.id);
  await followUser(bob.username, demo.id);
  await followUser(bob.username, alice.id);

  const conduitArticle = await createArticle(
    {
      title: 'Getting Started with RealWorld Conduit',
      description: 'A quick tour of the RealWorld full-stack example app.',
      body: [
        '**Conduit** is a Medium-style blogging app built against the shared [RealWorld API specification](https://github.com/realworld-apps/realworld).',
        '',
        '## What You Can Try',
        '',
        '- Sign in as `demo@example.com` (password: `demo1234`) to unlock **Your Feed**.',
        '- Create or edit articles with **Markdown** and interactive tag pills.',
        '- Follow authors, favorite posts, and leave or delete comments.',
        '',
        '> Every endpoint and response shape is validated against the official RealWorld Hurl suite.',
      ].join('\n'),
      tagList: ['realworld', 'architecture'],
    },
    demo.id,
  );

  const fsdArticle = await createArticle(
    {
      title: 'Structuring React Apps with Page-Scoped FSD',
      description:
        'Keeping routes isolated with a strict three-layer dependency boundary.',
      body: [
        'Organizing a React application into three strict layers keeps each route self-contained:',
        '',
        '1. **`src/app`** - shell layout, root router, and global error boundary.',
        '2. **`src/pages/*`** - vertical slices with loaders, actions, URL state, and UI.',
        '3. **`src/shared/*`** - API client, router middlewares, and reusable UI primitives.',
        '',
        '```text',
        'app -> pages -> shared',
        '```',
        '',
        'Because `dependency-cruiser` checks imports in CI, cross-page coupling is caught before review.',
      ].join('\n'),
      tagList: ['react', 'architecture', 'typescript'],
    },
    alice.id,
  );

  const openapiArticle = await createArticle(
    {
      title: 'Type-Safe API Clients with OpenAPI and Zod',
      description:
        'Generating fetchers and runtime validation schemas from a single contract.',
      body: [
        'Keeping `openapi.yaml` as the single source of truth eliminates drift between backend responses and frontend types.',
        '',
        '### Key Benefits',
        '',
        '- Orval generates typed TanStack Query options and `zod/mini` schemas automatically.',
        '- Form actions validate `FormData` at the boundary with `validateSchema(...)`.',
        '- Nullable fields (`bio`, `image`) are enforced by the compiler across every component.',
      ].join('\n'),
      tagList: ['typescript', 'react'],
    },
    alice.id,
  );

  const expressArticle = await createArticle(
    {
      title: 'Building a Clean Express 5 and Prisma 7 API',
      description:
        'Consistent error envelopes, strict TypeScript, and predictable service boundaries.',
      body: [
        'Express 5 handles async route rejections natively, removing boilerplate wrapper functions.',
        '',
        '## Unified Error Contract',
        '',
        'All `4xx` and `5xx` errors return a consistent JSON envelope:',
        '',
        '```json',
        '{ "errors": { "credentials": ["invalid"] } }',
        '```',
        '',
        'Combined with Prisma 7 and `"strict": true`, controllers stay thin and services stay easy to unit test.',
      ].join('\n'),
      tagList: ['nodejs', 'typescript'],
    },
    bob.id,
  );

  await createArticle(
    {
      title: 'Pragmatic Testing Pyramid for Full-Stack Apps',
      description:
        'Balancing fast unit/component tests with focused API and Playwright smoke suites.',
      body: [
        'A healthy test suite puts each check at the cheapest layer that proves the behavior:',
        '',
        '- **Unit & MSW tests** (`Vitest` + Testing Library) for parsers, middleware, forms, and error recovery.',
        '- **API contract tests** (`Jest` + official `Hurl` suite) for status codes and response envelopes.',
        '- **Playwright smoke tests** for end-to-end navigation, persistence, and XSS safety in a real browser.',
      ].join('\n'),
      tagList: ['testing', 'architecture'],
    },
    bob.id,
  );

  await favoriteArticle(conduitArticle.slug, alice.id);
  await favoriteArticle(conduitArticle.slug, bob.id);
  await favoriteArticle(fsdArticle.slug, demo.id);
  await favoriteArticle(fsdArticle.slug, bob.id);
  await favoriteArticle(openapiArticle.slug, demo.id);
  await favoriteArticle(expressArticle.slug, alice.id);

  await addComment(
    'Great overview for getting oriented in the codebase.',
    conduitArticle.slug,
    alice.id,
  );
  await addComment(
    'Happy to see the frontend and backend sharing the exact same error contract.',
    conduitArticle.slug,
    bob.id,
  );
  await addComment(
    'Page-scoped slices make it much easier to trace loaders and actions.',
    fsdArticle.slug,
    demo.id,
  );
  await addComment(
    'Generating Zod schemas directly from OpenAPI has saved us from subtle bugs.',
    openapiArticle.slug,
    bob.id,
  );
  await addComment(
    'Strict mode plus Express 5 async handling is a nice upgrade.',
    expressArticle.slug,
    alice.id,
  );
}

export async function seedDatabaseIfEmpty(
  seedFn: () => Promise<void> = seedDemoData,
): Promise<boolean> {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    return false;
  }

  await seedFn();
  return true;
}

if (require.main === module) {
  seedDatabaseIfEmpty()
    .then((seeded) => {
      console.info(
        seeded
          ? 'Seeded demo data into empty database.'
          : 'Database already contains data; skipping seed.',
      );
    })
    .catch((error) => {
      console.error('Failed to seed database', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
