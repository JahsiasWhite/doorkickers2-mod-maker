import { parseXml } from '../xml/xmlUtils.js';
import { findImportCandidates } from '../modImport.js';
import { getModType } from '../modTypes/index.js';
import { IMPORTABLE_TYPES } from '../project/projectModel.js';
import { listFiles, readText, tryDir } from './fileSystem.js';

/**
 * Everything the editors can start from, read straight out of the user's
 * game folder: weapons, ammo, scopes, armor, units and game settings.
 */

// Which game files each kind of item lives in (paths inside data/)
const SOURCES = [
  { folder: 'equipment', pattern: /\.xml$/i },
  { folder: 'units', pattern: /^(units|human_identities)\.xml$/i },
  { folder: 'entities', pattern: /^humans_goodguys.*\.xml$/i },
  {
    folder: 'gameplay_settings',
    pattern: /^(human_params|sound_ranges|xp_tables)\.xml$/i,
  },
];

// "@key=text" lines; "@#key=text" lines add to a pool of values for the key
export const parseLocalization = (text, strings = {}, pools = {}) => {
  text.split(/\r?\n/).forEach((line) => {
    const pooled = line.match(/^(@#[^=]+)=(.*)$/);
    if (pooled) {
      (pools[pooled[1]] = pools[pooled[1]] || []).push(pooled[2]);
      return;
    }
    const match = line.match(/^(@[\w.-]+)=(.*)$/);
    if (match) strings[match[1]] = match[2];
  });
  return { strings, pools };
};

const readFolderXml = async (data, { folder, pattern }) => {
  const dir = await tryDir(data, folder);
  if (!dir) return [];
  const docs = [];
  for (const name of await listFiles(dir, pattern)) {
    const doc = parseXml(await readText(dir, name));
    if (doc) docs.push({ file: `${folder}/${name}`, doc });
  }
  return docs;
};

// What a game item is called in the game's UI (e.g. "MP5A5 SMG")
const displayName = (node, strings) => {
  const token = node.getAttribute('tooltip') || node.getAttribute('nameUI');
  if (!token) return '';
  return token.startsWith('@') ? strings[token] || '' : token;
};

/**
 * Reads the game folder (the `data` directory handle).
 * Returns { entries, counts, stats } where each entry is
 *   { key, type, name, display, file, category, model, build() }
 * (category and model are set for firearms, e.g. "rifle" and
 * "data/models/weapons/m4.khm")
 * and build() resolves to the item's form values, ready for an editor.
 */
export const loadGameLibrary = async (data) => {
  const loaded = (
    await Promise.all(SOURCES.map((source) => readFolderXml(data, source)))
  ).flat();
  const docs = loaded.map((l) => l.doc);
  const fileOf = new Map(loaded.map((l) => [l.doc, l.file]));

  const { strings, pools } = { strings: {}, pools: {} };
  const locDir = await tryDir(data, 'localization');
  if (locDir) {
    for (const name of await listFiles(locDir, /\.txt$/i)) {
      parseLocalization(await readText(locDir, name), strings, pools);
    }
  }

  // Game items keep their @keys (the game has the text for them), so only
  // the squad name pools are passed through for importing
  const upload = { docs, zip: null, strings: {}, stringPools: pools };
  const entries = [];
  for (const type of IMPORTABLE_TYPES) {
    findImportCandidates(type, upload).forEach((candidate, i) => {
      entries.push({
        key: `${type}:${candidate.label}:${i}`,
        type,
        name: candidate.label,
        display: displayName(candidate.node, strings),
        file: fileOf.get(candidate.node.ownerDocument) || '',
        category: candidate.node.getAttribute('category') || '',
        model:
          candidate.node
            .getElementsByTagName('RenderObject3D')[0]
            ?.getAttribute('model') || '',
        build: candidate.build,
      });
    });
  }

  // Patch files redefine some items; like the game, the later file wins
  const latest = new Map(entries.map((e) => [`${e.type}:${e.name}`, e]));
  entries.length = 0;
  entries.push(...latest.values());

  const counts = {};
  entries.forEach((e) => {
    counts[e.type] = (counts[e.type] || 0) + 1;
  });
  return { entries, counts, stats: { files: loaded.length } };
};

/**
 * A game item's values prepared as a new item in the user's mod: named items
 * get " Custom" added (so the copy doesn't replace the game's own), and
 * squads also rename their class IDs. Game settings are used as they are,
 * since a mod overrides those files.
 */
export const copyForMod = (type, values) => {
  const modType = getModType(type);
  let form = { ...modType.initial, ...values, type };
  if (!modType.requiresName) return form;
  form = { ...form, name: `${form.name} Custom` };
  return modType.prepareCopy ? modType.prepareCopy(form) : form;
};
