import { WEAPON_KINDS, kindForCategory } from './helperPresets.js';

describe('weapon kind for a game category', () => {
  it('groups every firearm category the game uses', () => {
    const expected = {
      rifle: 'rifle',
      usrifle: 'rifle',
      opforrifle: 'rifle',
      militiarifle: 'rifle',
      dmr: 'rifle',
      opfordmr: 'rifle',
      lmg: 'rifle',
      uslmg: 'rifle',
      opforlmg: 'rifle',
      pistol: 'pistol',
      militiapistol: 'pistol',
      shotgun: 'shotgun',
      rpg: 'launcher',
    };
    Object.entries(expected).forEach(([category, kind]) => {
      expect(kindForCategory(category)).toBe(kind);
      expect(WEAPON_KINDS[kind]).toBeDefined();
    });
  });

  it('leaves out melee and unknown categories', () => {
    expect(kindForCategory('melee')).toBeNull();
    expect(kindForCategory('')).toBeNull();
    expect(kindForCategory(undefined)).toBeNull();
  });
});
