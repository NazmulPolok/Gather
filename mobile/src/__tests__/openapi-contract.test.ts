import type { HttpClient, RequestOptions } from '@/api/http';

import openapi from '../../contract/openapi.json';
import { allCases } from './endpointCases';

// Contract test: every request the app builds must exist in the backend's OpenAPI schema
// (contract/openapi.json, regenerated with scripts/export-openapi.py), with a body the schema accepts.

type Schema = {
  properties?: Record<string, unknown>;
  required?: string[];
  $ref?: string;
  anyOf?: Schema[];
};
type Operation = {
  requestBody?: { content?: Record<string, { schema?: Schema }> };
  parameters?: { name: string; in: string; required?: boolean }[];
};
type Spec = {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
};

const spec = openapi as unknown as Spec;

function resolve(schema: Schema | undefined): Schema {
  if (!schema) return {};
  if (schema.$ref) return resolve(spec.components.schemas[schema.$ref.split('/').pop() ?? '']);
  if (schema.anyOf) {
    const object = schema.anyOf.map(resolve).find((s) => s.properties);
    if (object) return object;
  }
  return schema;
}

/** `/api/groups/3/messages?limit=60` matches `/api/groups/{group_id}/messages`. */
function findOperation(
  rawPath: string,
  method: string,
): { template: string; op: Operation } | null {
  const pathname = rawPath.split('?')[0] ?? '';
  const segments = pathname.split('/');
  for (const [template, ops] of Object.entries(spec.paths)) {
    const parts = template.split('/');
    if (parts.length !== segments.length) continue;
    const matches = parts.every((p, i) =>
      p.startsWith('{') ? segments[i] !== '' : p === segments[i],
    );
    const op = ops[method.toLowerCase()];
    if (matches && op) return { template, op };
  }
  return null;
}

type Captured = { path: string; method: string; body: unknown };

async function capture(run: (http: HttpClient) => Promise<unknown> | unknown): Promise<Captured> {
  let captured: Captured | undefined;
  const http: HttpClient = {
    request: (async (p: string, o?: RequestOptions) => {
      captured ??= { path: p, method: o?.method ?? 'GET', body: o?.body };
      return {};
    }) as HttpClient['request'],
  };
  try {
    await run(http);
  } catch {
    // mappers may reject the empty reply
  }
  if (!captured) throw new Error('no request was made');
  return captured;
}

describe('the app matches the backend OpenAPI contract', () => {
  it('has a schema snapshot with paths', () => {
    expect(Object.keys(spec.paths).length).toBeGreaterThan(100);
  });

  it('detects a path or method the server does not have', () => {
    expect(findOperation('/api/does-not-exist', 'GET')).toBeNull();
    expect(findOperation('/api/auth/login', 'GET')).toBeNull();
    expect(findOperation('/api/groups/3/messages?limit=60', 'GET')?.template).toBe(
      '/api/groups/{group_id}/messages',
    );
  });

  it.each(allCases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    const { path: p, method, body } = await capture(c.run);
    const found = findOperation(p, method);
    expect(`${method} ${p}: ${found ? 'in schema' : 'NOT in schema'}`).toBe(
      `${method} ${p}: in schema`,
    );
    if (!found || body === undefined || body === null || typeof body !== 'object') return;

    const requestSchema = resolve(found.op.requestBody?.content?.['application/json']?.schema);
    const known = Object.keys(requestSchema.properties ?? {});
    const sent = Object.entries(body as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);
    // Every field the app sends is one the server declares...
    expect(sent.filter((k) => !known.includes(k))).toEqual([]);
    // ...and every required field is sent (only checked when the call supplies a complete payload).
    if (c.completeBody) {
      expect((requestSchema.required ?? []).filter((k) => !sent.includes(k))).toEqual([]);
    }
  });
});
