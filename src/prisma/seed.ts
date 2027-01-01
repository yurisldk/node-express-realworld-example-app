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
      body: 'Conduit is a Medium-style blogging app built against the shared RealWorld API specification. Sign in as demo@example.com to explore your personal feed, write articles, favorite posts, and leave comments.',
      tagList: ['realworld', 'architecture'],
    },
    demo.id,
  );

  const fsdArticle = await createArticle(
    {
      title: 'Structuring React Apps with Page-Scoped FSD',
      description:
        'Keeping routes isolated with a strict three-layer dependency boundary.',
      body: 'Organizing a React application into app, pages, and shared layers keeps each route self-contained. Loaders, actions, and UI components stay close to the page they serve, while shared primitives remain reusable and dependency-checked.',
      tagList: ['react', 'architecture', 'typescript'],
    },
    alice.id,
  );

  const openapiArticle = await createArticle(
    {
      title: 'Type-Safe API Clients with OpenAPI and Zod',
      description:
        'Generating fetchers and runtime validation schemas from a single contract.',
      body: 'Keeping an OpenAPI specification as the source of truth eliminates drift between backend responses and frontend types. Generated Zod schemas catch contract mismatches at the boundary before they reach UI components.',
      tagList: ['typescript', 'react'],
    },
    alice.id,
  );

  const expressArticle = await createArticle(
    {
      title: 'Building a Clean Express 5 and Prisma 7 API',
      description:
        'Consistent error envelopes, strict TypeScript, and predictable service boundaries.',
      body: 'Express 5 handles async route rejections natively, removing boilerplate error wrappers. Combined with Prisma 7 and a unified error response shape, controllers stay thin and domain services remain straightforward to unit test.',
      tagList: ['nodejs', 'typescript'],
    },
    bob.id,
  );

  await createArticle(
    {
      title: 'Pragmatic Testing Pyramid for Full-Stack Apps',
      description:
        'Balancing fast unit/component tests with focused API and Playwright smoke suites.',
      body: 'Cover edge cases and validation rules in fast unit and MSW component tests, then reserve end-to-end tests for critical user journeys that prove the real stack works together.',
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
