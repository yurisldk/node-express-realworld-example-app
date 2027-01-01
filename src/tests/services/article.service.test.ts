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
    test('returns preview articles without body, uses default limit 20, orders tags asc, and sanitizes filters', async () => {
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
      expect(result.articles[0]).toEqual({
        slug: 'How-to-train-your-dragon-456',
        title: 'How to train your dragon',
        description: 'Ever wonder how?',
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
      expect(result.articles[0]).not.toHaveProperty('body');
      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [{ author: { username: { equals: 'RealWorld' } } }],
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: 0,
          take: 20,
          include: expect.objectContaining({
            tagList: {
              select: { name: true },
              orderBy: { name: 'asc' },
            },
          }),
        })
      );
    });

    test('honors explicit limit=0 without falling back to default 20', async () => {
      prismaArticleMock.count.mockResolvedValue(5);
      prismaArticleMock.findMany.mockResolvedValue([]);

      await getArticles({ limit: '0', offset: '0' });

      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 0 })
      );
    });
  });

  describe('getFeed', () => {
    test('fetches followed authors feed without body and with sanitized offset and limit', async () => {
      prismaArticleMock.count.mockResolvedValue(1);
      prismaArticleMock.findMany.mockResolvedValue([makeDbArticle()]);

      const result = await getFeed('2', '5', 123);

      expect(result.articlesCount).toBe(1);
      expect(result.articles[0]).not.toHaveProperty('body');
      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { author: { followedBy: { some: { id: 123 } } } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: 2,
          take: 5,
        })
      );
    });

    test('uses default limit 20 when limit is omitted', async () => {
      prismaArticleMock.count.mockResolvedValue(0);
      prismaArticleMock.findMany.mockResolvedValue([]);

      await getFeed(undefined, undefined, 123);

      expect(prismaArticleMock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 })
      );
    });
  });

  describe('createArticle', () => {
    test('creates article with trimmed fields, unique slug, and deduplicated tags', async () => {
      prismaArticleMock.create.mockImplementation(async ({ data }) =>
        makeDbArticle({
          slug: data.slug,
          title: data.title,
          description: data.description,
          body: data.body,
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

      expect(result.slug).toMatch(/^hello-world-[0-9a-f]{8}$/);
      expect(result.body).toBe('Body');
      expect(result.tagList).toEqual(['react', 'ts']);
      expect(prismaArticleMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Hello World',
            description: 'Desc',
            body: 'Body',
            slug: expect.stringMatching(/^hello-world-[0-9a-f]{8}$/),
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

    test('allows duplicate titles with distinct slugs and retries on slug collision (P2002)', async () => {
      prismaArticleMock.create
        .mockRejectedValueOnce({ code: 'P2002' })
        .mockImplementationOnce(async ({ data }) =>
          makeDbArticle({ slug: data.slug, title: data.title })
        )
        .mockImplementationOnce(async ({ data }) =>
          makeDbArticle({ slug: data.slug, title: data.title })
        );

      const first = await createArticle(
        { title: 'Same Title', description: 'd1', body: 'b1' },
        123
      );
      const second = await createArticle(
        { title: 'Same Title', description: 'd2', body: 'b2' },
        123
      );

      expect(prismaArticleMock.create).toHaveBeenCalledTimes(3);
      expect(first.slug).not.toBe(second.slug);
    });

    test('generates non-empty slug base when slugify returns empty string', async () => {
      prismaArticleMock.create.mockImplementation(async ({ data }) =>
        makeDbArticle({ slug: data.slug, title: '🚀' })
      );

      const result = await createArticle(
        { title: '🚀', description: 'd', body: 'b' },
        123
      );

      expect(result.slug).toMatch(/^f09f9a80-[0-9a-f]{8}$/);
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
      prismaArticleMock.create.mockRejectedValue({ code: 'P2025' });

      await expect(
        createArticle({ title: 'T', description: 'd', body: 'b' }, 999)
      ).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { token: ['is missing'] } },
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

    test('throws 403 with article forbidden payload when updating another user article', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        title: 'Original',
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        author: { id: 999, username: 'other-user' },
      });

      await expect(
        updateArticle({ title: 'Updated' }, 'some-slug', 456)
      ).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { article: ['forbidden'] },
        },
      });
    });

    test('preserves existing tags and slug when updating body or keeping same title, and advances updatedAt', async () => {
      const futureTimestamp = new Date(Date.now() + 60_000);
      prismaArticleMock.findFirst.mockResolvedValue({
        title: 'Same Title',
        updatedAt: futureTimestamp,
        author: { id: 456, username: 'RealWorld' },
      });
      prismaArticleMock.update.mockResolvedValue(
        makeDbArticle({ body: 'Updated body' })
      );

      await updateArticle(
        { title: 'Same Title', body: 'Updated body' },
        'some-slug',
        456
      );

      expect(prismaArticleMock.update).toHaveBeenCalledTimes(1);
      const updateData = prismaArticleMock.update.mock.calls[0][0].data;
      expect(updateData).not.toHaveProperty('tagList');
      expect(updateData).not.toHaveProperty('slug');
      expect(updateData.body).toBe('Updated body');
      expect((updateData.updatedAt as Date).getTime()).toBeGreaterThan(
        futureTimestamp.getTime()
      );
    });

    test('generates a new unique slug only when title changes', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        title: 'Old Title',
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        author: { id: 456, username: 'RealWorld' },
      });
      prismaArticleMock.update.mockImplementation(async ({ data }) =>
        makeDbArticle({ slug: data.slug, title: data.title })
      );

      const updated = await updateArticle(
        { title: 'New Title' },
        'old-title-12345678',
        456
      );

      expect(updated.slug).toMatch(/^new-title-[0-9a-f]{8}$/);
      expect(updated.slug).not.toBe('old-title-12345678');
    });

    test('clears all tags atomically when tagList is []', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        title: 'Original',
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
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

    test('throws 403 with article forbidden payload when deleting another user article', async () => {
      prismaArticleMock.findFirst.mockResolvedValue({
        author: { id: 999, username: 'other-user' },
      });

      await expect(deleteArticle('some-slug', 456)).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { article: ['forbidden'] },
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

    test('maps Prisma P2025 to 401 token is missing', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
      prismaCommentMock.create.mockRejectedValue({ code: 'P2025' });

      await expect(
        addComment('Nice post', 'some-slug', 999)
      ).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { token: ['is missing'] } },
      });
    });
  });

  describe('deleteComment', () => {
    test('throws 404 article not found when slug does not exist', async () => {
      prismaArticleMock.findUnique.mockResolvedValue(null);

      await expect(
        deleteComment(99999, 456, 'missing-slug')
      ).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
      expect(prismaCommentMock.findFirst).not.toHaveBeenCalled();
    });

    test('throws 404 comment not found without querying comment table on non-numeric comment id', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });

      await expect(deleteComment('abc', 456, 'some-slug')).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { comment: ['not found'] } },
      });
      expect(prismaCommentMock.findFirst).not.toHaveBeenCalled();
    });

    test('throws 404 when comment is not found for the existing article', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
      prismaCommentMock.findFirst.mockResolvedValue(null);

      await expect(deleteComment(123, 456, 'some-slug')).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { comment: ['not found'] } },
      });
      expect(prismaCommentMock.findFirst).toHaveBeenCalledWith({
        where: { id: 123, articleId: 10 },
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

    test('throws 403 with comment forbidden payload when deleting another user comment', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
      prismaCommentMock.findFirst.mockResolvedValue({
        author: { id: 999, username: 'other-user' },
      });

      await expect(deleteComment(123, 456, 'some-slug')).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { comment: ['forbidden'] },
        },
      });
      expect(prismaCommentMock.delete).not.toHaveBeenCalled();
    });

    test('deletes own comment', async () => {
      prismaArticleMock.findUnique.mockResolvedValue({ id: 10 });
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
        payload: { errors: { token: ['is missing'] } },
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
