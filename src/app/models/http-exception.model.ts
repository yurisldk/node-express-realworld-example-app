export type ErrorResponseBody = {
  errors: Record<string, string[]>;
};

class HttpException extends Error {
  readonly errorCode: number;
  readonly payload: ErrorResponseBody;

  constructor(errorCode: number, payload: ErrorResponseBody) {
    super(JSON.stringify(payload));
    this.name = 'HttpException';
    this.errorCode = errorCode;
    this.payload = payload;
  }
}

export default HttpException;
