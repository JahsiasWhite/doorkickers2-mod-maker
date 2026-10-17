import { el } from '../xml/builder.js';
import { isNonZero } from '../xml/xmlUtils.js';
import { attr, attrList, child, children } from '../xml/read.js';

/**
 * Pieces shared by every equipment type (armor, ammo, scopes, firearms).
 *
 * Common equipment form fields:
 *   name, tooltip, description, unlockCost, inventoryBinding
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

// Uploaded icon wins; otherwise keep the path from an imported item
export const iconPath = (form) =>
  form.ddsFile?.name ? `data/${ICON_DIR}/${form.ddsFile.name}` : form.img;

export const iconAssets = (form) =>
  [form.ddsFile, form.ddsFileSmall]
    .filter(Boolean)
    .map((file) => ({ path: `${ICON_DIR}/${file.name}`, file }));

// Header attributes in the order the game's own files use
export const itemAttrs = (form, extra = {}) => ({
  name: form.name,
  inventoryBinding: form.inventoryBinding,
  ...extra,
  unlockCost: form.unlockCost,
  tooltip: form.tooltip,
  description: form.description,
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

export const commonFromXml = (item) => {
  const fields = {
    name: attr(item, 'name'),
    tooltip: attr(item, 'tooltip'),
    description: attr(item, 'description'),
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
export const collectBinds = (docs) =>
  docs.flatMap((doc) =>
    Array.from(doc.getElementsByTagName('Bind')).map((bind) => ({
      eqp: bind.getAttribute('eqp'),
      to: children(bind, 'to').map((t) => t.getAttribute('name')),
    })),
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
