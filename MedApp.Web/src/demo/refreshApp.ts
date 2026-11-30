import {deleteOwnCaches, removeOwnKeys} from './ownStorage';

/**
 * The light demo's own names in this browser: the app's `medapp.` keys and the demo's `medappLightDemo.` ones, its
 * IndexedDB database, and any cache named like it. Nothing else on the origin (shared with other Pages sites), and not
 * the full demo's (`medappFullDemo.`, `medapp-full-demo…`).
 */
const OWN_KEY = /^(medapp|medappLightDemo)\./;
const DATABASE = 'medapp-light-demo';

const deleteDatabase = (name: string) =>
  new Promise<void>((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });

/** Refresh App: clears what the light demo keeps in this browser, then loads the latest version past the cache. */
export async function refreshApp(): Promise<void> {
  removeOwnKeys((key) => OWN_KEY.test(key));
  await deleteDatabase(DATABASE);
  try {
    await deleteOwnCaches(DATABASE);
    await fetch(window.location.href, {cache: 'reload'});
  } catch {
    void 0;
  }
  window.location.reload();
}
