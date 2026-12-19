/**
 * Errors raised by the storage module. `code` is stable and safe to send to
 * API clients; `message` is written for people and never contains bucket
 * credentials, signatures or provider internals.
 */
export type StorageErrorCode =
  | "NOT_CONFIGURED"
  | "INVALID_FILE"
  | "UNSUPPORTED_TYPE"
  | "TOO_LARGE"
  | "TYPE_MISMATCH"
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "INVALID_KEY"
  | "UPSTREAM";

const HTTP_STATUS: Record<StorageErrorCode, number> = {
  NOT_CONFIGURED: 503,
  INVALID_FILE: 400,
  UNSUPPORTED_TYPE: 415,
  TOO_LARGE: 413,
  TYPE_MISMATCH: 422,
  NOT_FOUND: 404,
  INVALID_STATE: 409,
  INVALID_KEY: 400,
  UPSTREAM: 502,
};

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  readonly status: number;

  constructor(code: StorageErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "StorageError";
    this.code = code;
    this.status = HTTP_STATUS[code];
  }
}

/**
 * Recognises a StorageError by shape as well as by class. Next.js compiles
 * each route separately, while service instances are cached on globalThis,
 * so an error can come from another route's copy of this class and fail
 * `instanceof`. Only known codes with their matching status are accepted.
 */
export function isStorageError(error: unknown): error is StorageError {
  if (error instanceof StorageError) return true;
  if (!(error instanceof Error) || error.name !== "StorageError") return false;
  const e = error as { code?: unknown; status?: unknown };
  return typeof e.code === "string" && Object.prototype.hasOwnProperty.call(HTTP_STATUS, e.code)
    && e.status === HTTP_STATUS[e.code as StorageErrorCode];
}

/** True when an AWS SDK error means "the object does not exist". */
export function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e.name === "NotFound" || e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404;
}
