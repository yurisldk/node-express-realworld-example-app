import type { NextFunction, Request, Response } from 'express';
import { errorHandler } from '../../app/middleware/error-handler';
import HttpException from '../../app/models/http-exception.model';

function createMockResponse() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  return {
    res: { status } as unknown as Response,
    status,
    json,
  };
}

describe('errorHandler', () => {
  const req = {} as Request;
  const next = jest.fn() as NextFunction;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('returns 400 with structured payload for malformed JSON SyntaxError', () => {
    const err = Object.assign(new SyntaxError('Unexpected token }'), {
      status: 400,
      type: 'entity.parse.failed',
    });
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { res, status, json } = createMockResponse();

    errorHandler(err, req, res, next);

    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      errors: { body: ['Invalid JSON payload'] },
    });
  });

  test('returns 401 with structured errors payload for UnauthorizedError', () => {
    const err = new Error('No authorization token was found');
    err.name = 'UnauthorizedError';
    const { res, status, json } = createMockResponse();

    errorHandler(err, req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({
      errors: { body: ['missing authorization credentials'] },
    });
  });

  test('returns status and structured payload for HttpException', () => {
    const err = new HttpException(403, {
      errors: { 'email or password': ['is invalid'] },
    });
    const { res, status, json } = createMockResponse();

    errorHandler(err, req, res, next);

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      errors: { 'email or password': ['is invalid'] },
    });
  });

  test('delegates to next when headers are already sent', () => {
    const err = new Error('Late failure');
    const { res, status, json } = createMockResponse();
    (res as unknown as { headersSent: boolean }).headersSent = true;
    const localNext = jest.fn() as NextFunction;

    errorHandler(err, req, res, localNext);

    expect(localNext).toHaveBeenCalledWith(err);
    expect(status).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });

  test('returns 500 with generic structured error and hides internal details', () => {
    const consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const err = new Error('Prisma P2025: secret SQL table detail');
    const { res, status, json } = createMockResponse();

    errorHandler(err, req, res, next);

    expect(consoleErrorSpy).toHaveBeenCalledWith(err);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      errors: { body: ['Internal server error'] },
    });
  });
});
