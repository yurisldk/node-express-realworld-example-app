import type { NextFunction, Request, Response } from 'express';
import HttpException from '../models/http-exception.model';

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
