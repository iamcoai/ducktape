export async function register() {
  // Node 25+ has a broken global localStorage when --localstorage-file is not set.
  // Patch it with a no-op implementation to prevent crashes.
  if (typeof globalThis.localStorage !== 'undefined') {
    const ls = globalThis.localStorage;
    if (typeof ls.getItem !== 'function') {
      const store = new Map<string, string>();
      globalThis.localStorage = {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, String(value)),
        removeItem: (key: string) => store.delete(key),
        clear: () => store.clear(),
        get length() { return store.size; },
        key: (index: number) => [...store.keys()][index] ?? null,
      } as Storage;
    }
  }

  // Heartbeat scheduler — runs every 60s in Node.js runtime only.
  // Reference: paperclip-reference/server/src/services/heartbeat.ts :: tickTimers()
  if (process.env.NEXT_RUNTIME !== 'edge') {
    // Delay start by 10s to let the server fully initialize before hitting the DB.
    setTimeout(() => {
      const HEARTBEAT_INTERVAL_MS = 60_000;

      const tick = async () => {
        try {
          const { checkAndTriggerHeartbeats, checkAndTickRoutines } = await import('@/lib/heartbeat-service');
          const [hbResult, routineResult] = await Promise.all([
            checkAndTriggerHeartbeats(),
            checkAndTickRoutines(),
          ]);
          if (hbResult.enqueued > 0) {
            console.log(`[HEARTBEAT] tick: checked=${hbResult.checked} enqueued=${hbResult.enqueued} skipped=${hbResult.skipped}`);
          }
          if (routineResult.enqueued > 0) {
            console.log(`[ROUTINES] tick: checked=${routineResult.checked} enqueued=${routineResult.enqueued} skipped=${routineResult.skipped}`);
          }
        } catch (err) {
          console.error('[HEARTBEAT] tick error:', err);
        }
      };

      // Run immediately on startup, then every 60s
      tick();
      setInterval(tick, HEARTBEAT_INTERVAL_MS);
    }, 10_000);
  }
}
