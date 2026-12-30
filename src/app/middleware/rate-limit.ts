import type { Options } from 'express-rate-limit';

const DEFAULT_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const DEFAULT_RATE_LIMIT_MAX = 300;

export function getRateLimitMax(): number {
  const parsed = parseInt(process.env.RATE_LIMIT_MAX || '', 10);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_RATE_LIMIT_MAX;
}

export function createRateLimitOptions(
  limit: number = getRateLimitMax(),
): Partial<Options> {
  return {
    windowMs: DEFAULT_RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      errors: { body: ['Too many requests, please try again later'] },
    },
  };
}
