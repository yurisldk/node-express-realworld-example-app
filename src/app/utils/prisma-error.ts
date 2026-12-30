export type PrismaKnownError = {
  code: string;
  meta?: {
    target?: unknown;
  };
};

export const isPrismaError = (
  error: unknown,
  code: string
): error is PrismaKnownError =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code: unknown }).code === code;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
