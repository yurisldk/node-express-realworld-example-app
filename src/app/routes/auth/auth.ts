import { expressjwt as jwt } from 'express-jwt';
import type { NextFunction, Request, Response } from 'express';
import HttpException from '../../models/http-exception.model';
import { getJwtSecret } from './token.utils';

export const getTokenFromHeaders = (req: Request): string | undefined => {
  const header = req.headers.authorization;
  if (!header) {
    return undefined;
  }

  const [scheme, token] = header.trim().split(/\s+/);
  if ((scheme === 'Token' || scheme === 'Bearer') && token) {
    return token;
  }

  return undefined;
};

const requireValidAuthUser = (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  const userId = req.auth?.user?.id;
  if (typeof userId !== 'number' || !Number.isInteger(userId) || userId <= 0) {
    next(
      new HttpException(401, {
        errors: { body: ['missing authorization credentials'] },
      })
    );
    return;
  }

  next();
};

const auth = {
  required: [
    jwt({
      secret: () => getJwtSecret(),
      getToken: getTokenFromHeaders,
      algorithms: ['HS256'],
    }),
    requireValidAuthUser,
  ],
  optional: jwt({
    secret: () => getJwtSecret(),
    credentialsRequired: false,
    getToken: getTokenFromHeaders,
    algorithms: ['HS256'],
  }),
};

export default auth;
