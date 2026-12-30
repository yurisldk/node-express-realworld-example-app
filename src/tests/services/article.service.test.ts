import prismaMock from '../prisma-mock';
import {
  deleteArticle,
  deleteComment,
  favoriteArticle,
  unfavoriteArticle,
  updateArticle,
} from '../../app/routes/article/article.service';

const prismaCommentMock = prismaMock.comment as unknown as {
  findFirst: { mockResolvedValue: (value: unknown) => void };
  delete: unknown;
};

const prismaArticleMock = prismaMock.article as unknown as {
  findFirst: { mockResolvedValue: (value: unknown) => void };
  delete: unknown;
};

describe('ArticleService', () => {
  describe('deleteComment', () => {
    test('should throw 404 with structured error when comment is not found', async () => {
      // Given
      const id = 123;
      const idUser = 456;

      // When
      prismaCommentMock.findFirst.mockResolvedValue(null);

      // Then
      await expect(deleteComment(id, idUser)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { comment: ['not found'] } },
      });
      expect(prismaCommentMock.findFirst).toHaveBeenCalledWith({
        where: { id },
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

    test('should throw 403 with structured error when deleting another user comment', async () => {
      const id = 123;
      const requesterId = 456;

      prismaCommentMock.findFirst.mockResolvedValue({
        author: { id: 999, username: 'other-user' },
      });

      await expect(deleteComment(id, requesterId)).rejects.toMatchObject({
        errorCode: 403,
        payload: {
          errors: { body: ['You are not authorized to delete this comment'] },
        },
      });
      expect(prismaCommentMock.delete).not.toHaveBeenCalled();
    });
  });

  describe('updateArticle', () => {
    test('should throw 404 with structured error when article is not found', async () => {
      prismaArticleMock.findFirst.mockResolvedValue(null);

      await expect(
        updateArticle({ title: 'Updated' }, 'missing-slug', 456)
      ).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });

    test('should throw 403 with structured error when updating another user article', async () => {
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
  });

  describe('deleteArticle', () => {
    test('should throw 404 with structured error when article is not found', async () => {
      prismaArticleMock.findFirst.mockResolvedValue(null);

      await expect(deleteArticle('missing-slug', 456)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { article: ['not found'] } },
      });
    });

    test('should throw 403 with structured error when deleting another user article', async () => {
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
  });

  describe('favoriteArticle', () => {
    test('should return the favorited article', async () => {
      // Given
      const slug = 'How-to-train-your-dragon';
      const username = 'RealWorld';

      const mockedUserResponse = {
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        password: '1234',
        bio: null,
        image: null,
        token: '',
        demo: false,
      };

      const mockedArticleResponse = {
        id: 123,
        slug: 'How-to-train-your-dragon',
        title: 'How to train your dragon',
        description: '',
        body: '',
        createdAt: new Date(),
        updatedAt: new Date(),
        authorId: 456,
        tagList: [],
        favoritedBy: [],
        author: {
          username: 'RealWorld',
          bio: null,
          image: null,
          followedBy: [],
        },
      };

      // When
      // @ts-ignore
      prismaMock.user.findUnique.mockResolvedValue(mockedUserResponse);
      // @ts-ignore
      prismaMock.article.update.mockResolvedValue(mockedArticleResponse);

      // Then
      await expect(favoriteArticle(slug, mockedUserResponse.id)).resolves.toHaveProperty(
        'favoritesCount',
      );
    });

    test('should throw an error if no user is found', async () => {
      // Given
      const id = 123;
      const slug = 'how-to-train-your-dragon';
      const username = 'RealWorld';

      // When
      prismaMock.user.findUnique.mockResolvedValue(null);

      // Then
      await expect(favoriteArticle(slug, id)).rejects.toThrowError();
    });
  });
  describe('unfavoriteArticle', () => {
    test('should return the unfavorited article', async () => {
      // Given
      const slug = 'How-to-train-your-dragon';
      const username = 'RealWorld';

      const mockedUserResponse = {
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        password: '1234',
        bio: null,
        image: null,
        token: '',
        demo: false,
      };

      const mockedArticleResponse = {
        id: 123,
        slug: 'How-to-train-your-dragon',
        title: 'How to train your dragon',
        description: '',
        body: '',
        createdAt: new Date(),
        updatedAt: new Date(),
        authorId: 456,
        tagList: [],
        favoritedBy: [],
        author: {
          username: 'RealWorld',
          bio: null,
          image: null,
          followedBy: [],
        },
      };

      // When
      prismaMock.user.findUnique.mockResolvedValue(mockedUserResponse);
      prismaMock.article.update.mockResolvedValue(mockedArticleResponse);

      // Then
      await expect(unfavoriteArticle(slug, mockedUserResponse.id)).resolves.toHaveProperty(
        'favoritesCount',
      );
    });

    test('should throw an error if no user is found', async () => {
      // Given
      const id = 123;
      const slug = 'how-to-train-your-dragon';
      const username = 'RealWorld';

      // When
      prismaMock.user.findUnique.mockResolvedValue(null);

      // Then
      await expect(unfavoriteArticle(slug, id)).rejects.toThrowError();
    });
  });
});
