import * as bcrypt from 'bcryptjs';
import { LoginInput } from './login-input.model';
import { RegisterInput } from './register-input.model';
import { UpdateUserInput } from './update-user-input.model';
import prisma from '../../../prisma/prisma-client';
import HttpException from '../../models/http-exception.model';
import { isPrismaError, isRecord } from '../../utils/prisma-error';
import { RegisteredUser } from './registered-user.model';
import generateToken from './token.utils';

type CheckUserUniquenessParams = {
  email?: string;
  username?: string;
  excludeUserId?: number;
};

const readRequiredTrimmedString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpException(422, { errors: { [field]: ["can't be blank"] } });
  }

  return value.trim();
};

const readOptionalNullableString = (
  value: unknown,
  field: string
): string | null | undefined => {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value === 'string') {
    return value;
  }

  throw new HttpException(422, { errors: { [field]: ['must be a string'] } });
};

const mapUserUniqueError = (error: unknown): never => {
  if (isPrismaError(error, 'P2002')) {
    const target = error.meta?.target;
    const targets = Array.isArray(target)
      ? target.map(String)
      : typeof target === 'string'
        ? [target]
        : [];
    const errors: Record<string, string[]> = {};

    if (targets.some((field) => field.includes('email'))) {
      errors.email = ['has already been taken'];
    }
    if (targets.some((field) => field.includes('username'))) {
      errors.username = ['has already been taken'];
    }
    if (Object.keys(errors).length === 0) {
      errors.body = ['has already been taken'];
    }

    throw new HttpException(422, { errors });
  }

  throw error;
};

const checkUserUniqueness = async ({
  email,
  username,
  excludeUserId,
}: CheckUserUniquenessParams) => {
  const existingUserByEmail = email
    ? await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      })
    : null;

  const existingUserByUsername = username
    ? await prisma.user.findUnique({
        where: { username },
        select: { id: true },
      })
    : null;

  const emailTaken =
    existingUserByEmail && existingUserByEmail.id !== excludeUserId;
  const usernameTaken =
    existingUserByUsername && existingUserByUsername.id !== excludeUserId;

  if (emailTaken || usernameTaken) {
    throw new HttpException(422, {
      errors: {
        ...(emailTaken ? { email: ['has already been taken'] } : {}),
        ...(usernameTaken ? { username: ['has already been taken'] } : {}),
      },
    });
  }
};

export const createUser = async (
  input: RegisterInput
): Promise<RegisteredUser> => {
  if (!isRecord(input)) {
    throw new HttpException(422, { errors: { user: ["can't be blank"] } });
  }

  const email = readRequiredTrimmedString(input.email, 'email');
  const username = readRequiredTrimmedString(input.username, 'username');
  const password = readRequiredTrimmedString(input.password, 'password');
  const bio = readOptionalNullableString(input.bio, 'bio');
  const explicitImage = readOptionalNullableString(input.image, 'image');
  const image =
    explicitImage !== undefined
      ? explicitImage
      : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(username)}`;

  await checkUserUniqueness({ email, username });

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const user = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        image,
        ...(bio !== undefined ? { bio } : {}),
      },
      select: {
        id: true,
        email: true,
        username: true,
        bio: true,
        image: true,
      },
    });

    return {
      ...user,
      token: generateToken(user.id),
    };
  } catch (error) {
    throw mapUserUniqueError(error);
  }
};

export const login = async (userPayload: LoginInput) => {
  if (!isRecord(userPayload)) {
    throw new HttpException(422, { errors: { user: ["can't be blank"] } });
  }

  const email = readRequiredTrimmedString(userPayload.email, 'email');
  const password = readRequiredTrimmedString(userPayload.password, 'password');

  const user = await prisma.user.findUnique({
    where: {
      email,
    },
    select: {
      id: true,
      email: true,
      username: true,
      password: true,
      bio: true,
      image: true,
    },
  });

  if (user) {
    const match = await bcrypt.compare(password, user.password);

    if (match) {
      return {
        email: user.email,
        username: user.username,
        bio: user.bio,
        image: user.image,
        token: generateToken(user.id),
      };
    }
  }

  throw new HttpException(403, {
    errors: {
      'email or password': ['is invalid'],
    },
  });
};

export const getCurrentUser = async (id: number) => {
  const user = await prisma.user.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      email: true,
      username: true,
      bio: true,
      image: true,
    },
  });

  if (!user) {
    throw new HttpException(401, {
      errors: { body: ['missing authorization credentials'] },
    });
  }

  return {
    ...user,
    token: generateToken(user.id),
  };
};

export const updateUser = async (userPayload: UpdateUserInput, id: number) => {
  if (!isRecord(userPayload)) {
    throw new HttpException(422, { errors: { user: ["can't be blank"] } });
  }

  const email =
    userPayload.email !== undefined
      ? readRequiredTrimmedString(userPayload.email, 'email')
      : undefined;
  const username =
    userPayload.username !== undefined
      ? readRequiredTrimmedString(userPayload.username, 'username')
      : undefined;
  const password =
    userPayload.password !== undefined
      ? readRequiredTrimmedString(userPayload.password, 'password')
      : undefined;
  const image = readOptionalNullableString(userPayload.image, 'image');
  const bio = readOptionalNullableString(userPayload.bio, 'bio');

  const hashedPassword = password ? await bcrypt.hash(password, 10) : undefined;

  await checkUserUniqueness({
    ...(email ? { email } : {}),
    ...(username ? { username } : {}),
    excludeUserId: id,
  });

  try {
    const user = await prisma.user.update({
      where: {
        id: id,
      },
      data: {
        ...(email !== undefined ? { email } : {}),
        ...(username !== undefined ? { username } : {}),
        ...(hashedPassword !== undefined ? { password: hashedPassword } : {}),
        ...(image !== undefined ? { image } : {}),
        ...(bio !== undefined ? { bio } : {}),
      },
      select: {
        id: true,
        email: true,
        username: true,
        bio: true,
        image: true,
      },
    });

    return {
      ...user,
      token: generateToken(user.id),
    };
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      throw new HttpException(401, {
        errors: { body: ['missing authorization credentials'] },
      });
    }
    throw mapUserUniqueError(error);
  }
};
