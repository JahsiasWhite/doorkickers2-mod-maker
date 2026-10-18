import armor from './armor.js';
import ammo from './ammo.js';
import scope from './scope.js';
import firearm from './firearm.js';
import { humanParams, soundRanges, xpTables } from './gameSettings.js';
import { textures, soundtrack } from './media.js';
import squad from './squad.js';

/**
 * Every kind of thing the mod maker can produce. Each mod type defines:
 *   type, label     - id stored in form.type, and display name
 *   initial         - the form's starting values (its data model)
 *   generate(form)  - the XML file contents
 *   outputPath(form)- where that XML goes inside the mod zip
 *   assets(form)    - uploaded files to include: [{ path, file }]
 *   extraFiles(form)- optional: more generated files, e.g. localization
 *                     strings: [{ path, content }]
 *   requiresName    - item must be named before export
 *   validate(form)  - optional: { errors: [], warnings: [] } of messages
 *   workshopTag     - optional: Steam Workshop tag for mods containing it
 *   globalIds(form) - optional: IDs that must not repeat anywhere in the mod
 *   prepareCopy(form) - optional: adjust a duplicated item (after " copy" is added)
 *   importTag, pluralLabel, fromXml(element, ctx)
 *                   - optional: load an item from mod/game XML into the form
 */
export const MOD_TYPES = {
  armor,
  ammo,
  scope,
  firearm,
  humanParams,
  soundRanges,
  xpTables,
  textures,
  soundtrack,
  squad,
};

// Every generated file for one item: its XML plus any extra files
export const generatedFiles = (form) => {
  const modType = getModType(form.type);
  return [
    { path: modType.outputPath(form), content: modType.generate(form) },
    ...(modType.extraFiles ? modType.extraFiles(form) : []),
  ];
};

export const getModType = (type) => {
  const modType = MOD_TYPES[type];
  if (!modType) throw new Error(`Unknown mod type: ${type}`);
  return modType;
};
