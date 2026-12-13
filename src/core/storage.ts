// Bezpieczny dostęp do localStorage: gdy jest niedostępny (tryb prywatny, blokada, file:// w niektórych
// przeglądarkach), aplikacja działa dalej na pamięci podręcznej w obrębie karty.
export interface SafeStorage {
  available: boolean;
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

export function createStorage(probe: () => Storage | null = () => globalThis.localStorage ?? null): SafeStorage {
  const memory = new Map<string, string>();
  let ls: Storage | null = null;
  try {
    ls = probe();
    if (ls) {
      const k = '__dobor_strun_test__';
      ls.setItem(k, '1');
      ls.removeItem(k);
    }
  } catch {
    ls = null;
  }
  return {
    available: !!ls,
    get(key) {
      try {
        if (ls) return ls.getItem(key);
      } catch {
        /* przechodzimy na pamięć */
      }
      return memory.get(key) ?? null;
    },
    set(key, value) {
      memory.set(key, value);
      try {
        if (ls) {
          ls.setItem(key, value);
          return true;
        }
      } catch {
        /* np. przekroczony limit */
      }
      return false;
    },
    remove(key) {
      memory.delete(key);
      try {
        ls?.removeItem(key);
      } catch {
        /* nic */
      }
    },
  };
}
