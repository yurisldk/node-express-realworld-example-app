import prismaMock from '../prisma-mock';
import getTags from '../../app/routes/tag/tag.service';

const prismaTagMock = prismaMock.tag as unknown as {
  findMany: jest.Mock;
};

describe('TagService', () => {
  describe('getTags', () => {
    test('returns top 10 tags with at least one article ordered by popularity then name', async () => {
      prismaTagMock.findMany.mockResolvedValue([
        { name: 'react' },
        { name: 'typescript' },
      ]);

      await expect(getTags()).resolves.toEqual(['react', 'typescript']);
      expect(prismaTagMock.findMany).toHaveBeenCalledWith({
        where: {
          articles: {
            some: {},
          },
        },
        select: {
          name: true,
        },
        orderBy: [
          {
            articles: {
              _count: 'desc',
            },
          },
          {
            name: 'asc',
          },
        ],
        take: 10,
      });
    });
  });
});
