/**
 * Access to folders on the user's computer through the File System Access
 * API (Chrome and Edge). The picked folder handles are remembered in
 * IndexedDB, so later visits only need one click to allow access again.
 *
 * The functions here only use the handle methods (getDirectoryHandle,
 * getFileHandle, entries, createWritable...), so tests can pass in-memory
 * stand-ins.
 */

export const isSupported = () =>
  typeof window !== 'undefined' &&
  typeof window.showDirectoryPicker === 'function';

/* ---------- Remembered handles ---------- */

const DB_NAME = 'dk2modmaker-folders';
const STORE = 'handles';

const openDb = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const run = async (mode, action) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
  });
};

export const saveHandle = (key, handle) =>
  run('readwrite', (store) => store.put(handle, key));

export const loadHandle = (key) =>
  run('readonly', (store) => store.get(key)).catch(() => null);

export const forgetHandle = (key) =>
  run('readwrite', (store) => store.delete(key));

// 'granted' | 'prompt' | 'denied'; asking only works from a click
export const permission = async (handle, mode = 'read', ask = false) => {
  if (!handle.queryPermission) return 'granted'; // in-memory test folders
  const state = await handle.queryPermission({ mode });
  if (state === 'granted' || !ask) return state;
  return handle.requestPermission({ mode });
};

/* ---------- Reading ---------- */

export const getDir = async (dir, path) => {
  let current = dir;
  for (const part of path.split('/').filter(Boolean)) {
    current = await current.getDirectoryHandle(part);
  }
  return current;
};

export const tryDir = (dir, path) => getDir(dir, path).catch(() => null);

export const readText = async (dir, path) => {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  const folder = await getDir(dir, parts.join('/'));
  const file = await (await folder.getFileHandle(name)).getFile();
  return file.text();
};

export const readFile = async (dir, path) => {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  const folder = await getDir(dir, parts.join('/'));
  return (await folder.getFileHandle(name)).getFile();
};

// A path from the game's XML ("data\models\x.khm") made relative to data/
export const gamePath = (xmlPath) =>
  xmlPath.replace(/\\/g, '/').replace(/^data\//i, '');

// Files in a folder (not subfolders) whose name matches `pattern`
export const listFiles = async (dir, pattern = /./) => {
  const names = [];
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'file' && pattern.test(name)) names.push(name);
  }
  return names.sort();
};

/**
 * Works out the game's folders from whatever the user picked: the
 * DoorKickers2 install folder, or its data folder.
 * Returns { root, data } (root is null if only data was picked) or null.
 */
export const resolveGameFolder = async (picked) => {
  const data = await tryDir(picked, 'data');
  if (data && (await tryDir(data, 'equipment'))) return { root: picked, data };
  if (await tryDir(picked, 'equipment')) return { root: null, data: picked };
  return null;
};

/* ---------- Writing ---------- */

const writeFile = async (dir, path, content) => {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  let folder = dir;
  for (const part of parts) {
    folder = await folder.getDirectoryHandle(part, { create: true });
  }
  const writable = await (
    await folder.getFileHandle(name, { create: true })
  ).createWritable();
  await writable.write(
    typeof content === 'string' ? content : await content.arrayBuffer(),
  );
  await writable.close();
};

/**
 * Writes files ([{ path, content }], paths starting with the mod's folder
 * name) into `modsDir`. An existing copy of the mod folder is replaced.
 */
export const writeModFolder = async (modsDir, files) => {
  const folders = [...new Set(files.map((f) => f.path.split('/')[0]))];
  for (const folder of folders) {
    await modsDir.removeEntry(folder, { recursive: true }).catch(() => {});
  }
  for (const { path, content } of files) {
    await writeFile(modsDir, path, content);
  }
};

export const hasEntry = async (dir, name) => {
  try {
    await dir.getDirectoryHandle(name);
    return true;
  } catch {
    return false;
  }
};
