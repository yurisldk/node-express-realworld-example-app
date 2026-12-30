import type { NextFunction, Request, Response } from 'express';
import HttpException from '../models/http-exception.model';

type BodyParserSyntaxError = SyntaxError & {
  status?: number;
  type?: string;
};

const isJsonSyntaxError = (err: unknown): err is BodyParserSyntaxError =>
  err instanceof SyntaxError &&
  ((err as BodyParserSyntaxError).status === 400 ||
    (err as BodyParserSyntaxError).type === 'entity.parse.failed');

export const errorHandler = (
  err: Error | HttpException,
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (isJsonSyntaxError(err)) {
    res.status(400).json({
      errors: {
        body: ['Invalid JSON payload'],
      },
    });
    return;
  }

  if (err.name === 'UnauthorizedError') {
    res.status(401).json({
      errors: {
        body: ['missing authorization credentials'],
      },
    });
    return;
  }

  if (err instanceof HttpException) {
    res.status(err.errorCode).json(err.payload);
    return;
  }

  console.error(err);
  res.status(500).json({
    errors: {
      body: ['Internal server error'],
    },
  });
};
