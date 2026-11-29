/**
 * Clearing only what a demo keeps in this browser (Refresh App). GitHub Pages serves both demos from an origin shared
 * with the account's other Pages sites, so the origin's storage and Cache Storage aren't the demos' alone: a demo
 * removes the keys and caches it names, never everything.
 */

/** Removes the keys `isOwn` names from localStorage and sessionStorage. */
export function removeOwnKeys(isOwn: (key: string) => boolean): void {
  for (const storage of [() => localStorage, () => sessionStorage]) {
    try {
      const store = storage();
      const keys = Array.from({length: store.length}, (_, i) => store.key(i)).filter((key): key is string => key !== null && isOwn(key));
      for (const key of keys) store.removeItem(key);
    } catch {
      // Storage blocked: there's nothing in it to clear.
    }
  }
}

/** Deletes the Cache Storage caches whose names start with `prefix`. */
export async function deleteOwnCaches(prefix: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  for (const name of await caches.keys()) if (name.startsWith(prefix)) await caches.delete(name);
}
