import { ApiError, parseErrorBody } from './errors';

export type HttpClientOptions = {
  baseUrl: string;
  /** Resolves the bearer token for authenticated calls (may refresh it first). */
  getToken: () => Promise<string | null>;
  /** Called once when an authenticated call gets 401 (expired or revoked session). */
  onUnauthorized: () => void;
  fetchImpl?: typeof fetch;
  /** Injected for tests. */
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
};

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Send the bearer token and treat 401 as "signed out". Default true; false for sign-in/sign-up/reset. */
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
};

export const DEFAULT_TIMEOUT_MS = 20_000;
export const UPLOAD_TIMEOUT_MS = 120_000;
const GET_RETRIES = 2;
const RETRY_BASE_MS = 300;
const RETRY_CAP_MS = 3_000;
const SERVER_ERROR_MIN = 500;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export type HttpClient = { request<T>(path: string, options?: RequestOptions): Promise<T> };

/** Exponential backoff with full jitter, capped. `attempt` starts at 0. */
export function backoffDelay(attempt: number, random: () => number): number {
  return Math.round(random() * Math.min(RETRY_CAP_MS, RETRY_BASE_MS * 2 ** attempt));
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  // Resolved per call so tests (and polyfills) can replace the global after the client is created.
  const doFetch: typeof fetch = (input, init) => (options.fetchImpl ?? fetch)(input, init);
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;

  async function once<T>(path: string, o: RequestOptions): Promise<T> {
    const auth = o.auth ?? true;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (o.body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      const token = await options.getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), o.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const onAbort = () => controller.abort();
    o.signal?.addEventListener('abort', onAbort);

    let response: Response;
    try {
      response = await doFetch(`${options.baseUrl}${path}`, {
        method: o.method ?? 'GET',
        headers,
        body: o.body === undefined ? undefined : JSON.stringify(o.body),
        signal: controller.signal,
      });
    } catch (e) {
      const timedOut = e instanceof Error && e.name === 'AbortError' && !o.signal?.aborted;
      throw new ApiError({
        status: 0,
        code: timedOut ? 'timeout' : 'network',
        message: timedOut ? 'Request timed out' : 'Network request failed',
      });
    } finally {
      clearTimeout(timer);
      o.signal?.removeEventListener('abort', onAbort);
    }

    if (response.ok) {
      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    const { message, fieldErrors } = parseErrorBody(body);
    const retryHeader = Number(response.headers.get('Retry-After'));
    const error = new ApiError({
      status: response.status,
      code: 'http',
      message: message ?? `Request failed (${response.status})`,
      fieldErrors,
      retryAfter:
        response.status === 429 && Number.isFinite(retryHeader) && retryHeader > 0
          ? retryHeader
          : undefined,
    });
    if (response.status === 401 && auth) options.onUnauthorized();
    throw error;
  }

  async function request<T>(path: string, o: RequestOptions = {}): Promise<T> {
    const retryable = (o.method ?? 'GET') === 'GET';
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await once<T>(path, o);
      } catch (e) {
        const transient =
          e instanceof ApiError &&
          (e.isNetwork || e.status >= SERVER_ERROR_MIN) &&
          e.status !== 501;
        if (!retryable || !transient || attempt >= GET_RETRIES || o.signal?.aborted) throw e;
        await sleep(backoffDelay(attempt, random));
      }
    }
  }

  return { request };
}
