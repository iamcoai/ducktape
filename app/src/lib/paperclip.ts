/**
 * Paperclip API proxy helper
 * Proxies requests to the local Paperclip instance at PAPERCLIP_API_URL.
 * Uses PAPERCLIP_API_KEY if available (injected during agent heartbeats).
 * In local_trusted mode, Paperclip accepts requests without a bearer token.
 */

export const PAPERCLIP_API_URL =
  process.env.PAPERCLIP_API_URL ?? 'http://127.0.0.1:3100';

export const PAPERCLIP_COMPANY_ID =
  process.env.PAPERCLIP_COMPANY_ID ?? '';

const PAPERCLIP_API_KEY = process.env.PAPERCLIP_API_KEY ?? '';

export async function paperclipFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (PAPERCLIP_API_KEY) {
    headers.set('Authorization', `Bearer ${PAPERCLIP_API_KEY}`);
  }
  if (!headers.has('Content-Type') && init?.method && init.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(`${PAPERCLIP_API_URL}/api${path}`, {
    ...init,
    headers,
    // 5 second timeout — graceful degradation if Paperclip is down
    signal: init?.signal ?? AbortSignal.timeout(5000),
  });
}

export async function paperclipGet<T>(path: string): Promise<T> {
  const res = await paperclipFetch(path);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Paperclip API error ${res.status}: ${body}`);
  }
  return res.json();
}

export async function paperclipPost<T>(
  path: string,
  body: unknown,
): Promise<T> {
  const res = await paperclipFetch(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Paperclip API error ${res.status}: ${errBody}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
