import JSZip from 'jszip';
import { readText, tryDir } from './fileSystem.js';

/**
 * Finds mods that a game update may have broken.
 *
 * A mod that ships its own copy of a game file (gui/menus.xml, say) replaces
 * the game's file completely. When an update changes that file, the mod
 * quietly drops everything new. To spot this, the mod's copy is compared with
 * the game's file as it is now and as it was in each older version the game
 * keeps (DoorKickers2/v1.07/data.zip and so on, each holding only the files
 * that differ from the current game). If the mod's copy is closest
 * to an older version, and the game has changed that file since, it's
 * outdated.
 *
 * Mods are { name, title, gameVersion, files: [{ path, text() }] }, with
 * paths relative to the folder holding mod.xml. Only .xml files are listed.
 */

const isXml = (name) => /\.xml$/i.test(name);

// Top-level folders of the game's data folder
const GAME_DATA_FOLDERS = new Set(
  'action_waypoints ai animations campaigns campaigns_bundles effects entities entities_prefabs equipment fonts gameplay_settings gui localization luts maps maps_bundles maps_random maps_ugc material_properties models movies shaders sounds terrain textures tiles units'.split(
    ' ',
  ),
);

const attr = (text, name) =>
  text.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`))?.[1] || '';

const stripComments = (text) => text.replace(/<!--[\s\S]*?-->/g, '');

const modInfo = (modXml) => {
  const text = stripComments(modXml);
  return { title: attr(text, 'title'), gameVersion: attr(text, 'gameVersion') };
};

// "107" -> "v1.07"
export const versionLabel = (gameVersion) => {
  const n = Number.parseInt(gameVersion, 10);
  if (!Number.isFinite(n)) return '';
  return `v${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`;
};

/* ---------- Reading mods ---------- */

// Every .xml below `dir`, as [{ path, text() }]
const xmlFilesIn = async (dir, prefix = '') => {
  const files = [];
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'directory') {
      files.push(...(await xmlFilesIn(handle, `${prefix}${name}/`)));
    } else if (isXml(name) && `${prefix}${name}` !== 'mod.xml') {
      files.push({
        path: `${prefix}${name}`,
        text: async () => (await handle.getFile()).text(),
      });
    }
  }
  return files;
};

const hasFile = async (dir, name) => {
  try {
    await dir.getFileHandle(name);
    return true;
  } catch {
    return false;
  }
};

/**
 * Mods in a picked folder: the folder itself if it has a mod.xml, otherwise
 * any subfolders that do (a few levels down, so a mods folder or Steam's
 * workshop folder both work).
 */
export const findModsInFolder = async (dir, depth = 3) => {
  if (await hasFile(dir, 'mod.xml')) {
    return [
      {
        name: dir.name,
        ...modInfo(await readText(dir, 'mod.xml')),
        files: await xmlFilesIn(dir),
      },
    ];
  }
  if (depth <= 0) return [];
  const mods = [];
  for await (const [, handle] of dir.entries()) {
    if (handle.kind === 'directory') {
      mods.push(...(await findModsInFolder(handle, depth - 1)));
    }
  }
  return mods.sort((a, b) => a.name.localeCompare(b.name));
};

/**
 * Mods in a .zip (anything JSZip can load). Each mod.xml in it is a mod; a zip
 * without one is treated as a single mod rooted at its top folder.
 */
export const findModsInZip = async (data, zipName = 'mod.zip') => {
  const zip = await JSZip.loadAsync(data);
  const entries = zip.file(/.*/);
  let roots = entries
    .filter((e) => /(^|\/)mod\.xml$/i.test(e.name))
    .map((e) => e.name.slice(0, -'mod.xml'.length));
  if (roots.length === 0) {
    // Usually zipped inside the mod's folder, unless that folder is one of
    // the game's own (a zip holding just gui/menus.xml)
    const tops = new Set(entries.map((e) => e.name.split('/')[0]));
    const [top] = tops;
    const single =
      tops.size === 1 &&
      entries.every((e) => e.name.includes('/')) &&
      !GAME_DATA_FOLDERS.has(top.toLowerCase());
    roots = [single ? `${top}/` : ''];
  }

  // A file belongs to the deepest mod folder it's in
  const ownerOf = (name) =>
    roots
      .filter((root) => name.startsWith(root))
      .sort((a, b) => b.length - a.length)[0];

  return Promise.all(
    roots.map(async (root) => {
      const modXml = zip.file(`${root}mod.xml`);
      const info = modXml ? modInfo(await modXml.async('text')) : {};
      const files = entries
        .filter((e) => isXml(e.name) && ownerOf(e.name) === root)
        .map((e) => ({ path: e.name.slice(root.length), entry: e }))
        .filter(({ path }) => path !== 'mod.xml')
        .map(({ path, entry }) => ({ path, text: () => entry.async('text') }));
      const name = root.replace(/\/$/, '').split('/').pop() || zipName.replace(/\.zip$/i, '');
      return { name, title: '', gameVersion: '', ...info, files };
    }),
  );
};

/* ---------- The game's versions ---------- */

/**
 * The game's current version ("v1.14"), from the top of changelist.txt.
 * Empty if it can't be read.
 */
export const currentGameVersion = async (root) => {
  if (!root) return '';
  try {
    return (await readText(root, 'changelist.txt')).match(/\bv\d+\.\d+\b/)?.[0] || '';
  } catch {
    return '';
  }
};

// Older versions the game keeps, oldest first: [{ label: 'v1.07', dir }]
export const olderVersions = async (root) => {
  if (!root) return [];
  const found = [];
  for await (const [name, handle] of root.entries()) {
    const match = handle.kind === 'directory' && name.match(/^v(\d+)\.(\d+)$/);
    if (match && (await hasFile(handle, 'data.zip'))) {
      found.push({ label: name, dir: handle, order: Number(match[1]) * 1000 + Number(match[2]) });
    }
  }
  return found.sort((a, b) => a.order - b.order);
};

// Text of `paths` (relative to data/) inside an older version's data.zip
const readFromVersion = async (version, paths) => {
  const file = await (await version.dir.getFileHandle('data.zip')).getFile();
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const byName = new Map(zip.file(/.*/).map((e) => [e.name.toLowerCase(), e]));
  const out = new Map();
  for (const path of paths) {
    const entry = byName.get(path.toLowerCase()) || byName.get(`data/${path.toLowerCase()}`);
    if (entry) out.set(path, await entry.async('text'));
  }
  return out;
};

/* ---------- Comparing ---------- */

const lines = (text) =>
  stripComments(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

export const sameContent = (a, b) => lines(a).join('\n') === lines(b).join('\n');

// Lines in one text but not the other (either way round), ignoring order
const lineDistance = (modLines, text) => {
  const counts = new Map();
  const other = lines(text);
  for (const line of other) counts.set(line, (counts.get(line) || 0) + 1);
  let shared = 0;
  for (const line of modLines) {
    const n = counts.get(line);
    if (n) {
      shared += 1;
      counts.set(line, n - 1);
    }
  }
  return modLines.length - shared + (other.length - shared);
};

/**
 * Which copy of a game file the mod's copy was made from: the one that needs
 * the fewest changed lines to turn into the mod's copy.
 * `copies` is [{ label, text }] oldest first, with the current game last.
 * Ties go to the newer copy, so an unchanged file never looks outdated.
 */
export const closestCopy = (modText, copies) => {
  const modLines = lines(modText);
  let best = null;
  for (const copy of copies) {
    const distance = lineDistance(modLines, copy.text);
    if (!best || distance <= best.distance) best = { ...copy, distance };
  }
  return best;
};

// Music the mod replaces: { ID: number of tracks }
const musicTracks = (text) => {
  const out = {};
  const re = /<Sound\b([^>]*)>([\s\S]*?)<\/Sound>/g;
  for (const [, attrs, body] of stripComments(text).matchAll(re)) {
    const id = attr(attrs, 'ID');
    if (/^music_/.test(id)) out[id] = (body.match(/<Path\b/g) || []).length;
  }
  return out;
};

const gameMusicTracks = async (data) => {
  const sounds = await tryDir(data, 'sounds');
  if (!sounds) return {};
  const out = {};
  for await (const [name, handle] of sounds.entries()) {
    if (handle.kind === 'file' && isXml(name)) {
      Object.assign(out, musicTracks(await (await handle.getFile()).text()));
    }
  }
  return out;
};

const readGameText = async (data, path) => {
  try {
    return await readText(data, path);
  } catch {
    return null;
  }
};

/**
 * Checks mods against the connected game.
 *   game: { data, root } folder handles (root may be null)
 *   onProgress(message): optional, for the slow part (reading older versions)
 *
 * Returns {
 *   gameVersion: 'v1.14' or '',
 *   versions: ['v1.06', ...] older versions that could be compared,
 *   mods: [{ name, title, gameVersion, replaced: [...], music: [...], problems }]
 * }
 * replaced: [{ path, status, basedOn }] for each game file the mod replaces.
 *   status 'current'  - made from the game's current file
 *          'outdated' - made from an older version (basedOn) the game has since changed
 *          'unknown'  - no older versions to compare with
 * music: [{ id, modTracks, gameTracks }] where the game now has more tracks
 *   than the mod replaces.
 */
export const checkMods = async (mods, { data, root }, onProgress = () => {}) => {
  const gameVersion = await currentGameVersion(root);
  const versions = await olderVersions(root);
  const gameMusic = await gameMusicTracks(data);

  // The game files each mod replaces, with the game's current text
  const current = new Map();
  const replacedByMod = [];
  for (const mod of mods) {
    const replaced = [];
    for (const file of mod.files) {
      if (!current.has(file.path)) current.set(file.path, await readGameText(data, file.path));
      if (current.get(file.path) !== null) replaced.push(file);
    }
    replacedByMod.push(replaced);
  }

  // Each older version's copy of those files, reading every data.zip once
  const replacedPaths = [...new Set(replacedByMod.flat().map((f) => f.path))];
  const older = [];
  if (replacedPaths.length > 0) {
    for (const version of versions) {
      onProgress(`Reading ${version.label}...`);
      try {
        older.push({ label: version.label, files: await readFromVersion(version, replacedPaths) });
      } catch (err) {
        console.warn(`Couldn't read ${version.label}/data.zip`, err);
      }
    }
  }

  const results = [];
  for (const [i, mod] of mods.entries()) {
    const replaced = [];
    for (const file of replacedByMod[i]) {
      const now = current.get(file.path);
      // An older data.zip only holds the files that differ from the current
      // game, so a file it leaves out was the same in that version
      const copies = older.map((v) => ({
        label: v.label,
        text: v.files.get(file.path) ?? now,
      }));
      if (copies.length === 0) {
        replaced.push({ path: file.path, status: 'unknown', basedOn: '' });
        continue;
      }
      const best = closestCopy(await file.text(), [
        ...copies,
        { label: gameVersion || 'current', text: now, isCurrent: true },
      ]);
      const outdated = !best.isCurrent && !sameContent(best.text, now);
      replaced.push({
        path: file.path,
        status: outdated ? 'outdated' : 'current',
        basedOn: best.isCurrent ? '' : best.label,
      });
    }

    const music = [];
    for (const file of mod.files) {
      if (!/^sounds\//i.test(file.path)) continue;
      for (const [id, modTracks] of Object.entries(musicTracks(await file.text()))) {
        const gameTracks = gameMusic[id] || 0;
        if (modTracks > 0 && modTracks < gameTracks) music.push({ id, modTracks, gameTracks });
      }
    }

    results.push({
      name: mod.name,
      title: mod.title,
      gameVersion: mod.gameVersion,
      replaced,
      music,
      problems: replaced.filter((r) => r.status === 'outdated').length + music.length,
    });
  }

  onProgress('');
  return { gameVersion, versions: older.map((v) => v.label), mods: results };
};
