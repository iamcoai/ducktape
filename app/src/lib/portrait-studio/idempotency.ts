/**
 * In-memory idempotency cache for /generate-image and /generate-video.
 * Keyed on user-supplied requestId; TTL 10 minutes.
 * This is process-local — fine for single-server dev and prod; if we
 * scale out we'll swap to Redis.
 */

const TTL_MS = 10 * 60 * 1000;

interface Entry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, Entry<unknown>>();

function sweep() {
  const now = Date.now();
  for (const [k, v] of store.entries()) {
    if (v.expiresAt < now) store.delete(k);
  }
}

export function getIdempotent<T>(key: string): T | undefined {
  sweep();
  const hit = store.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt < Date.now()) {
    store.delete(key);
    return undefined;
  }
  return hit.value as T;
}

export function setIdempotent<T>(key: string, value: T): void {
  store.set(key, { value, expiresAt: Date.now() + TTL_MS });
}
