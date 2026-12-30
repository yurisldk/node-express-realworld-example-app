import * as jwt from 'jsonwebtoken';

export const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) {
    return secret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }

  return 'superSecret';
};

const generateToken = (id: number): string =>
  jwt.sign({ user: { id } }, getJwtSecret(), {
    expiresIn: '60d',
  });

export default generateToken;
