import { ApiError, isApiError } from '@/api/errors';
import { backoffDelay, createHttpClient } from '@/api/http';

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function makeClient(
  fetchImpl: jest.Mock,
  extra: { token?: string | null; onUnauthorized?: jest.Mock } = {},
) {
  const onUnauthorized = extra.onUnauthorized ?? jest.fn();
  const sleep = jest.fn().mockResolvedValue(undefined);
  const client = createHttpClient({
    baseUrl: 'http://api.test',
    getToken: async () => (extra.token === undefined ? 'tok' : extra.token),
    onUnauthorized,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    sleep,
    random: () => 1,
  });
  return { client, onUnauthorized, sleep };
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (e) {
    if (isApiError(e)) return e;
    throw e;
  }
  throw new Error('expected the request to fail');
}

describe('http client', () => {
  it('sends the bearer token and parses JSON', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, { ok: 1 }));
    const { client } = makeClient(fetchImpl);
    await expect(client.request('/x')).resolves.toEqual({ ok: 1 });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api.test/x');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('does not send a token for unauthenticated calls', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, {}));
    const { client } = makeClient(fetchImpl);
    await client.request('/login', { method: 'POST', auth: false, body: { a: 1 } });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(init.body).toBe('{"a":1}');
  });

  it('signs out on 401 for authenticated calls', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(401, { detail: 'Invalid or expired access token' }));
    const { client, onUnauthorized } = makeClient(fetchImpl);
    const error = await failure(client.request('/me'));
    expect(error.status).toBe(401);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not sign out on 401 from login endpoints (wrong password)', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(jsonResponse(401, { detail: 'Incorrect email or password' }));
    const { client, onUnauthorized } = makeClient(fetchImpl);
    const error = await failure(
      client.request('/login', { method: 'POST', auth: false, body: {} }),
    );
    expect(error.message).toBe('Incorrect email or password');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('maps 422 validation errors to fields', async () => {
    const body = {
      detail: [
        {
          loc: ['body', 'username'],
          msg: 'String should match pattern',
          type: 'string_pattern_mismatch',
        },
        {
          loc: ['body', 'first_name'],
          msg: 'Value error, Name cannot be empty',
          type: 'value_error',
        },
      ],
    };
    const { client } = makeClient(jest.fn().mockResolvedValue(jsonResponse(422, body)));
    const error = await failure(
      client.request('/signup', { method: 'POST', auth: false, body: {} }),
    );
    expect(error.fieldErrors).toEqual({
      username: 'String should match pattern',
      firstName: 'Name cannot be empty',
    });
  });

  it('exposes Retry-After on 429', async () => {
    const res = jsonResponse(429, { detail: 'Too many attempts.' }, { 'Retry-After': '42' });
    const { client } = makeClient(jest.fn().mockResolvedValue(res));
    const error = await failure(
      client.request('/login', { method: 'POST', auth: false, body: {} }),
    );
    expect(error.status).toBe(429);
    expect(error.retryAfter).toBe(42);
  });

  it('turns a timeout into a timeout error', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          );
        }),
    );
    const { client } = makeClient(fetchImpl as unknown as jest.Mock);
    const error = await failure(client.request('/slow', { method: 'POST', timeoutMs: 20 }));
    expect(error.code).toBe('timeout');
    expect(error.isNetwork).toBe(true);
  });

  it('reports offline as a network error without signing out', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const { client, onUnauthorized } = makeClient(fetchImpl);
    const error = await failure(client.request('/x', { method: 'POST' }));
    expect(error.code).toBe('network');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('retries idempotent GETs on network and 5xx failures, then succeeds', async () => {
    const fetchImpl = jest
      .fn()
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(jsonResponse(503, { detail: 'busy' }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));
    const { client, sleep } = makeClient(fetchImpl);
    await expect(client.request('/x')).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('gives up after the retry budget', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const { client } = makeClient(fetchImpl);
    await failure(client.request('/x'));
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('never retries POST, even on network failure', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const { client } = makeClient(fetchImpl);
    await failure(client.request('/x', { method: 'POST', body: {} }));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('does not retry 4xx responses', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(404, { detail: 'Not found' }));
    const { client } = makeClient(fetchImpl);
    await failure(client.request('/x'));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('returns undefined for 204 responses', async () => {
    const { client } = makeClient(jest.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(client.request('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('backoff is jittered, exponential and capped', () => {
    expect(backoffDelay(0, () => 1)).toBe(300);
    expect(backoffDelay(1, () => 1)).toBe(600);
    expect(backoffDelay(10, () => 1)).toBe(3000);
    expect(backoffDelay(3, () => 0)).toBe(0);
  });
});
