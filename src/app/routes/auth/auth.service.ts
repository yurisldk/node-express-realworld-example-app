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
  statusCode: number;
};

const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;

const isValidEmail = (email: string): boolean => {
  if (email.length > MAX_EMAIL_LENGTH || /\s/.test(email)) {
    return false;
  }

  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) {
    return false;
  }

  const domain = email.slice(atIndex + 1);
  const dotIndex = domain.indexOf('.');
  return (
    dotIndex > 0 &&
    dotIndex < domain.length - 1 &&
    !domain.includes('..') &&
    !domain.endsWith('.')
  );
};

const readRequiredTrimmedString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpException(422, { errors: { [field]: ["can't be blank"] } });
  }

  return value.trim();
};

const readRequiredEmail = (value: unknown, field: string): string => {
  const email = readRequiredTrimmedString(value, field);

  if (!isValidEmail(email)) {
    throw new HttpException(422, { errors: { [field]: ['is invalid'] } });
  }

  return email;
};

const readRequiredPassword = (
  value: unknown,
  { enforceMinLength }: { enforceMinLength: boolean }
): string => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpException(422, {
      errors: { password: ["can't be blank"] },
    });
  }

  if (enforceMinLength && value.length < MIN_PASSWORD_LENGTH) {
    throw new HttpException(422, {
      errors: {
        password: [`is too short (minimum is ${MIN_PASSWORD_LENGTH} characters)`],
      },
    });
  }

  return value;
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
    return value.trim() === '' ? null : value;
  }

  throw new HttpException(422, { errors: { [field]: ['must be a string'] } });
};

const mapUserResponse = (user: {
  id: number;
  email: string;
  username: string;
  bio: string | null;
  image: string | null;
}): RegisteredUser => ({
  email: user.email,
  username: user.username,
  bio: user.bio,
  image: user.image,
  token: generateToken(user.id),
});

const mapUserUniqueError = (error: unknown, statusCode: number): never => {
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

    throw new HttpException(statusCode, { errors });
  }

  throw error;
};

const checkUserUniqueness = async ({
  email,
  username,
  excludeUserId,
  statusCode,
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
    throw new HttpException(statusCode, {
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

  const email = readRequiredEmail(input.email, 'email');
  const username = readRequiredTrimmedString(input.username, 'username');
  const password = readRequiredPassword(input.password, {
    enforceMinLength: true,
  });
  const bio = readOptionalNullableString(input.bio, 'bio');
  const image = readOptionalNullableString(input.image, 'image') ?? null;

  await checkUserUniqueness({ email, username, statusCode: 409 });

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

    return mapUserResponse(user);
  } catch (error) {
    throw mapUserUniqueError(error, 409);
  }
};

export const login = async (userPayload: LoginInput): Promise<RegisteredUser> => {
  if (!isRecord(userPayload)) {
    throw new HttpException(422, { errors: { user: ["can't be blank"] } });
  }

  const email = readRequiredEmail(userPayload.email, 'email');
  const password = readRequiredPassword(userPayload.password, {
    enforceMinLength: false,
  });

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
      return mapUserResponse(user);
    }
  }

  throw new HttpException(401, {
    errors: {
      credentials: ['invalid'],
    },
  });
};

export const getCurrentUser = async (id: number): Promise<RegisteredUser> => {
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
      errors: { token: ['is missing'] },
    });
  }

  return mapUserResponse(user);
};

export const updateUser = async (
  userPayload: UpdateUserInput,
  id: number
): Promise<RegisteredUser> => {
  if (!isRecord(userPayload)) {
    throw new HttpException(422, { errors: { user: ["can't be blank"] } });
  }

  const email =
    userPayload.email !== undefined
      ? readRequiredEmail(userPayload.email, 'email')
      : undefined;
  const username =
    userPayload.username !== undefined
      ? readRequiredTrimmedString(userPayload.username, 'username')
      : undefined;
  const password =
    userPayload.password !== undefined
      ? readRequiredPassword(userPayload.password, { enforceMinLength: true })
      : undefined;
  const image = readOptionalNullableString(userPayload.image, 'image');
  const bio = readOptionalNullableString(userPayload.bio, 'bio');

  const hashedPassword = password ? await bcrypt.hash(password, 10) : undefined;

  await checkUserUniqueness({
    ...(email ? { email } : {}),
    ...(username ? { username } : {}),
    excludeUserId: id,
    statusCode: 422,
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

    return mapUserResponse(user);
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      throw new HttpException(401, {
        errors: { token: ['is missing'] },
      });
    }
    throw mapUserUniqueError(error, 422);
  }
};
