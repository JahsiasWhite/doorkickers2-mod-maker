import JSZip from 'jszip';
import { parseXml } from './xmlUtils.js';
import Classes from './constants/Classes.js';
import Scopes from './constants/Scopes.js';

/**
 * Reads a mod .zip or a single .xml (e.g. one of the game's own
 * data/equipment files) and finds things that can be loaded into a form.
 */

const ITEM_TAGS = {
  armor: 'Armor',
  ammo: 'Ammo',
  scope: 'Scope',
  firearm: 'Firearm',
};

const CLASS_NAMES = Classes.flatMap((c) => [c.label, ...c.subclasses]);

const children = (el, tag) =>
  Array.from(el?.children || []).filter((c) => c.tagName === tag);
const child = (el, tag) => children(el, tag)[0];

const attrList = (el) =>
  Array.from(el?.attributes || []).map((a) => ({
    label: a.name,
    value: a.value,
  }));

const attr = (el, name, fallback = '') =>
  el?.hasAttribute(name) ? el.getAttribute(name) : fallback;

const basename = (path) => path.split(/[\\/]/).pop();

// Load every XML file from the upload, keeping the zip so assets can be pulled out later
export const readImportFile = async (file) => {
  if (file.name.toLowerCase().endsWith('.zip')) {
    const zip = await JSZip.loadAsync(file);
    const xmlEntries = zip.file(/\.xml$/i);
    const docs = [];
    for (const entry of xmlEntries) {
      const doc = parseXml(await entry.async('text'));
      if (doc) docs.push(doc);
    }
    return { docs, zip };
  }

  const doc = parseXml(await file.text());
  return { docs: doc ? [doc] : [], zip: null };
};

// Find a referenced asset (e.g. "data/models/x.dds") inside the uploaded zip
const fileFromZip = async (zip, path) => {
  if (!zip || !path) return null;
  const relative = path.replace(/^data\//i, '');
  let entry = zip.file(relative) || zip.file(path);
  if (!entry) {
    const name = basename(path).toLowerCase();
    entry = zip.file(/.*/).find((f) => basename(f.name).toLowerCase() === name);
  }
  if (!entry) return null;
  return new File([await entry.async('blob')], basename(path));
};

const allBinds = (docs) =>
  docs.flatMap((doc) =>
    Array.from(doc.getElementsByTagName('Bind')).map((bind) => ({
      eqp: bind.getAttribute('eqp'),
      to: children(bind, 'to').map((t) => t.getAttribute('name')),
    })),
  );

const commonFields = (el) => {
  const fields = {
    name: attr(el, 'name'),
    tooltip: attr(el, 'tooltip'),
    description: attr(el, 'description'),
    unlockCost: attr(el, 'unlockCost'),
    img: attr(el, 'img'),
  };
  if (el.hasAttribute('inventoryBinding')) {
    fields.inventoryBinding = el.getAttribute('inventoryBinding');
  }
  return fields;
};

const modifierFields = (el) => {
  const params = child(el, 'Params');
  const equipmentModifier = child(params, 'EquipmentModifier');
  const attackTypeModifier = child(params, 'AttackTypeModifier');

  return {
    mobilityModifiers: attrList(child(el, 'MobilityModifiers')),
    concealmentModifier: attr(child(el, 'ConcealmentModifier'), 'add', 0),
    modifiableParams: attrList(child(el, 'ModifiableParams')),
    equipmentModifier: attrList(child(equipmentModifier, 'AddTo')),
    attackTypeModifier: attrList(child(attackTypeModifier, 'AddTo')),
  };
};

const ARC_TYPES = { 90: 'Front', 270: 'Back', 360: 'Side' };

const protectionArcs = (el) =>
  children(child(el, 'Params'), 'ProtectionArc').map((arc) => {
    const degrees = arc.getAttribute('degrees');
    return {
      type: ARC_TYPES[degrees] || degrees,
      degrees,
      coveragePercent: attr(arc, 'coveragePercent', 0),
      piercingProtectionLevel: attr(arc, 'piercingProtectionLevel', 0),
    };
  });

// Equipment whose <Bind eqp="..."> lists this item (ammo/scopes bind *to* firearms)
const firearmsBoundTo = (binds, name) => [
  ...new Set(binds.filter((b) => b.to.includes(name)).map((b) => b.eqp)),
];

// Things this item binds to (<Bind eqp="this item"><to .../></Bind>)
const boundFrom = (binds, name) =>
  binds.filter((b) => b.eqp === name).flatMap((b) => b.to);

const iconFiles = async (zip, el) => {
  const img = el.getAttribute('img');
  if (!img) return {};
  const smallPath = img.replace(/\.dds$/i, '_small.dds');
  return {
    ddsFile: await fileFromZip(zip, img),
    ddsFileSmall: await fileFromZip(zip, smallPath),
  };
};

const BUILDERS = {
  armor: async (el, { binds, zip }) => ({
    ...commonFields(el),
    ...modifierFields(el),
    protectionArc: protectionArcs(el),
    bindTo: boundFrom(binds, el.getAttribute('name')),
    ...(await iconFiles(zip, el)),
  }),

  scope: async (el, { binds, zip }) => {
    const render = child(el, 'RenderObject3D');
    return {
      ...commonFields(el),
      ...modifierFields(el),
      bindTo: firearmsBoundTo(binds, el.getAttribute('name')),
      renderObject3D: render
        ? {
            model: attr(render, 'model'),
            attachSlot: attr(render, 'attachSlot'),
            diffuseTex: attr(render, 'diffuseTex'),
          }
        : null,
      ...(await iconFiles(zip, el)),
    };
  },

  ammo: async (el, { binds, zip }) => {
    const params = child(el, 'Params');
    const damage = child(params, 'Damage');
    const crit = child(params, 'CriticalChancePercent');
    const pen = child(params, 'ArmorPenetration');
    return {
      ...commonFields(el),
      bindTo: firearmsBoundTo(binds, el.getAttribute('name')),
      rps: attr(params, 'roundsPerSecond'),
      soundRadius: attr(params, 'audibleSoundRadius'),
      impactForce: attr(params, 'physicsImpactForce'),
      silenced:
        attr(params, 'silenced') === '1'
          ? [{ label: 'Silent shooting', value: 1 }]
          : [],
      dmgStart: attr(damage, 'start'),
      dmgEnd: attr(damage, 'end'),
      dmgStartDist: attr(damage, 'startDist'),
      dmgEndDist: attr(damage, 'endDist'),
      critChanceStart: attr(crit, 'start'),
      critChanceEnd: attr(crit, 'end'),
      critChanceStartDist: attr(crit, 'startDist'),
      critChanceEndDist: attr(crit, 'endDist'),
      armorPenStart: attr(pen, 'start'),
      armorPenEnd: attr(pen, 'end'),
      armorPenStartDist: attr(pen, 'startDist'),
      armorPenEndDist: attr(pen, 'endDist'),
      ...(await iconFiles(zip, el)),
    };
  },

  firearm: async (el, { binds, zip, docs }) => {
    const name = el.getAttribute('name');
    const scopeNames = new Set([
      ...Scopes,
      ...docs.flatMap((d) =>
        Array.from(d.getElementsByTagName('Scope')).map((s) =>
          s.getAttribute('name'),
        ),
      ),
    ]);
    const bound = boundFrom(binds, name);
    const render = child(el, 'RenderObject3D');

    return {
      ...commonFields(el),
      ...modifierFields(el),
      category: attr(el, 'category'),
      params: attrList(child(el, 'Params')),
      bindToClasses: bound.filter((n) => CLASS_NAMES.includes(n)),
      bindToScopes: bound.filter(
        (n) => !CLASS_NAMES.includes(n) && scopeNames.has(n),
      ),
      bindToAmmo: bound.filter(
        (n) => !CLASS_NAMES.includes(n) && !scopeNames.has(n),
      ),
      model3D: await fileFromZip(zip, attr(render, 'model')),
      model3DTexture: await fileFromZip(zip, attr(render, 'diffuseTex')),
      ...(await iconFiles(zip, el)),
    };
  },

  humanParams: async (el) => ({ humanParams: attrList(el) }),
  soundRanges: async (el) => ({ soundRanges: attrList(el) }),
  xpTables: async (el) => ({
    xpTables: children(el, 'Stat').map((stat) => ({
      label: stat.getAttribute('name'),
      value: stat.getAttribute('xpPerUnit'),
    })),
  }),
};

const SETTINGS_TAGS = {
  humanParams: { tag: 'HumanParams', label: 'Human params' },
  soundRanges: { tag: 'SoundsRangeMeters', label: 'Sound ranges' },
  xpTables: { tag: 'XPGainTable', label: 'XP gain table' },
};

export const IMPORT_TYPE_NAMES = {
  armor: 'armor',
  ammo: 'ammo',
  scope: 'scopes',
  firearm: 'firearms',
  humanParams: 'human params',
  soundRanges: 'sound ranges',
  xpTables: 'XP tables',
};

/**
 * Returns [{ label, build }] for every item of `type` in the upload.
 * build() resolves to the values to load into the form.
 */
export const findImportCandidates = (type, { docs, zip }) => {
  const builder = BUILDERS[type];
  if (!builder) return [];

  const tag = ITEM_TAGS[type] || SETTINGS_TAGS[type]?.tag;
  const binds = allBinds(docs);
  const context = { binds, zip, docs };

  return docs.flatMap((doc) =>
    Array.from(doc.getElementsByTagName(tag)).map((el) => ({
      label: el.getAttribute('name') || SETTINGS_TAGS[type]?.label || tag,
      build: () => builder(el, context),
    })),
  );
};
