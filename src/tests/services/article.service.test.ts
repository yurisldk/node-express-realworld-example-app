import prismaMock from '../prisma-mock';
import {
  addComment,
  createArticle,
  deleteArticle,
  deleteComment,
  favoriteArticle,
  getArticle,
  getArticles,
  getCommentsByArticle,
  getFeed,
  unfavoriteArticle,
  updateArticle,
} from '../../app/routes/article/article.service';

const prismaCommentMock = prismaMock.comment as unknown as {
  findFirst: jest.Mock;
  create: jest.Mock;
  delete: jest.Mock;
};

const prismaArticleMock = prismaMock.article as unknown as {
  count: jest.Mock;
  findMany: jest.Mock;
  findUnique: jest.Mock;
  findFirst: jest.Mock;
  create: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
};

const prismaUserMock = prismaMock.user as unknown as {
  findUnique: jest.Mock;
};

const makeDbArticle = (overrides: Record<string, unknown> = {}) => ({
  id: 10,
  authorId: 456,
  slug: 'How-to-train-your-dragon-456',
  title: 'How to train your dragon',
  description: 'Ever wonder how?',
  body: 'You have to believe',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  tagList: [{ name: 'dragons' }],
  favoritedBy: [{ id: 123 }],
  author: {
    username: 'RealWorld',
    bio: 'bio',
    image: null,
    followedBy: [{ id: 123 }],
  },
  ...overrides,
});

describe('ArticleService', () => {
  describe('getArticles', () => {
    test('returns mapped articles and sanitizes invalid pagination and repeated filters', async () => {
      prismaArticleMock.count.mockResolvedValue(1);
      prismaArticleMock.findMany.mockResolvedValue([makeDbArticle()]);

      const result = await getArticles(
        {
          author: ['RealWorld', 'Other'],
          tag: ' ',
          offset: '-5',
          limit: '1.5',
        },
        123
      );

      expect(result.articlesCount).toBe(1);
      expect(result.articles).toHaveLength(1);
      expect(result.articles[0]).toMatchObject({
        slug: 'How-to-train-your-dragon-456',
        favorited: true,
        favoritesCount: 1,
        tagList: ['dragons'],
        author: { username: 'RealWorld', following: true },
      });
      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [{ author: { username: { equals: 'RealWorld' } } }],
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: 0,
          take: 10,
        })
      );
    });

    test('honors explicit limit=0 without falling back to default 10', async () => {
      prismaArticleMock.count.mockResolvedValue(5);
      prismaArticleMock.findMany.mockResolvedValue([]);

      await getArticles({ limit: '0', offset: '0' });

      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 0 })
      );
    });
  });

  describe('getFeed', () => {
    test('fetches followed authors feed with sanitized offset and limit', async () => {
      prismaArticleMock.count.mockResolvedValue(1);
      prismaArticleMock.findMany.mockResolvedValue([makeDbArticle()]);

      const result = await getFeed('2', '5', 123);

      expect(result.articlesCount).toBe(1);
      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { author: { followedBy: { some: { id: 123 } } } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: 2,
          take: 5,
        })
      );
    });
  });

  describe('createArticle', () => {
    test('creates article with trimmed fields and deduplicated tags', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);
      prismaArticleMock.create.mockResolvedValue(
        makeDbArticle({
          slug: 'Hello-World-123',
          title: 'Hello World',
          tagList: [{ name: 'react' }, { name: 'ts' }],
          favoritedBy: [],
        })
      );

      const result = await createArticle(
        {
          title: ' Hello World ',
          description: ' Desc ',
          body: ' Body ',
          tagList: [' react ', 'ts', 'react', '   '],
        },
        123
      );

      expect(result.slug).toBe('Hello-World-123');
      expect(result.tagList).toEqual(['react', 'ts']);
      expect(prismaArticleMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Hello World',
            description: 'Desc',
            body: 'Body',
            slug: 'Hello-World-123',
            tagList: {
              connectOrCreate: [
                { create: { name: 'react' }, where: { name: 'react' } },
                { create: { name: 'ts' }, where: { name: 'ts' } },
              ],
            },
          }),
        })
      );
    });

    test('generates non-empty slug base when slugify returns empty string', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);
      prismaArticleMock.create.mockResolvedValue(
        makeDbArticle({ slug: 'f09f9a80-123', title: '🚀' })
      );

      await createArticle(
        { title: '🚀', description: 'd', body: 'b' },
        123
      );

      expect(prismaArticleMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            slug: 'f09f9a80-123',
          }),
        })
      );
    });

    test('rejects missing payload, blank fields, and non-string tagList with 422', async () => {
      await expect(
        createArticle(
          undefined as unknown as Parameters<typeof createArticle>[0],
          123
        )
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { article: ["can't be blank"] } },
      });

      await expect(
        createArticle({ title: '   ', description: 'd', body: 'b' }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { title: ["can't be blank"] } },
      });

      await expect(
        createArticle(
          {
            title: 'T',
            description: 'd',
            body: 'b',
            tagList: [123 as unknown as string],
          },
          123
        )
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { tagList: ['must contain only strings'] } },
      });
    });

    test('maps Prisma P2025 (deleted acting user) to 401', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);
      prismaArticleMock.create.mockRejectedValue({ code: 'P2025' });

      await expect(
        createArticle({ title: 'T', description: 'd', body: 'b' }, 999)
      ).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { body: ['missing authorization credentials'] } },
      });
    });
  });

  describe('getArticle', () => {
    test('throws 404 when article does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);

      await expect(getArticle('missing-slug')).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });
  });

  describe('updateArticle', () => {
    test('throws 404 when article is not found', async () => {
      prismaArticleMock.findFirst.mockResolvedValue(null);

      await expect(
        updateArticle({ title: 'Updated' }, 'missing-slug', 456)
      ).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });

    test('throws 403 when updating another user article', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        author: { id: 999, username: 'other-user' },
      });

      await expect(
        updateArticle({ title: 'Updated' }, 'some-slug', 456)
      ).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { body: ['You are not authorized to update this article'] },
        },
      });
    });

    test('preserves existing tags when tagList is omitted in partial update', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        author: { id: 456, username: 'RealWorld' },
      });
      prismaArticleMock.update.mockResolvedValue(
        makeDbArticle({ body: 'Updated body' })
      );

      await updateArticle({ body: 'Updated body' }, 'some-slug', 456);

      expect(prismaArticleMock.update).toHaveBeenCalledTimes(1);
      const updateData = prismaArticleMock.update.mock.calls[0][0].data;
      expect(updateData).not.toHaveProperty('tagList');
      expect(updateData.body).toBe('Updated body');
    });

    test('clears all tags atomically when tagList is []', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        author: { id: 456, username: 'RealWorld' },
      });
      prismaArticleMock.update.mockResolvedValue(
        makeDbArticle({ tagList: [] })
      );

      await updateArticle({ tagList: [] }, 'some-slug', 456);

      expect(prismaArticleMock.update).toHaveBeenCalledTimes(1);
      expect(prismaArticleMock.update.mock.calls[0][0].data.tagList).toEqual({
        set: [],
        connectOrCreate: [],
      });
    });
  });

  describe('deleteArticle', () => {
    test('throws 404 when article is not found', async () => {
      prismaArticleMock.findFirst.mockResolvedValue(null);

      await expect(deleteArticle('missing-slug', 456)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });

    test('throws 403 when deleting another user article', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        author: { id: 999, username: 'other-user' },
      });

      await expect(deleteArticle('some-slug', 456)).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { body: ['You are not authorized to delete this article'] },
        },
      });
      expect(prismaArticleMock.delete).not.toHaveBeenCalled();
    });

    test('deletes own article', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        author: { id: 456, username: 'RealWorld' },
      });
      prismaArticleMock.delete.mockResolvedValue({});

      await deleteArticle('some-slug', 456);

      expect(prismaArticleMock.delete).toHaveBeenCalledWith({
        where: { slug: 'some-slug' },
      });
    });
  });

  describe('getCommentsByArticle', () => {
    test('throws 404 when article does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);

      await expect(getCommentsByArticle('missing-slug')).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });

    test('returns comments ordered deterministically for any user', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({
        comments: [
          {
            id: 2,
            createdAt: new Date('2026-01-02T00:00:00.000Z'),
            updatedAt: new Date('2026-01-02T00:00:00.000Z'),
            body: 'Hello',
            author: {
              username: 'alice',
              bio: null,
              image: null,
              followedBy: [{ id: 123 }],
            },
          },
        ],
      });

      const comments = await getCommentsByArticle('some-slug', 123);

      expect(comments).toEqual([
        {
          id: 2,
          createdAt: new Date('2026-01-02T00:00:00.000Z'),
          updatedAt: new Date('2026-01-02T00:00:00.000Z'),
          body: 'Hello',
          author: {
            username: 'alice',
            bio: null,
            image: null,
            following: true,
          },
        },
      ]);
    });
  });

  describe('addComment', () => {
    test('rejects blank or non-string comment body with 422', async () => {
      await expect(addComment('   ', 'some-slug', 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { body: ["can't be blank"] } },
      });
      await expect(addComment(undefined, 'some-slug', 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { body: ["can't be blank"] } },
      });
    });

    test('throws 404 when article does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);

      await expect(
        addComment('Nice post', 'missing-slug', 123)
      ).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
      expect(prismaCommentMock.create).not.toHaveBeenCalled();
    });
  });

  describe('deleteComment', () => {
    test('throws 404 without querying Prisma on non-numeric comment id', async () => {
      await expect(deleteComment('abc', 456, 'some-slug')).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { comment: ['not found'] } },
      });
      expect(prismaCommentMock.findFirst).not.toHaveBeenCalled();
    });

    test('throws 404 when comment is not found for the given slug', async () => {
      prismaCommentMock.findFirst.mockResolvedValue(null);

      await expect(deleteComment(123, 456, 'some-slug')).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { comment: ['not found'] } },
      });
      expect(prismaCommentMock.findFirst).toHaveBeenCalledWith({
        where: { id: 123, article: { slug: 'some-slug' } },
        select: {
          author: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });
    });

    test('throws 403 when deleting another user comment', async () => {
      prismaCommentMock.findFirst.mockResolvedValue({
        author: { id: 999, username: 'other-user' },
      });

      await expect(deleteComment(123, 456, 'some-slug')).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { body: ['You are not authorized to delete this comment'] },
        },
      });
      expect(prismaCommentMock.delete).not.toHaveBeenCalled();
    });

    test('deletes own comment', async () => {
      prismaCommentMock.findFirst.mockResolvedValue({
        author: { id: 456, username: 'owner' },
      });
      prismaCommentMock.delete.mockResolvedValue({});

      await deleteComment('123', 456, 'some-slug');

      expect(prismaCommentMock.delete).toHaveBeenCalledWith({
        where: { id: 123 },
      });
    });
  });

  describe('favoriteArticle', () => {
    test('returns mapped article without leaking favoritedBy, id, or authorId', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
      prismaUserMock.findUnique.mockResolvedValue({ id: 123 });
      prismaArticleMock.update.mockResolvedValue(makeDbArticle());

      const result = await favoriteArticle('How-to-train-your-dragon-456', 123);

      expect(result).toEqual({
        slug: 'How-to-train-your-dragon-456',
        title: 'How to train your dragon',
        description: 'Ever wonder how?',
        body: 'You have to believe',
        tagList: ['dragons'],
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        favorited: true,
        favoritesCount: 1,
        author: {
          username: 'RealWorld',
          bio: 'bio',
          image: null,
          following: true,
        },
      });
      expect(result).not.toHaveProperty('favoritedBy');
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('authorId');
    });

    test('throws 404 when article does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);

      await expect(favoriteArticle('missing-slug', 123)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
      expect(prismaArticleMock.update).not.toHaveBeenCalled();
    });

    test('throws 401 when acting user does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
      prismaUserMock.findUnique.mockResolvedValue(null);

      await expect(favoriteArticle('some-slug', 999)).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { body: ['missing authorization credentials'] } },
      });
      expect(prismaArticleMock.update).not.toHaveBeenCalled();
    });
  });

  describe('unfavoriteArticle', () => {
    test('returns mapped article with favorited=false and no leaked fields', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
      prismaUserMock.findUnique.mockResolvedValue({ id: 123 });
      prismaArticleMock.update.mockResolvedValue(
        makeDbArticle({ favoritedBy: [] })
      );

      const result = await unfavoriteArticle('How-to-train-your-dragon-456', 123);

      expect(result.favorited).toBe(false);
      expect(result.favoritesCount).toBe(0);
      expect(result).not.toHaveProperty('favoritedBy');
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('authorId');
    });

    test('throws 404 when article does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);

      await expect(unfavoriteArticle('missing-slug', 123)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });
  });
});
