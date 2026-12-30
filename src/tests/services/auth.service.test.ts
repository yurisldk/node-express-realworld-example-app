import * as bcrypt from 'bcryptjs';
import prismaMock from '../prisma-mock';
import {
  createUser,
  getCurrentUser,
  login,
  updateUser,
} from '../../app/routes/auth/auth.service';

const prismaUserMock = prismaMock.user as unknown as {
  create: jest.Mock;
  update: jest.Mock;
  findUnique: jest.Mock;
};

describe('AuthService', () => {
  describe('createUser', () => {
    test('creates new user with default avatar and returns token', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.create.mockResolvedValue({
        id: 123,
        username: 'real world',
        email: 'realworld@example.com',
        bio: null,
        image: 'https://api.dicebear.com/7.x/bottts/svg?seed=real%20world',
      });

      const result = await createUser({
        username: ' real world ',
        email: ' realworld@example.com ',
        password: ' secret ',
      });

      expect(result).toMatchObject({
        id: 123,
        username: 'real world',
        email: 'realworld@example.com',
        token: expect.any(String),
      });
      expect(prismaUserMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            username: 'real world',
            email: 'realworld@example.com',
            image: 'https://api.dicebear.com/7.x/bottts/svg?seed=real%20world',
          }),
        })
      );
    });

    test('preserves explicit empty image when provided', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.create.mockResolvedValue({
        id: 1,
        username: 'no_image_user',
        email: 'noimage@example.com',
        bio: '',
        image: '',
      });

      await createUser({
        username: 'no_image_user',
        email: 'noimage@example.com',
        password: 'secret',
        image: '',
        bio: '',
      });

      expect(prismaUserMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            image: '',
            bio: '',
          }),
        })
      );
    });

    test('rejects missing or non-object payload with 422', async () => {
      await expect(
        createUser(undefined as unknown as Parameters<typeof createUser>[0])
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { user: ["can't be blank"] } },
      });
    });

    test.each([
      ['username', { username: ' ', email: 'a@b.com', password: '123' }],
      ['email', { username: 'alice', email: '  ', password: '123' }],
      ['password', { username: 'alice', email: 'a@b.com', password: ' ' }],
      [
        'email',
        {
          username: 'alice',
          email: 123 as unknown as string,
          password: '123',
        },
      ],
    ])('rejects blank or non-string %s with 422', async (field, payload) => {
      await expect(createUser(payload)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { [field]: ["can't be blank"] } },
      });
    });

    test('reports only email conflict when username is available', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 5 })
        .mockResolvedValueOnce(null);

      await expect(
        createUser({
          username: 'fresh',
          email: 'taken@example.com',
          password: 'secret',
        })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ['has already been taken'] } },
      });
    });

    test('reports both email and username conflicts when both are taken', async () => {
      prismaUserMock.findUnique.mockResolvedValue({ id: 123 });

      await expect(
        createUser({
          username: 'RealWorld',
          email: 'realworld@me',
          password: '1234',
        })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: {
          errors: {
            email: ['has already been taken'],
            username: ['has already been taken'],
          },
        },
      });
    });

    test('maps Prisma P2002 race condition to 422', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.create.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['email'] },
      });

      await expect(
        createUser({
          username: 'alice',
          email: 'race@example.com',
          password: 'secret',
        })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ['has already been taken'] } },
      });
    });
  });

  describe('login', () => {
    test('returns user with token on valid credentials', async () => {
      const hashedPassword = await bcrypt.hash('1234', 10);
      prismaUserMock.findUnique.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        password: hashedPassword,
        bio: null,
        image: null,
      });

      const result = await login({ email: 'realworld@me', password: '1234' });

      expect(result).toMatchObject({
        email: 'realworld@me',
        username: 'RealWorld',
        bio: null,
        image: null,
        token: expect.any(String),
      });
      expect(result).not.toHaveProperty('password');
    });

    test('rejects missing payload with 422', async () => {
      await expect(
        login(undefined as unknown as Parameters<typeof login>[0])
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { user: ["can't be blank"] } },
      });
    });

    test('rejects empty email with 422', async () => {
      await expect(
        login({ email: ' ', password: '1234' })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ["can't be blank"] } },
      });
    });

    test('rejects empty password with 422', async () => {
      await expect(
        login({ email: 'realworld@me', password: ' ' })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { password: ["can't be blank"] } },
      });
    });

    test('rejects unknown user with 403', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);

      await expect(
        login({ email: 'no-valid@me', password: '1234' })
      ).rejects.toMatchObject({
        errorCode: 403,
        payload: { errors: { 'email or password': ['is invalid'] } },
      });
    });

    test('rejects wrong password with 403', async () => {
      const hashedPassword = await bcrypt.hash('4321', 10);
      prismaUserMock.findUnique.mockResolvedValue({
        id: 123,
        username: 'Gerome',
        email: 'realworld@me',
        password: hashedPassword,
        bio: null,
        image: null,
      });

      await expect(
        login({ email: 'realworld@me', password: 'wrong' })
      ).rejects.toMatchObject({
        errorCode: 403,
        payload: { errors: { 'email or password': ['is invalid'] } },
      });
    });
  });

  describe('getCurrentUser', () => {
    test('returns user with fresh token', async () => {
      prismaUserMock.findUnique.mockResolvedValue({
        id: 123,
        email: 'alice@example.com',
        username: 'alice',
        bio: null,
        image: null,
      });

      await expect(getCurrentUser(123)).resolves.toMatchObject({
        id: 123,
        email: 'alice@example.com',
        username: 'alice',
        token: expect.any(String),
      });
    });

    test('throws 401 when user from JWT no longer exists', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);

      await expect(getCurrentUser(999)).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { body: ['missing authorization credentials'] } },
      });
    });
  });

  describe('updateUser', () => {
    test('updates bio without checking uniqueness for omitted fields', async () => {
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        bio: 'Updated bio',
        image: null,
      });

      await expect(
        updateUser({ bio: 'Updated bio' }, 123)
      ).resolves.toHaveProperty('token');
      expect(prismaUserMock.findUnique).not.toHaveBeenCalled();
    });

    test('allows clearing bio and image with empty string or null', async () => {
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        bio: '',
        image: null,
      });

      await updateUser({ bio: '', image: null }, 123);

      expect(prismaUserMock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 123 },
          data: { bio: '', image: null },
        })
      );
    });

    test('trims email, username, and password before saving', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'alice',
        email: 'alice@example.com',
        bio: null,
        image: null,
      });

      await updateUser(
        {
          email: ' alice@example.com ',
          username: ' alice ',
          password: ' new-pass ',
        },
        123
      );

      const updateArg = prismaUserMock.update.mock.calls[0][0];
      expect(updateArg.data.email).toBe('alice@example.com');
      expect(updateArg.data.username).toBe('alice');
      await expect(
        bcrypt.compare('new-pass', updateArg.data.password)
      ).resolves.toBe(true);
    });

    test('rejects whitespace-only email, username, or password with 422', async () => {
      await expect(updateUser({ email: '   ' }, 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ["can't be blank"] } },
      });
      await expect(updateUser({ username: '' }, 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { username: ["can't be blank"] } },
      });
      await expect(updateUser({ password: '  ' }, 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { password: ["can't be blank"] } },
      });
    });

    test('allows updating when email and username belong to the same user', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 123 })
        .mockResolvedValueOnce({ id: 123 });
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        bio: null,
        image: null,
      });

      await expect(
        updateUser({ email: 'realworld@me', username: 'RealWorld' }, 123)
      ).resolves.toHaveProperty('token');
    });

    test('rejects duplicate email and username with 422', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 999 })
        .mockResolvedValueOnce({ id: 998 });

      await expect(
        updateUser({ email: 'realworld@me', username: 'RealWorld' }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: {
          errors: {
            email: ['has already been taken'],
            username: ['has already been taken'],
          },
        },
      });
    });

    test('maps Prisma P2025 to 401 when acting user was deleted', async () => {
      prismaUserMock.update.mockRejectedValue({ code: 'P2025' });

      await expect(updateUser({ bio: 'hi' }, 999)).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { body: ['missing authorization credentials'] } },
      });
    });
  });
});
