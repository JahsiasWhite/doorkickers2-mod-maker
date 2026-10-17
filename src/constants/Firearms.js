import gameData from './gameData.json';

// Built-in firearm names, grouped by the game file they come from.
// Regenerate gameData.json with tools/extractGameData.js after game updates.
const inGroup = (group) =>
  gameData.firearms.filter((f) => f.group === group).map((f) => f.name);

export const FirearmsCIA = inGroup('CIA');
export const FirearmsEnemy = inGroup('Enemy');
export const FirearmsNWS = inGroup('NWS');
export const FirearmsPistols = inGroup('Pistols');
export const FirearmsRifles = inGroup('Rifles');
export const FirearmsOther = inGroup('Other');

export const ALL_FIREARMS = gameData.firearms.map((f) => f.name);
