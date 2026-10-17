import { comment, el, render } from '../xml/builder.js';
import { attr, child } from '../xml/read.js';
import {
  displayTextFiles,
  bindToFirearms,
  commonFromXml,
  commonInitial,
  equipmentOutputPath,
  firearmsBoundTo,
  iconAssets,
  iconFilesFromXml,
  itemAttrs,
} from './equipmentShared.js';

// Each of these is a <Tag start end startDist endDist/> range inside <Params>
const RANGES = [
  {
    tag: 'Damage',
    prefix: 'dmg',
    note: 'the damage value is linearly interpolated in the given range, between min/max damage',
  },
  {
    tag: 'CriticalChancePercent',
    prefix: 'critChance',
    note: 'base value, can be modified by AttackType/Abilities/Doctrine/etc.',
  },
  {
    tag: 'ArmorPenetration',
    prefix: 'armorPen',
    note: 'i.e. divides distance range in (end - start) discrete intervals for AP',
  },
];

const RANGE_FIELDS = [
  ['Start', 'start'],
  ['End', 'end'],
  ['StartDist', 'startDist'],
  ['EndDist', 'endDist'],
];

// Older drafts stored this as a checklist array
export const isSilenced = (value) =>
  Array.isArray(value) ? value.length > 0 : Boolean(value);

const ammo = {
  type: 'ammo',
  label: 'Ammo',
  pluralLabel: 'ammo',
  importTag: 'Ammo',
  requiresName: true,
  workshopTag: 'Equipment',

  initial: {
    type: 'ammo',
    ...commonInitial,
    bindTo: [], // firearms that can use it
    rps: 12,
    soundRadius: 60,
    impactForce: 3.0,
    silenced: false,
    dmgStart: 40,
    dmgEnd: 30,
    dmgStartDist: 0,
    dmgEndDist: 50,
    critChanceStart: 45,
    critChanceEnd: 20,
    critChanceStartDist: 0,
    critChanceEndDist: 50,
    armorPenStart: 30,
    armorPenEnd: 30,
    armorPenStartDist: 0,
    armorPenEndDist: 100,
  },

  generate(form) {
    const ranges = RANGES.flatMap(({ tag, prefix, note }) => [
      comment(note),
      el(
        tag,
        Object.fromEntries(
          RANGE_FIELDS.map(([suffix, xmlName]) => [
            xmlName,
            form[prefix + suffix],
          ]),
        ),
      ),
    ]);

    return render(
      el(
        'Equipment',
        null,
        bindToFirearms(form.name, form.bindTo),
        el(
          'Ammo',
          itemAttrs(form),
          comment('defines base ROF and sound of weapon'),
          el(
            'Params',
            {
              roundsPerSecond: form.rps,
              audibleSoundRadius: form.soundRadius,
              physicsImpactForce: form.impactForce,
              silenced: isSilenced(form.silenced) ? 1 : undefined,
            },
            ranges,
          ),
        ),
      ),
    );
  },

  outputPath: equipmentOutputPath,
  assets: iconAssets,
  extraFiles: displayTextFiles,

  async fromXml(item, ctx) {
    const params = child(item, 'Params');
    const values = {};
    RANGES.forEach(({ tag, prefix }) => {
      const range = child(params, tag);
      RANGE_FIELDS.forEach(([suffix, xmlName]) => {
        values[prefix + suffix] = attr(range, xmlName);
      });
    });

    return {
      ...commonFromXml(item, ctx),
      bindTo: firearmsBoundTo(ctx.binds, item.getAttribute('name')),
      rps: attr(params, 'roundsPerSecond'),
      soundRadius: attr(params, 'audibleSoundRadius'),
      impactForce: attr(params, 'physicsImpactForce'),
      silenced: attr(params, 'silenced') === '1',
      ...values,
      ...(await iconFilesFromXml(item, ctx)),
    };
  },
};

export default ammo;
