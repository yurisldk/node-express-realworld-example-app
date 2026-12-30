import prismaMock from '../prisma-mock';
import { seedDatabaseIfEmpty } from '../../prisma/seed';

const prismaUserMock = prismaMock.user as unknown as {
  count: jest.Mock;
};

describe('Prisma seed', () => {
  describe('seedDatabaseIfEmpty', () => {
    it('skips seeding when users already exist', async () => {
      prismaUserMock.count.mockResolvedValue(2);
      const seedFn = jest.fn().mockResolvedValue(undefined);

      const seeded = await seedDatabaseIfEmpty(seedFn);

      expect(seeded).toBe(false);
      expect(seedFn).not.toHaveBeenCalled();
    });

    it('seeds demo data when database has no users', async () => {
      prismaUserMock.count.mockResolvedValue(0);
      const seedFn = jest.fn().mockResolvedValue(undefined);

      const seeded = await seedDatabaseIfEmpty(seedFn);

      expect(seeded).toBe(true);
      expect(seedFn).toHaveBeenCalledTimes(1);
    });
  });
});
