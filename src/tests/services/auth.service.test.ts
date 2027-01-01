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
    test('creates new user with null default image, preserves password spaces, and returns exactly 5 user fields', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.create.mockResolvedValue({
        id: 123,
        username: 'real world',
        email: 'realworld@example.com',
        bio: null,
        image: null,
      });

      const result = await createUser({
        username: ' real world ',
        email: ' realworld@example.com ',
        password: ' secret12 ',
      });

      expect(result).toEqual({
        username: 'real world',
        email: 'realworld@example.com',
        bio: null,
        image: null,
        token: expect.any(String),
      });
      expect(result).not.toHaveProperty('id');
      const createArg = prismaUserMock.create.mock.calls[0][0];
      expect(createArg.data).toMatchObject({
        username: 'real world',
        email: 'realworld@example.com',
        image: null,
      });
      await expect(
        bcrypt.compare(' secret12 ', createArg.data.password)
      ).resolves.toBe(true);
    });

    test('normalizes empty bio and image strings to null', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.create.mockResolvedValue({
        id: 1,
        username: 'no_image_user',
        email: 'noimage@example.com',
        bio: null,
        image: null,
      });

      await createUser({
        username: 'no_image_user',
        email: 'noimage@example.com',
        password: 'password123',
        image: '',
        bio: '',
      });

      expect(prismaUserMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            image: null,
            bio: null,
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
      ['username', { username: ' ', email: 'a@b.com', password: 'password123' }],
      ['email', { username: 'alice', email: '  ', password: 'password123' }],
      ['password', { username: 'alice', email: 'a@b.com', password: ' ' }],
      [
        'email',
        {
          username: 'alice',
          email: 123 as unknown as string,
          password: 'password123',
        },
      ],
    ])('rejects blank or non-string %s with 422', async (field, payload) => {
      await expect(createUser(payload)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { [field]: ["can't be blank"] } },
      });
    });

    test.each([
      'not-an-email',
      'alice@',
      '@example.com',
      'a b@example.com',
      'alice@@example.com',
      'alice@.com',
      'alice@example.',
      'alice@example..com',
    ])(
      'rejects malformed email %p with 422',
      async (email) => {
        await expect(
          createUser({
            username: 'alice',
            email,
            password: 'password123',
          })
        ).rejects.toMatchObject({
          errorCode: 422,
          payload: { errors: { email: ['is invalid'] } },
        });
      }
    );

    test('rejects password shorter than 8 characters with 422', async () => {
      await expect(
        createUser({
          username: 'alice',
          email: 'alice@example.com',
          password: 'short7c',
        })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: {
          errors: { password: ['is too short (minimum is 8 characters)'] },
        },
      });
    });

    test.each(['bonjour1', 'a'.repeat(64)])(
      'accepts NIST 800-63B password of length %p',
      async (password) => {
        prismaUserMock.findUnique.mockResolvedValue(null);
        prismaUserMock.create.mockResolvedValue({
          id: 10,
          username: 'alice',
          email: 'alice@example.com',
          bio: null,
          image: null,
        });

        await expect(
          createUser({
            username: 'alice',
            email: 'alice@example.com',
            password,
          })
        ).resolves.toHaveProperty('token');
      }
    );

    test('reports only email conflict with 409 when username is available', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 5 })
        .mockResolvedValueOnce(null);

      await expect(
        createUser({
          username: 'fresh',
          email: 'taken@example.com',
          password: 'password123',
        })
      ).rejects.toMatchObject({
        errorCode: 409,
        payload: { errors: { email: ['has already been taken'] } },
      });
    });

    test('reports both email and username conflicts with 409 when both are taken', async () => {
      prismaUserMock.findUnique.mockResolvedValue({ id: 123 });

      await expect(
        createUser({
          username: 'RealWorld',
          email: 'realworld@example.com',
          password: 'password123',
        })
      ).rejects.toMatchObject({
        errorCode: 409,
        payload: {
          errors: {
            email: ['has already been taken'],
            username: ['has already been taken'],
          },
        },
      });
    });

    test('maps Prisma P2002 race condition to 409', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);
      prismaUserMock.create.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['email'] },
      });

      await expect(
        createUser({
          username: 'alice',
          email: 'race@example.com',
          password: 'password123',
        })
      ).rejects.toMatchObject({
        errorCode: 409,
        payload: { errors: { email: ['has already been taken'] } },
      });
    });
  });

  describe('login', () => {
    test('returns user with token on valid credentials without trimming password', async () => {
      const hashedPassword = await bcrypt.hash(' pass1234 ', 10);
      prismaUserMock.findUnique.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@example.com',
        password: hashedPassword,
        bio: null,
        image: null,
      });

      const result = await login({
        email: 'realworld@example.com',
        password: ' pass1234 ',
      });

      expect(result).toEqual({
        email: 'realworld@example.com',
        username: 'RealWorld',
        bio: null,
        image: null,
        token: expect.any(String),
      });
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('id');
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
        login({ email: ' ', password: 'password123' })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ["can't be blank"] } },
      });
    });

    test('rejects malformed email with 422', async () => {
      await expect(
        login({ email: 'alice@', password: 'password123' })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ['is invalid'] } },
      });
    });

    test('rejects empty password with 422', async () => {
      await expect(
        login({ email: 'realworld@example.com', password: ' ' })
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { password: ["can't be blank"] } },
      });
    });

    test('rejects unknown user with 401', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);

      await expect(
        login({ email: 'no-valid@example.com', password: 'password123' })
      ).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { credentials: ['invalid'] } },
      });
    });

    test('rejects wrong password with 401', async () => {
      const hashedPassword = await bcrypt.hash('43214321', 10);
      prismaUserMock.findUnique.mockResolvedValue({
        id: 123,
        username: 'Gerome',
        email: 'realworld@example.com',
        password: hashedPassword,
        bio: null,
        image: null,
      });

      await expect(
        login({ email: 'realworld@example.com', password: 'wrongpassword' })
      ).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { credentials: ['invalid'] } },
      });
    });
  });

  describe('getCurrentUser', () => {
    test('returns exactly 5 user fields with fresh token and no id', async () => {
      prismaUserMock.findUnique.mockResolvedValue({
        id: 123,
        email: 'alice@example.com',
        username: 'alice',
        bio: null,
        image: null,
      });

      const result = await getCurrentUser(123);

      expect(result).toEqual({
        email: 'alice@example.com',
        username: 'alice',
        bio: null,
        image: null,
        token: expect.any(String),
      });
      expect(result).not.toHaveProperty('id');
    });

    test('throws 401 when user from JWT no longer exists', async () => {
      prismaUserMock.findUnique.mockResolvedValue(null);

      await expect(getCurrentUser(999)).rejects.toMatchObject({
        errorCode: 401,
        payload: { errors: { token: ['is missing'] } },
      });
    });
  });

  describe('updateUser', () => {
    test('updates bio without checking uniqueness for omitted fields and returns 5 user fields', async () => {
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@example.com',
        bio: 'Updated bio',
        image: null,
      });

      const result = await updateUser({ bio: 'Updated bio' }, 123);

      expect(result).toEqual({
        username: 'RealWorld',
        email: 'realworld@example.com',
        bio: 'Updated bio',
        image: null,
        token: expect.any(String),
      });
      expect(result).not.toHaveProperty('id');
      expect(prismaUserMock.findUnique).not.toHaveBeenCalled();
    });

    test('normalizes empty bio and image strings to null', async () => {
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@example.com',
        bio: null,
        image: null,
      });

      await updateUser({ bio: '', image: '' }, 123);

      expect(prismaUserMock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 123 },
          data: { bio: null, image: null },
        })
      );
    });

    test('trims email and username while preserving spaces in password', async () => {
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
        bcrypt.compare(' new-pass ', updateArg.data.password)
      ).resolves.toBe(true);
    });

    test('rejects whitespace-only, null, malformed email, or short password with 422', async () => {
      await expect(updateUser({ email: '   ' }, 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ["can't be blank"] } },
      });
      await expect(
        updateUser({ email: null as unknown as string }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ["can't be blank"] } },
      });
      await expect(
        updateUser({ email: 'not-an-email' }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { email: ['is invalid'] } },
      });
      await expect(updateUser({ username: '' }, 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { username: ["can't be blank"] } },
      });
      await expect(
        updateUser({ username: null as unknown as string }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { username: ["can't be blank"] } },
      });
      await expect(updateUser({ password: '  ' }, 123)).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { password: ["can't be blank"] } },
      });
      await expect(
        updateUser({ password: null as unknown as string }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: { errors: { password: ["can't be blank"] } },
      });
      await expect(
        updateUser({ password: 'short7c' }, 123)
      ).rejects.toMatchObject({
        errorCode: 422,
        payload: {
          errors: { password: ['is too short (minimum is 8 characters)'] },
        },
      });
    });

    test('accepts 8-char and 64-char passwords on update', async () => {
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@example.com',
        bio: null,
        image: null,
      });

      await expect(updateUser({ password: 'bonjour1' }, 123)).resolves.toHaveProperty('token');
      await expect(updateUser({ password: 'a'.repeat(64) }, 123)).resolves.toHaveProperty('token');
    });

    test('allows updating when email and username belong to the same user', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 123 })
        .mockResolvedValueOnce({ id: 123 });
      prismaUserMock.update.mockResolvedValue({
        id: 123,
        username: 'RealWorld',
        email: 'realworld@example.com',
        bio: null,
        image: null,
      });

      await expect(
        updateUser(
          { email: 'realworld@example.com', username: 'RealWorld' },
          123
        )
      ).resolves.toHaveProperty('token');
    });

    test('rejects duplicate email and username with 422', async () => {
      prismaUserMock.findUnique
        .mockResolvedValueOnce({ id: 999 })
        .mockResolvedValueOnce({ id: 998 });

      await expect(
        updateUser(
          { email: 'realworld@example.com', username: 'RealWorld' },
          123
        )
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
        payload: { errors: { token: ['is missing'] } },
      });
    });
  });
});
