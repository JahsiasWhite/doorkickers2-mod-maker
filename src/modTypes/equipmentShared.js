import { el } from '../xml/builder.js';
import { isNonZero } from '../xml/xmlUtils.js';
import { attr, attrList, child, children } from '../xml/read.js';

/**
 * Pieces shared by every equipment type (armor, ammo, scopes, firearms).
 *
 * Common equipment form fields:
 *   name, unlockCost, inventoryBinding
 *   tooltip, description - display name and description. Plain text is written
 *                  to the mod's localization file; "@token" values are used as-is
 *   img          - icon path from an imported item (used when no new icon is uploaded)
 *   ddsFile      - uploaded icon (File), ddsFileSmall - its "_small" variant
 *   mobilityModifiers, modifiableParams, equipmentModifier, attackTypeModifier
 *                - checklist pairs: [{ label, value }]
 *   concealmentModifier - number, 0 means "not set"
 */

export const ICON_DIR = 'models/weapons/attachments';

export const commonInitial = {
  name: '',
  tooltip: '',
  description: '',
  unlockCost: '',
  img: '',
  ddsFile: null,
  ddsFileSmall: null,
};

export const modifierInitial = {
  concealmentModifier: 0,
  mobilityModifiers: [],
  modifiableParams: [],
  equipmentModifier: [],
  attackTypeModifier: [],
};

export const safeFileName = (name) =>
  String(name || 'item').replace(/[^\w.-]+/g, '_');

export const equipmentOutputPath = (form) =>
  `equipment/${form.type}_${safeFileName(form.name)}.xml`;

/* ---------- Localization ---------- */

const slug = (text) =>
  String(text || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const tokenPrefix = (form) => `@mod_${slug(form.type)}_${slug(form.name)}`;

const isToken = (value) => /^@[\w.-]+$/.test(String(value || '').trim());

// The value to put in the XML: the token itself, or the token generated for plain text
export const localized = (form, value, suffix) => {
  if (value === undefined || value === null || value === '') return value;
  return isToken(value) ? value.trim() : `${tokenPrefix(form)}_${suffix}`;
};

/**
 * localization/<item>.txt holding the plain-text strings of an item, or null.
 * entries: [[value, suffix]] - the same suffixes passed to localized()
 */
export const localizationFile = (form, entries) => {
  const lines = entries
    .filter(([value]) => value && !isToken(value))
    .map(([value, suffix]) => {
      // each string must stay on one line; the game reads "\n" as a line break
      const text = String(value).trim().replace(/\r?\n/g, '\\n');
      return `${localized(form, value, suffix)}=${text}`;
    });
  if (lines.length === 0) return null;
  return {
    path: `localization/${tokenPrefix(form).slice(1)}.txt`,
    content: `# ${form.name}\n${lines.join('\n')}\n`,
  };
};

export const displayTextFiles = (form) =>
  [
    localizationFile(form, [
      [form.tooltip, 'name'],
      [form.description, 'desc'],
    ]),
  ].filter(Boolean);

// Turns a mod's own tokens back into the text they stand for
export const resolveText = (value, strings) =>
  isToken(value) && strings?.[value.trim()] !== undefined
    ? strings[value.trim()].replace(/\\n/g, '\n')
    : value;

/* ---------- Icons ---------- */

// Uploaded icon wins; otherwise keep the path from an imported item
export const iconPath = (form) =>
  form.ddsFile?.name ? `data/${ICON_DIR}/${form.ddsFile.name}` : form.img;

// The game finds the small icon by name: <icon>_small.dds next to the icon
export const smallIconName = (iconName) =>
  iconName.replace(/(\.dds)?$/i, '_small.dds');

export const iconAssets = (form) => {
  const assets = [];
  if (form.ddsFile) {
    assets.push({
      path: `${ICON_DIR}/${form.ddsFile.name}`,
      file: form.ddsFile,
    });
  }
  if (form.ddsFileSmall) {
    const name = form.ddsFile
      ? smallIconName(form.ddsFile.name)
      : form.ddsFileSmall.name;
    assets.push({ path: `${ICON_DIR}/${name}`, file: form.ddsFileSmall });
  }
  return assets;
};

// Header attributes in the order the game's own files use
export const itemAttrs = (form, extra = {}) => ({
  name: form.name,
  inventoryBinding: form.inventoryBinding,
  ...extra,
  unlockCost: form.unlockCost,
  tooltip: localized(form, form.tooltip, 'name'),
  description: localized(form, form.description, 'desc'),
  img: iconPath(form),
});

const nonEmpty = (list) => Array.isArray(list) && list.length > 0;

// <MobilityModifiers>, <ConcealmentModifier>, <ModifiableParams>
export const modifierNodes = (form) => [
  nonEmpty(form.mobilityModifiers) &&
    el('MobilityModifiers', form.mobilityModifiers),
  isNonZero(form.concealmentModifier) &&
    el('ConcealmentModifier', { add: form.concealmentModifier }),
  nonEmpty(form.modifiableParams) &&
    el('ModifiableParams', form.modifiableParams),
];

// Children of <Params> for <EquipmentModifier>/<AttackTypeModifier>
export const paramModifierNodes = (form) => [
  nonEmpty(form.equipmentModifier) &&
    el('EquipmentModifier', null, el('AddTo', form.equipmentModifier)),
  nonEmpty(form.attackTypeModifier) &&
    el('AttackTypeModifier', null, el('AddTo', form.attackTypeModifier)),
];

// <Bind eqp="item"><to name="..."/>...</Bind>, e.g. armor -> classes
export const bindFromItem = (name, targets) =>
  nonEmpty(targets) &&
  el(
    'Bind',
    { eqp: name },
    targets.map((t) => el('to', { name: t })),
  );

// <Bind eqp="firearm"><to name="item"/></Bind> for each firearm (ammo, scopes)
export const bindToFirearms = (name, firearms) =>
  (firearms || []).map((f) => el('Bind', { eqp: f }, el('to', { name })));

/* ---------- Reading imported XML ---------- */

export const commonFromXml = (item, ctx = {}) => {
  const fields = {
    name: attr(item, 'name'),
    tooltip: resolveText(attr(item, 'tooltip'), ctx.strings),
    description: resolveText(attr(item, 'description'), ctx.strings),
    unlockCost: attr(item, 'unlockCost'),
    img: attr(item, 'img'),
  };
  if (item.hasAttribute('inventoryBinding')) {
    fields.inventoryBinding = item.getAttribute('inventoryBinding');
  }
  return fields;
};

export const modifiersFromXml = (item) => {
  const params = child(item, 'Params');
  return {
    mobilityModifiers: attrList(child(item, 'MobilityModifiers')),
    concealmentModifier: attr(child(item, 'ConcealmentModifier'), 'add', 0),
    modifiableParams: attrList(child(item, 'ModifiableParams')),
    equipmentModifier: attrList(
      child(child(params, 'EquipmentModifier'), 'AddTo'),
    ),
    attackTypeModifier: attrList(
      child(child(params, 'AttackTypeModifier'), 'AddTo'),
    ),
  };
};

// Every <Bind> in the upload: [{ eqp, to: [names] }]
// The game accepts three forms (see !help_equipment.txt and the squad template):
//   <Bind eqp="A" to="B"/>
//   <Bind eqp="A"><to name="B"/>...</Bind>
//   <Bind to="B"><eqp name="A"/>...</Bind>
export const collectBinds = (docs) =>
  docs.flatMap((doc) =>
    Array.from(doc.getElementsByTagName('Bind')).flatMap((bind) => {
      const eqp = bind.getAttribute('eqp');
      const to = bind.getAttribute('to');
      if (eqp) {
        return [
          {
            eqp,
            to: [
              ...(to ? [to] : []),
              ...children(bind, 'to').map((t) => t.getAttribute('name')),
            ],
          },
        ];
      }
      return children(bind, 'eqp').map((e) => ({
        eqp: e.getAttribute('name'),
        to: to ? [to] : [],
      }));
    }),
  );

// Names listed under <Bind eqp="name">
export const boundFrom = (binds, name) =>
  binds.filter((b) => b.eqp === name).flatMap((b) => b.to);

// Equipment whose <Bind> lists this item (ammo/scopes bind *to* firearms)
export const firearmsBoundTo = (binds, name) => [
  ...new Set(binds.filter((b) => b.to.includes(name)).map((b) => b.eqp)),
];

// Pulls the icon (and its _small variant) out of an uploaded mod zip
export const iconFilesFromXml = async (item, ctx) => {
  const img = item.getAttribute('img');
  if (!img || !ctx.loadFile) return {};
  return {
    ddsFile: await ctx.loadFile(img),
    ddsFileSmall: await ctx.loadFile(img.replace(/\.dds$/i, '_small.dds')),
  };
};
