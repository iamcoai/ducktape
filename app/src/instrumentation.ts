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
}
