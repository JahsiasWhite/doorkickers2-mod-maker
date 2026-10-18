import { el, render } from '../xml/builder.js';
import { attr, child, children } from '../xml/read.js';
import {
  displayTextFiles,
  bindFromItem,
  boundFrom,
  commonFromXml,
  commonInitial,
  equipmentOutputPath,
  iconAssets,
  iconFilesFromXml,
  itemAttrs,
  modifierInitial,
  modifierNodes,
  modifiersFromXml,
  paramModifierNodes,
} from './equipmentShared.js';

// The game identifies each protection arc by its degrees
const ARC_TYPES = { 90: 'Front', 270: 'Back', 360: 'Side' };

const armor = {
  type: 'armor',
  label: 'Armor',
  pluralLabel: 'armor',
  importTag: 'Armor',
  requiresName: true,
  workshopTag: 'Equipment',

  initial: {
    type: 'armor',
    ...commonInitial,
    ...modifierInitial,
    inventoryBinding: 'Armor',
    bindTo: [], // classes that can equip it
    // [{ type, degrees, coveragePercent, piercingProtectionLevel }], one per arc
    protectionArc: Object.entries(ARC_TYPES).map(([degrees, type]) => ({
      type,
      degrees: Number(degrees),
      coveragePercent: 0,
      piercingProtectionLevel: 0,
    })),
  },

  generate(form) {
    const arcs = (form.protectionArc || []).map((arc) =>
      el('ProtectionArc', {
        degrees: arc.degrees,
        coveragePercent: arc.coveragePercent,
        piercingProtectionLevel: arc.piercingProtectionLevel,
      }),
    );
    const paramChildren = [...paramModifierNodes(form), ...arcs].filter(
      Boolean,
    );

    return render(
      el(
        'Equipment',
        null,
        bindFromItem(form.name, form.bindTo),
        el(
          'Armor',
          itemAttrs(form),
          modifierNodes(form),
          paramChildren.length > 0 && el('Params', null, paramChildren),
        ),
      ),
    );
  },

  outputPath: equipmentOutputPath,
  assets: iconAssets,
  extraFiles: displayTextFiles,

  async fromXml(item, ctx) {
    const arcs = children(child(item, 'Params'), 'ProtectionArc').map((arc) => {
      const degrees = arc.getAttribute('degrees');
      return {
        type: ARC_TYPES[degrees] || degrees,
        degrees,
        coveragePercent: attr(arc, 'coveragePercent', 0),
        piercingProtectionLevel: attr(arc, 'piercingProtectionLevel', 0),
      };
    });

    return {
      ...commonFromXml(item, ctx),
      ...modifiersFromXml(item),
      protectionArc: arcs,
      bindTo: boundFrom(ctx.binds, item.getAttribute('name')),
      ...(await iconFilesFromXml(item, ctx)),
    };
  },
};

export default armor;
