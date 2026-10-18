import JSZip from 'jszip';
import { parseXml } from './xml/xmlUtils.js';
import { getModType } from './modTypes/index.js';
import { collectBinds } from './modTypes/equipmentShared.js';

/**
 * Reads a mod .zip or a single .xml (e.g. one of the game's own
 * data/equipment files) and finds things that can be loaded into a form.
 */

const basename = (path) => path.split(/[\\/]/).pop();

// Load every XML file from the upload, keeping the zip so assets can be pulled out later
export const readImportFile = async (file) => {
  if (file.name.toLowerCase().endsWith('.zip')) {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const docs = [];
    for (const entry of zip.file(/\.xml$/i)) {
      const doc = parseXml(await entry.async('text'));
      if (doc) docs.push(doc);
    }
    // The mod's own text, so imported names and descriptions show as text again
    // "@#key=" lines are pools: each one adds another value to the same key
    const strings = {};
    const stringPools = {};
    for (const entry of zip.file(/(^|\/)localization\/[^/]+\.txt$/i)) {
      (await entry.async('text')).split(/\r?\n/).forEach((line) => {
        const pooled = line.match(/^(@#[^=]+)=(.*)$/);
        if (pooled) {
          (stringPools[pooled[1]] = stringPools[pooled[1]] || []).push(
            pooled[2],
          );
          return;
        }
        const match = line.match(/^(@[\w.-]+)=(.*)$/);
        if (match) strings[match[1]] = match[2];
      });
    }
    return { docs, zip, strings, stringPools };
  }

  const doc = parseXml(await file.text());
  return { docs: doc ? [doc] : [], zip: null, strings: {}, stringPools: {} };
};

// Finds a referenced asset (e.g. "data/models/x.dds") inside the uploaded zip
const zipFileLoader = (zip) => async (path) => {
  if (!path) return null;
  const relative = path.replace(/^data\//i, '');
  let entry = zip.file(relative) || zip.file(path);
  if (!entry) {
    // zips usually hold the mod inside a folder: <Mod>/models/...
    const suffix = `/${relative.toLowerCase()}`;
    entry = zip.file(/.*/).find((f) => f.name.toLowerCase().endsWith(suffix));
  }
  if (!entry) {
    const name = basename(path).toLowerCase();
    entry = zip.file(/.*/).find((f) => basename(f.name).toLowerCase() === name);
  }
  if (!entry) return null;
  return new File([await entry.async('blob')], basename(path));
};

/**
 * Returns [{ label, build }] for every item of `type` in the upload.
 * build() resolves to the values to load into the form.
 */
export const findImportCandidates = (
  type,
  { docs, zip, strings, stringPools },
) => {
  const modType = getModType(type);
  if (!modType.fromXml) return [];

  const context = {
    docs,
    binds: collectBinds(docs),
    strings: strings || {},
    stringPools: stringPools || {},
    loadFile: zip ? zipFileLoader(zip) : null,
  };

  return docs.flatMap((doc) =>
    Array.from(doc.getElementsByTagName(modType.importTag)).map((node) => ({
      label: node.getAttribute('name') || modType.label,
      node,
      build: () => modType.fromXml(node, context),
    })),
  );
};
