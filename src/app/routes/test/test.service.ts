import prisma from '../../../prisma/prisma-client';

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE "Comment", "Article", "User", "Tag" RESTART IDENTITY CASCADE
  `);
}
