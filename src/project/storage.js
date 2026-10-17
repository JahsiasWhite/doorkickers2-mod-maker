/**
 * Saves mod projects in IndexedDB. Unlike localStorage, IndexedDB can store
 * uploaded files, so icons, models and music survive a refresh.
 */

const DB_NAME = 'dk2modmaker';
const STORE = 'projects';
const CURRENT_KEY = 'dk2mm:currentProject';

let dbPromise = null;

const openDb = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('This browser has no IndexedDB'));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
};

const run = async (mode, action) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

export const loadProjects = () => run('readonly', (store) => store.getAll());

export const saveProject = (project) =>
  run('readwrite', (store) => store.put(project));

export const deleteStoredProject = (id) =>
  run('readwrite', (store) => store.delete(id));

export const loadCurrentProjectId = () => {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
};

export const saveCurrentProjectId = (id) => {
  try {
    localStorage.setItem(CURRENT_KEY, id);
  } catch {}
};
