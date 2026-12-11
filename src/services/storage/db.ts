/**
 * Tiny IndexedDB wrapper with an in-memory fallback.
 *
 * The fallback keeps the app usable when IndexedDB is blocked (private windows,
 * hardened browsers). In that case data lives only until the tab closes, and the
 * UI must say so through `isPersistentStorageAvailable()`.
 */

type StoreName = 'dishes' | 'history' | 'menus' | 'outcomes';

const DB_NAME = 'sokerimenu';
const DB_VERSION = 3;
const STORES: StoreName[] = ['dishes', 'history', 'menus', 'outcomes'];

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memory: Record<StoreName, Map<string, unknown>> = {
  dishes: new Map(),
  history: new Map(),
  menus: new Map(),
  outcomes: new Map(),
};

function indexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!indexedDbAvailable()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function getDb(): Promise<IDBDatabase | null> {
  dbPromise ??= openDatabase();
  return dbPromise;
}

/** True when records survive a browser restart. */
export async function isPersistentStorageAvailable(): Promise<boolean> {
  const db = await getDb();
  return db !== null;
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await getDb();
  if (!db) return [...memory[store].values()] as T[];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readonly');
      const request = tx.objectStore(store).getAll();
      request.onsuccess = () => resolve((request.result as T[]) ?? []);
      request.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function putRecord<T extends { id: string }>(store: StoreName, value: T): Promise<boolean> {
  const db = await getDb();
  if (!db) {
    memory[store].set(value.id, value);
    return true;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function deleteRecord(store: StoreName, id: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return memory[store].delete(id);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearStore(store: StoreName): Promise<boolean> {
  const db = await getDb();
  memory[store].clear();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/** Delete every SokeriMenu record. Preferences are removed by the settings layer. */
export async function clearDatabase(): Promise<void> {
  await Promise.all(STORES.map((store) => clearStore(store)));
}
