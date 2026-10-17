import { el, raw, render } from '../xml/builder.js';
import { attr, attrList, child, unknownChildrenXml } from '../xml/read.js';
import Classes from '../constants/Classes.js';
import Scopes from '../constants/Scopes.js';
import {
  commonFromXml,
  commonInitial,
  equipmentOutputPath,
  iconAssets,
  iconFilesFromXml,
  boundFrom,
  itemAttrs,
  modifierInitial,
  modifierNodes,
  modifiersFromXml,
} from './equipmentShared.js';

const MODEL_DIR = 'models/weapons';
const CLASS_NAMES = Classes.flatMap((c) => [c.label, ...c.subclasses]);

// Children the form edits directly; anything else is kept as raw XML
const KNOWN_CHILDREN = [
  'MobilityModifiers',
  'ConcealmentModifier',
  'RenderObject3D',
  'ModifiableParams',
  'Params',
];

// Used for brand-new firearms until the editor supports these sections
const DEFAULT_EXTRAS = [
  el(
    'AttackTypes',
    null,
    el('AttackType', {
      name: 'Rangers_URGICarbineAutoFire',
      rangeMeters: 6,
      disabled: 'true',
    }),
    el('AttackType', { name: 'Rangers_RapidFire', rangeMeters: 7 }),
    el('AttackType', {
      name: 'Rangers_UnregBurstFire',
      rangeMeters: 7,
      disabled: 'true',
    }),
    el('AttackType', {
      name: 'Rangers_UnregBurstFireMed',
      rangeMeters: 17,
      disabled: 'true',
    }),
    el('AttackType', { name: 'Rangers_URGIRapidFireMed', rangeMeters: 20 }),
    el('AttackType', { name: 'Rangers_URGICarbineAimedFire', rangeMeters: 40 }),
    el('AttackType', { name: 'Rangers_CarbineAimedFireXX', rangeMeters: 9999 }),
  ),
  el(
    'MuzzleFlash',
    { lightTemplate: 'ShotLightSmall', tracerTemplate: 'Tracer_Rifle' },
    ['05', '06', '07', '08'].map((n) =>
      el('Flare', { particles: `FX_MUZZLE_FLASH_RIFLE_${n}` }),
    ),
  ),
  el(
    'Sounds',
    null,
    el('Equip', { name: 'rifle_eqp' }),
    el('Unequip', { name: 'rifle_neqp' }),
    el('Reload', { name: 'rifle_reld' }),
    el('ReloadEmpty', { name: 'rifle_reldempt' }),
    el('Fire', { name: 'm4sup_fire' }),
    el('ShellDrop', { name: 'rifle_shell_drop' }),
    el('Empty', { name: 'gen_empty' }),
  ),
];

const renderObjectNode = (form) => {
  if (form.model3D?.name) {
    return el('RenderObject3D', {
      model: `data/${MODEL_DIR}/${form.model3D.name}`,
      attachSlot: 'prop_front_rifle',
      skipGOSSAO: 'true',
      diffuseTex: form.model3DTexture?.name
        ? `data/${MODEL_DIR}/${form.model3DTexture.name}`
        : undefined,
    });
  }
  if (form.renderObject3D?.model) {
    return el('RenderObject3D', {
      model: form.renderObject3D.model,
      attachSlot: form.renderObject3D.attachSlot,
      skipGOSSAO: 'true',
      diffuseTex: form.renderObject3D.diffuseTex,
    });
  }
  return null;
};

const firearm = {
  type: 'firearm',
  label: 'Firearm',
  pluralLabel: 'firearms',
  importTag: 'Firearm',
  requiresName: true,

  initial: {
    type: 'firearm',
    ...commonInitial,
    ...modifierInitial,
    inventoryBinding: 'PrimaryWeapon',
    category: '',
    animationSet: '', // defaults to the category
    bindToClasses: [],
    bindToAmmo: [],
    bindToScopes: [],
    params: [], // <Params> attributes as checklist pairs
    model3D: null, // uploaded .khm
    model3DTexture: null, // uploaded .dds
    renderObject3D: null, // { model, attachSlot, diffuseTex } from an imported firearm
    extraXml: '', // AttackTypes/MuzzleFlash/Sounds/etc. kept from an imported firearm
  },

  generate(form) {
    const bound = [
      ...(form.bindToClasses || []),
      ...(form.bindToAmmo || []),
      ...(form.bindToScopes || []),
    ];

    return render(
      el(
        'Equipment',
        null,
        bound.length > 0 &&
          el(
            'Bind',
            { eqp: form.name },
            bound.map((n) => el('to', { name: n })),
          ),
        el(
          'Firearm',
          itemAttrs(form, {
            category: form.category,
            animationSet: form.animationSet || form.category,
          }),
          renderObjectNode(form),
          modifierNodes(form),
          form.params?.length > 0 && el('Params', form.params),
          raw(form.extraXml) || DEFAULT_EXTRAS,
        ),
      ),
    );
  },

  outputPath: equipmentOutputPath,

  assets: (form) => [
    ...iconAssets(form),
    ...[form.model3D, form.model3DTexture]
      .filter(Boolean)
      .map((file) => ({ path: `${MODEL_DIR}/${file.name}`, file })),
  ],

  async fromXml(item, ctx) {
    const name = item.getAttribute('name');
    const scopeNames = new Set([
      ...Scopes,
      ...ctx.docs.flatMap((d) =>
        Array.from(d.getElementsByTagName('Scope')).map((s) =>
          s.getAttribute('name'),
        ),
      ),
    ]);
    const bound = boundFrom(ctx.binds, name);
    const isClass = (n) => CLASS_NAMES.includes(n);
    const render3D = child(item, 'RenderObject3D');

    return {
      ...commonFromXml(item),
      ...modifiersFromXml(item),
      category: attr(item, 'category'),
      animationSet: attr(item, 'animationSet'),
      params: attrList(child(item, 'Params')),
      bindToClasses: bound.filter(isClass),
      bindToScopes: bound.filter((n) => !isClass(n) && scopeNames.has(n)),
      bindToAmmo: bound.filter((n) => !isClass(n) && !scopeNames.has(n)),
      renderObject3D: render3D
        ? {
            model: attr(render3D, 'model'),
            attachSlot: attr(render3D, 'attachSlot'),
            diffuseTex: attr(render3D, 'diffuseTex'),
          }
        : null,
      extraXml: unknownChildrenXml(item, KNOWN_CHILDREN),
      ...(ctx.loadFile && render3D
        ? {
            model3D: await ctx.loadFile(attr(render3D, 'model')),
            model3DTexture: await ctx.loadFile(attr(render3D, 'diffuseTex')),
          }
        : {}),
      ...(await iconFilesFromXml(item, ctx)),
    };
  },
};

export default firearm;
