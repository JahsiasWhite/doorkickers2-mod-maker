import { MOD_TYPES, generatedFiles, getModType } from '../modTypes/index.js';
import { generateModXml } from '../modTypes/modInfo.js';
import { safeFileName } from '../modTypes/equipmentShared.js';
import { validateXml } from '../xml/xmlUtils.js';
import { ALL_FIREARMS } from '../constants/Firearms.js';
import Ammo from '../constants/Ammo.js';
import Scopes from '../constants/Scopes.js';

/**
 * A mod project: the mod's details plus every item in it.
 *
 *   {
 *     id, createdAt, updatedAt,
 *     details: { title, author, description, image: File | null },
 *     items: [{ id, type, form }]   // form is that mod type's data model
 *   }
 *
 * Everything here is pure (no storage, no React) so it can be unit tested.
 */

export const newId = () => Math.random().toString(36).slice(2, 10);

export const createProject = (details = {}) => ({
  id: newId(),
  createdAt: Date.now(),
  updatedAt: Date.now(),
  details: {
    title: '',
    author: '',
    description: '',
    image: null,
    ...details,
  },
  items: [],
});

export const itemName = (item) =>
  item.form.name?.trim() || getModType(item.type).label;

export const addItem = (project, type, form, id = newId()) => ({
  ...project,
  items: [...project.items, { id, type, form: { ...form, type } }],
});

export const updateItem = (project, id, updater) => ({
  ...project,
  items: project.items.map((item) =>
    item.id === id
      ? {
          ...item,
          form: typeof updater === 'function' ? updater(item.form) : updater,
        }
      : item,
  ),
});

export const removeItem = (project, id) => ({
  ...project,
  items: project.items.filter((item) => item.id !== id),
});

export const duplicateItem = (project, id, newItemId = newId()) => {
  const index = project.items.findIndex((item) => item.id === id);
  if (index < 0) return project;
  const original = project.items[index];
  const modType = getModType(original.type);
  let form = original.form.name
    ? { ...original.form, name: `${original.form.name} copy` }
    : { ...original.form };
  // e.g. squads also rename their class IDs so the copy doesn't clash
  if (modType.prepareCopy) form = modType.prepareCopy(form);
  const copy = { id: newItemId, type: original.type, form };
  const items = [...project.items];
  items.splice(index + 1, 0, copy);
  return { ...project, items };
};

// Game settings, music and backgrounds each replace one fixed file,
// so a mod can only contain one of each
export const isSingleton = (type) => !getModType(type).requiresName;

// Two uploads are treated as the same file when they match on size and
// modified time (e.g. one file used by a duplicated item). Size alone isn't
// enough: two different files can easily be the same size.
const sameFile = (a, b) =>
  a === b || (a.size === b.size && a.lastModified === b.lastModified);

const BUILT_IN_NAMES = new Set([...ALL_FIREARMS, ...Ammo, ...Scopes]);

/**
 * Problems that would stop the mod working, plus softer warnings.
 * Returns { errors: [{ itemId?, message }], warnings: [...] }
 */
export const validateProject = (project) => {
  const errors = [];
  const warnings = [];
  const { details, items } = project;

  if (items.length === 0) errors.push({ message: 'Add at least one item.' });
  if (!details.title?.trim()) errors.push({ message: 'Give the mod a title.' });
  if (!details.author?.trim()) errors.push({ message: 'Add an author name.' });

  const byPath = new Map();
  const byName = new Map();
  const byAsset = new Map();
  const byGlobalId = new Map();

  items.forEach((item) => {
    const modType = getModType(item.type);
    const label = `${modType.label} "${itemName(item)}"`;

    if (modType.requiresName && !item.form.name?.trim()) {
      errors.push({
        itemId: item.id,
        message: `A ${modType.label} item has no name.`,
      });
      return;
    }

    const files = generatedFiles(item.form);
    files
      .filter((f) => f.path.endsWith('.xml'))
      .forEach((f) => {
        const xmlError = validateXml(f.content);
        if (xmlError) {
          errors.push({
            itemId: item.id,
            message: `${label} makes invalid XML: ${xmlError}`,
          });
        }
      });

    // Report a clash once, against the item that already owns the file
    const clash = files.find((f) => byPath.has(f.path));
    if (clash) {
      errors.push({
        itemId: item.id,
        message: isSingleton(item.type)
          ? `The mod has more than one ${modType.label}. Keep just one.`
          : `${label} would overwrite ${byPath.get(clash.path)}'s file. Rename one of them.`,
      });
    } else {
      files.forEach((f) => byPath.set(f.path, label));
    }

    if (modType.requiresName) {
      const name = item.form.name.trim();
      if (byName.has(name)) {
        errors.push({
          itemId: item.id,
          message: `Two items are named "${name}". Equipment names must be unique.`,
        });
      } else {
        byName.set(name, label);
      }
      if (BUILT_IN_NAMES.has(name)) {
        warnings.push({
          itemId: item.id,
          message: `${label} has the same name as a built-in item and will replace it in the game.`,
        });
      }
    }

    (modType.globalIds ? modType.globalIds(item.form) : []).forEach((id) => {
      if (byGlobalId.has(id) && byGlobalId.get(id) !== item.id) {
        errors.push({
          itemId: item.id,
          message: `"${id}" is used by two items. IDs like class names must be unique in the mod.`,
        });
      }
      byGlobalId.set(id, item.id);
    });

    if (modType.validate) {
      const result = modType.validate(item.form);
      result.errors.forEach((message) =>
        errors.push({ itemId: item.id, message }),
      );
      result.warnings.forEach((message) =>
        warnings.push({ itemId: item.id, message }),
      );
    }

    modType.assets(item.form).forEach(({ path: assetPath, file }) => {
      const existing = byAsset.get(assetPath);
      if (existing && !sameFile(existing.file, file)) {
        warnings.push({
          itemId: item.id,
          message: `${label} and ${existing.label} both upload a different "${assetPath}". Only the first is kept.`,
        });
      } else if (!existing) {
        byAsset.set(assetPath, { file, label });
      }
    });
  });

  return { errors, warnings };
};

/**
 * Every file in the exported mod: [{ path, content }] where content is
 * an XML string or an uploaded File. Assets with the same path are kept once.
 */
export const buildProjectFiles = (project) => {
  const files = [
    {
      path: 'mod.xml',
      content: generateModXml(project.details, workshopTags(project)),
    },
  ];

  const image = project.details.image;
  if (image) {
    const ext = image.name.split('.').pop().toLowerCase();
    files.push({ path: `mod_image.${ext}`, content: image });
  }

  const seen = new Set(['mod.xml']);
  const push = (path, content) => {
    if (seen.has(path)) return;
    seen.add(path);
    files.push({ path, content });
  };

  project.items.forEach((item) => {
    generatedFiles(item.form).forEach(({ path, content }) =>
      push(path, content),
    );
    getModType(item.type)
      .assets(item.form)
      .forEach(({ path, file }) => push(path, file));
  });

  return files;
};

// Steam Workshop tags for everything in the mod, e.g. "Equipment,New Unit"
export const workshopTags = (project) => [
  ...new Set(
    project.items
      .map((item) => getModType(item.type).workshopTag)
      .filter(Boolean),
  ),
];

export const exportFileName = (project) =>
  `${safeFileName(project.details.title || 'mod')}.zip`;

export const IMPORTABLE_TYPES = Object.values(MOD_TYPES)
  .filter((t) => t.fromXml)
  .map((t) => t.type);
