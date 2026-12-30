import type { NextFunction, Request, Response } from 'express';
import { testUtilsAuthGuard } from '../../app/routes/routes';
import { getTokenFromHeaders } from '../../app/routes/auth/auth';

function createMockResponse() {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  return {
    res: { status } as unknown as Response,
    status,
    json,
  };
}

describe('testUtilsAuthGuard', () => {
  const originalToken = process.env.TEST_UTILS_TOKEN;

  afterEach(() => {
    if (originalToken === undefined) {
      delete process.env.TEST_UTILS_TOKEN;
    } else {
      process.env.TEST_UTILS_TOKEN = originalToken;
    }
  });

  test('returns 401 when TEST_UTILS_TOKEN is unset even if header is Bearer undefined', () => {
    delete process.env.TEST_UTILS_TOKEN;
    const req = {
      headers: { authorization: 'Bearer undefined' },
    } as Request;
    const { res, status, json } = createMockResponse();
    const next = jest.fn() as NextFunction;

    testUtilsAuthGuard(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ errors: { body: ['Unauthorized'] } });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 when token does not match', () => {
    process.env.TEST_UTILS_TOKEN = 'secret-token';
    const req = {
      headers: { authorization: 'Bearer wrong-token' },
    } as Request;
    const { res, status, json } = createMockResponse();
    const next = jest.fn() as NextFunction;

    testUtilsAuthGuard(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ errors: { body: ['Unauthorized'] } });
    expect(next).not.toHaveBeenCalled();
  });

  test('calls next when Bearer token matches TEST_UTILS_TOKEN', () => {
    process.env.TEST_UTILS_TOKEN = 'secret-token';
    const req = {
      headers: { authorization: 'Bearer secret-token' },
    } as Request;
    const { res, status } = createMockResponse();
    const next = jest.fn() as NextFunction;

    testUtilsAuthGuard(req, res, next);

    expect(status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe('getTokenFromHeaders', () => {
  test.each([
    ['Token abc.def.ghi', 'abc.def.ghi'],
    ['Bearer abc.def.ghi', 'abc.def.ghi'],
    ['Token   spaced-token', 'spaced-token'],
    ['Basic abc', undefined],
    ['Token', undefined],
    ['Bearer ', undefined],
    ['', undefined],
    [undefined, undefined],
  ])('parses header %p as %p', (authorization, expected) => {
    const req = { headers: { authorization } } as Request;

    expect(getTokenFromHeaders(req)).toBe(expected);
  });
});
