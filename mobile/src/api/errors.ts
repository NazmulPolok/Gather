export type FieldErrors = Record<string, string>;

export type ApiErrorCode = 'network' | 'timeout' | 'http' | 'aborted';

/** Normalized failure from the backend or the network. Never contains tokens or request bodies. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fieldErrors: FieldErrors;
  /** Seconds to wait before retrying (from `Retry-After` on 429). */
  readonly retryAfter: number | undefined;

  constructor(init: {
    status: number;
    code: ApiErrorCode;
    message: string;
    fieldErrors?: FieldErrors;
    retryAfter?: number;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ?? {};
    this.retryAfter = init.retryAfter;
  }

  get isNetwork(): boolean {
    return this.code === 'network' || this.code === 'timeout';
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}

type ValidationItem = { loc?: unknown; msg?: unknown };

const FIELD_ALIASES: Record<string, string> = {
  first_name: 'firstName',
  last_name: 'lastName',
  new_password: 'newPassword',
};

function toCamel(field: string): string {
  return FIELD_ALIASES[field] ?? field;
}

/** Turns FastAPI's `{detail: string | [{loc, msg}]}` into a message plus per-field errors. */
export function parseErrorBody(body: unknown): {
  message: string | undefined;
  fieldErrors: FieldErrors;
} {
  const fieldErrors: FieldErrors = {};
  if (typeof body !== 'object' || body === null || !('detail' in body)) {
    return { message: undefined, fieldErrors };
  }
  const detail = (body as { detail: unknown }).detail;
  if (typeof detail === 'string') return { message: detail, fieldErrors };
  if (Array.isArray(detail)) {
    for (const item of detail as ValidationItem[]) {
      const loc = Array.isArray(item.loc) ? item.loc : [];
      const field = loc[loc.length - 1];
      const msg = typeof item.msg === 'string' ? item.msg.replace(/^Value error, /, '') : undefined;
      if (typeof field === 'string' && msg && !(toCamel(field) in fieldErrors)) {
        fieldErrors[toCamel(field)] = msg;
      }
    }
    const first = Object.values(fieldErrors)[0];
    return { message: first, fieldErrors };
  }
  return { message: undefined, fieldErrors };
}

/** Actionable, user-facing copy for any error. */
export function userMessage(error: unknown): string {
  if (!isApiError(error)) return 'Something went wrong. Please try again.';
  if (error.code === 'timeout') return 'The server took too long to respond. Please try again.';
  if (error.code === 'network')
    return "Can't reach the server. Check your connection and try again.";
  if (error.status === 429) {
    return error.retryAfter
      ? `Too many attempts. Try again in ${error.retryAfter} seconds.`
      : 'Too many attempts. Please wait a moment and try again.';
  }
  if (error.status >= 500) return 'Something went wrong on our side. Please try again shortly.';
  return error.message;
}
