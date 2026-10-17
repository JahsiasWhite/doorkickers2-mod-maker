import { el, raw, render } from '../xml/builder.js';
import {
  attr,
  attrList,
  child,
  children,
  unknownChildrenXml,
} from '../xml/read.js';
import Classes from '../constants/Classes.js';
import Scopes from '../constants/Scopes.js';
import gameData from '../constants/gameData.json';
import {
  commonFromXml,
  commonInitial,
  equipmentOutputPath,
  iconAssets,
  iconFilesFromXml,
  boundFrom,
  itemAttrs,
  localizationFile,
  localized,
  modifierInitial,
  modifierNodes,
  modifiersFromXml,
  resolveText,
  safeFileName,
} from './equipmentShared.js';

const MODEL_DIR = 'models/weapons';
const CLASS_NAMES = Classes.flatMap((c) => [c.label, ...c.subclasses]);
const BUILT_IN_ATTACK_TYPES = new Set(gameData.attackTypes.map((a) => a.name));

// Sound slots in the order the game's files list them
export const SOUND_SLOTS = [
  'Equip',
  'Unequip',
  'Reload',
  'ReloadEmpty',
  'Fire',
  'ShellDrop',
  'Empty',
];

// <Params> text fields that show up in the weapon's info panel
const TEXT_PARAMS = {
  caliberInfoText: 'caliber',
  operationInfoText: 'operation',
};

// Children the form edits directly; anything else is kept as raw XML
const KNOWN_CHILDREN = [
  'MobilityModifiers',
  'ConcealmentModifier',
  'RenderObject3D',
  'ModifiableParams',
  'Params',
  'AttackTypes',
  'MuzzleFlash',
  'Sounds',
];

export const defaultModelSlot = (inventoryBinding) =>
  inventoryBinding === 'SecondaryWeapon' ? 'prop_sidearm' : 'prop_front_rifle';

const renderObjectNode = (form) => {
  if (form.model3D?.name) {
    return el('RenderObject3D', {
      model: `data/${MODEL_DIR}/${form.model3D.name}`,
      attachSlot:
        form.modelAttachSlot || defaultModelSlot(form.inventoryBinding),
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

const paramsNode = (form) => {
  if (!form.params?.length) return null;
  return el(
    'Params',
    form.params.map((p) =>
      TEXT_PARAMS[p.label]
        ? {
            label: p.label,
            value: localized(form, p.value, TEXT_PARAMS[p.label]),
          }
        : p,
    ),
  );
};

const attackTypesNode = (form) =>
  form.attackTypes?.length > 0 &&
  el(
    'AttackTypes',
    null,
    form.attackTypes
      .filter((at) => at.name)
      .map((at) =>
        el('AttackType', {
          name: at.name,
          rangeMeters: at.rangeMeters,
          disabled: at.disabled ? 'true' : undefined,
        }),
      ),
  );

const muzzleFlashNode = ({ muzzleFlash: flash }) =>
  flash &&
  (flash.lightTemplate || flash.tracerTemplate || flash.flares?.length > 0) &&
  el(
    'MuzzleFlash',
    {
      lightTemplate: flash.lightTemplate,
      tracerTemplate: flash.tracerTemplate,
    },
    (flash.flares || [])
      .filter(Boolean)
      .map((particles) => el('Flare', { particles })),
  );

const soundsNode = ({ sounds }) => {
  const slots = [
    ...SOUND_SLOTS,
    ...Object.keys(sounds || {}).filter((s) => !SOUND_SLOTS.includes(s)),
  ].filter((slot) => sounds?.[slot]);
  return (
    slots.length > 0 &&
    el(
      'Sounds',
      null,
      slots.map((slot) => el(slot, { name: sounds[slot] })),
    )
  );
};

// New attack types the mod defines, in their own <FirearmAttackTypes> file
const customAttackTypesFile = (form) => {
  const custom = (form.customAttackTypes || []).filter((at) => at.name);
  if (custom.length === 0) return null;
  return {
    path: `equipment/firearm_${safeFileName(form.name)}_attacktypes.xml`,
    content: render(
      el(
        'FirearmAttackTypes',
        null,
        custom.map((at) =>
          el(
            'AttackType',
            { name: at.name },
            el('ModifiableParams', at.params),
          ),
        ),
      ),
    ),
  };
};

const firearm = {
  type: 'firearm',
  label: 'Firearm',
  pluralLabel: 'firearms',
  importTag: 'Firearm',
  requiresName: true,
  workshopTag: 'Equipment',

  initial: {
    type: 'firearm',
    ...commonInitial,
    ...modifierInitial,
    inventoryBinding: 'PrimaryWeapon',
    category: 'rifle',
    animationSet: '', // defaults to the category
    bindToClasses: [],
    bindToAmmo: [],
    bindToScopes: [],
    params: [], // <Params> attributes as checklist pairs
    // [{ name, rangeMeters, disabled }] - which attack type to use up to each range
    attackTypes: [
      { name: 'Rangers_URGICarbineAutoFire', rangeMeters: '6', disabled: true },
      { name: 'Rangers_RapidFire', rangeMeters: '7' },
      { name: 'Rangers_UnregBurstFire', rangeMeters: '7', disabled: true },
      { name: 'Rangers_UnregBurstFireMed', rangeMeters: '17', disabled: true },
      { name: 'Rangers_URGIRapidFireMed', rangeMeters: '20' },
      { name: 'Rangers_URGICarbineAimedFire', rangeMeters: '40' },
      { name: 'Rangers_CarbineAimedFireXX', rangeMeters: '9999' },
    ],
    // [{ name, params: [{ label, value }] }] - attack types this mod adds
    customAttackTypes: [],
    muzzleFlash: {
      lightTemplate: 'ShotLightSmall',
      tracerTemplate: 'Tracer_Rifle',
      flares: [
        'FX_MUZZLE_FLASH_RIFLE_05',
        'FX_MUZZLE_FLASH_RIFLE_06',
        'FX_MUZZLE_FLASH_RIFLE_07',
        'FX_MUZZLE_FLASH_RIFLE_08',
      ],
    },
    sounds: {
      Equip: 'rifle_eqp',
      Unequip: 'rifle_neqp',
      Reload: 'rifle_reld',
      ReloadEmpty: 'rifle_reldempt',
      Fire: 'm4sup_fire',
      ShellDrop: 'rifle_shell_drop',
      Empty: 'gen_empty',
    },
    model3D: null, // uploaded .khm
    model3DTexture: null, // uploaded .dds
    modelAttachSlot: '', // for an uploaded model; defaults by inventory slot
    renderObject3D: null, // { model, attachSlot, diffuseTex } from an imported firearm
    extraXml: '', // other sections kept from an imported firearm (e.g. AttackTypesBlindfire)
    // stats of the firearm this was imported from, to show what changed
    baseline: null, // { name, modifiableParams, mobilityModifiers, params }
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
          paramsNode(form),
          attackTypesNode(form),
          muzzleFlashNode(form),
          soundsNode(form),
          raw(form.extraXml),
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

  extraFiles: (form) =>
    [
      customAttackTypesFile(form),
      localizationFile(form, [
        [form.tooltip, 'name'],
        [form.description, 'desc'],
        ...(form.params || [])
          .filter((p) => TEXT_PARAMS[p.label])
          .map((p) => [p.value, TEXT_PARAMS[p.label]]),
      ]),
    ].filter(Boolean),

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
    const flash = child(item, 'MuzzleFlash');

    const attackTypes = children(child(item, 'AttackTypes'), 'AttackType').map(
      (at) => ({
        name: attr(at, 'name'),
        rangeMeters: attr(at, 'rangeMeters'),
        ...(attr(at, 'disabled') === 'true' ? { disabled: true } : {}),
      }),
    );

    // Attack types this firearm uses that the upload defines and the game doesn't
    const used = new Set(attackTypes.map((at) => at.name));
    const customAttackTypes = ctx.docs
      .flatMap((d) => Array.from(d.getElementsByTagName('FirearmAttackTypes')))
      .flatMap((group) => children(group, 'AttackType'))
      .filter((at) => {
        const atName = at.getAttribute('name');
        return used.has(atName) && !BUILT_IN_ATTACK_TYPES.has(atName);
      })
      .map((at) => ({
        name: at.getAttribute('name'),
        params: attrList(child(at, 'ModifiableParams')),
      }));

    const modifiers = modifiersFromXml(item);
    const params = attrList(child(item, 'Params'));

    return {
      ...commonFromXml(item, ctx),
      ...modifiers,
      baseline: {
        name,
        modifiableParams: modifiers.modifiableParams,
        mobilityModifiers: modifiers.mobilityModifiers,
        params,
      },
      category: attr(item, 'category'),
      animationSet: attr(item, 'animationSet'),
      params: params.map((p) =>
        TEXT_PARAMS[p.label]
          ? { ...p, value: resolveText(p.value, ctx.strings) }
          : p,
      ),
      bindToClasses: bound.filter(isClass),
      bindToScopes: bound.filter((n) => !isClass(n) && scopeNames.has(n)),
      bindToAmmo: bound.filter((n) => !isClass(n) && !scopeNames.has(n)),
      attackTypes,
      customAttackTypes,
      muzzleFlash: flash
        ? {
            lightTemplate: attr(flash, 'lightTemplate'),
            tracerTemplate: attr(flash, 'tracerTemplate'),
            flares: children(flash, 'Flare').map((f) => attr(f, 'particles')),
          }
        : { lightTemplate: '', tracerTemplate: '', flares: [] },
      sounds: Object.fromEntries(
        children(child(item, 'Sounds')).map((s) => [
          s.tagName,
          attr(s, 'name'),
        ]),
      ),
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
            modelAttachSlot: attr(render3D, 'attachSlot'),
          }
        : {}),
      ...(await iconFilesFromXml(item, ctx)),
    };
  },
};

export default firearm;
