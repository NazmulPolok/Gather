import { env } from '@/config/env';

export type HealthResult =
  { ok: true; status: number; body: string } | { ok: false; error: string };

const TIMEOUT_MS = 8000;

export async function checkHealth(): Promise<HealthResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${env.apiUrl}/health`, { signal: controller.signal });
    const body = await res.text();
    return res.ok
      ? { ok: true, status: res.status, body }
      : { ok: false, error: `HTTP ${res.status}` };
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    return { ok: false, error: aborted ? 'Request timed out' : 'Cannot reach the server' };
  } finally {
    clearTimeout(timer);
  }
}
