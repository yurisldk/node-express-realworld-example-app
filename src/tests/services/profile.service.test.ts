import prismaMock from '../prisma-mock';
import {
  followUser,
  getProfile,
  unfollowUser,
} from '../../app/routes/profile/profile.service';

const prismaUserMock = prismaMock.user as unknown as {
  findUnique: jest.Mock;
  update: jest.Mock;
};

describe('ProfileService', () => {
  describe('getProfile', () => {
    test('returns profile with following flag for authenticated viewer', async () => {
      prismaUserMock.findUnique.mockResolvedValue({
        username: 'RealWorld',
        bio: 'bio',
        image: null,
        followedBy: [{ id: 123 }],
      });

      await expect(getProfile('RealWorld', 123)).resolves.toEqual({
        username: 'RealWorld',
        bio: 'bio',
        image: null,
        following: true,
      });
    });

    test('throws 404 when profile is not found', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);

      await expect(getProfile('MissingUser', 123)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { profile: ['not found'] } },
      });
    });
  });

  describe('followUser', () => {
    test('returns profile with following=true', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 456 })
        .mockResolvedValueOnce({ id: 123 });
      prismaUserMock.update.mockResolvedValue({
        username: 'AnotherUser',
        bio: null,
        image: null,
        followedBy: [{ id: 123 }],
      });

      await expect(followUser('AnotherUser', 123)).resolves.toEqual({
        username: 'AnotherUser',
        bio: null,
        image: null,
        following: true,
      });
    });

    test('throws 404 when target user is not found', async () => {
      prismaUserMock.findUnique.mockResolvedValueOnce(null);

      await expect(followUser('MissingUser', 123)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { profile: ['not found'] } },
      });
      expect(prismaUserMock.update).not.toHaveBeenCalled();
    });

    test('throws 401 when acting user no longer exists', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 456 })
        .mockResolvedValueOnce(null);

      await expect(followUser('AnotherUser', 999)).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { body: ['missing authorization credentials'] } },
      });
      expect(prismaUserMock.update).not.toHaveBeenCalled();
    });
  });

  describe('unfollowUser', () => {
    test('returns profile with following=false', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 456 })
        .mockResolvedValueOnce({ id: 123 });
      prismaUserMock.update.mockResolvedValue({
        username: 'AnotherUser',
        bio: null,
        image: null,
        followedBy: [],
      });

      await expect(unfollowUser('AnotherUser', 123)).resolves.toEqual({
        username: 'AnotherUser',
        bio: null,
        image: null,
        following: false,
      });
    });

    test('throws 404 when target user is not found', async () => {
      prismaUserMock.findUnique.mockResolvedValueOnce(null);

      await expect(unfollowUser('MissingUser', 123)).rejects.toMatchObject({
        errorCode: 404,
        payload: { errors: { profile: ['not found'] } },
      });
      expect(prismaUserMock.update).not.toHaveBeenCalled();
    });

    test('throws 401 when acting user no longer exists', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 456 })
        .mockResolvedValueOnce(null);

      await expect(unfollowUser('AnotherUser', 999)).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { body: ['missing authorization credentials'] } },
      });
      expect(prismaUserMock.update).not.toHaveBeenCalled();
    });
  });
});
