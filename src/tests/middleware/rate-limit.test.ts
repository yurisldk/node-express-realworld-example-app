import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createRateLimitOptions,
  getRateLimitMax,
} from '../../app/middleware/rate-limit';

function createMockReqRes(ip = '127.0.0.1') {
  const headers: Record<string, string | number | string[]> = {};
  const send = jest.fn();
  const status = jest.fn().mockReturnValue({ send });
  const setHeader = jest.fn(
    (name: string, value: string | number | string[]) => {
      headers[name.toLowerCase()] = value;
    },
  );

  const req = {
    ip,
    headers: {},
    app: { get: jest.fn().mockReturnValue(false) },
  } as unknown as Request;

  const res = {
    status,
    send,
    setHeader,
    getHeader: (name: string) => headers[name.toLowerCase()],
    statusCode: 200,
    headersSent: false,
  } as unknown as Response;

  return { req, res, status, send, headers };
}

describe('rate-limit middleware', () => {
  const originalMax = process.env.RATE_LIMIT_MAX;

  afterEach(() => {
    if (originalMax === undefined) {
      delete process.env.RATE_LIMIT_MAX;
    } else {
      process.env.RATE_LIMIT_MAX = originalMax;
    }
  });

  test('defaults RATE_LIMIT_MAX to 300 when unset or invalid', () => {
    delete process.env.RATE_LIMIT_MAX;
    expect(getRateLimitMax()).toBe(300);

    process.env.RATE_LIMIT_MAX = '0';
    expect(getRateLimitMax()).toBe(300);

    process.env.RATE_LIMIT_MAX = '-10';
    expect(getRateLimitMax()).toBe(300);

    process.env.RATE_LIMIT_MAX = 'not-a-number';
    expect(getRateLimitMax()).toBe(300);
  });

  test('parses positive integer RATE_LIMIT_MAX from env', () => {
    process.env.RATE_LIMIT_MAX = '120';
    expect(getRateLimitMax()).toBe(120);
  });

  test('returns 429 with structured errors payload after exceeding limit', async () => {
    const limiter = rateLimit(createRateLimitOptions(2));

    for (let i = 0; i < 2; i += 1) {
      const { req, res, status } = createMockReqRes('10.0.0.1');
      const next = jest.fn() as NextFunction;
      await limiter(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(status).not.toHaveBeenCalled();
    }

    const { req, res, status, send } = createMockReqRes('10.0.0.1');
    const next = jest.fn() as NextFunction;
    await limiter(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(429);
    expect(send).toHaveBeenCalledWith({
      errors: { body: ['Too many requests, please try again later'] },
    });
  });
});
