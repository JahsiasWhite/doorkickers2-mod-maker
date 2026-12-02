import * as THREE from 'three';

/**
 * Helper (attachment point) names the game's weapon models use, from a scan
 * of the 131 .khm files in data/models/weapons (game v1.11). Descriptions are
 * inferred from the names and where they appear.
 */
export const HELPER_PRESETS = [
  {
    name: 'muzzle',
    description:
      'Where shots and the muzzle flash come from. Every gun has one.',
  },
  {
    name: 'IKHandL',
    description: "Where the trooper's left hand grips the weapon.",
  },
  {
    name: 'optics_socket',
    description: 'Where rifle scopes and sights mount.',
  },
  {
    name: 'silencer_socket',
    description: 'Where a suppressor attaches.',
  },
  {
    name: 'underbarrel',
    description: 'Where an underbarrel attachment goes.',
  },
  {
    name: 'optics_socket_pistol',
    description: 'Where pistol sights mount.',
  },
  {
    name: 'muzzle_sup',
    description: 'Muzzle point on a suppressor model (attachments only).',
  },
  {
    name: 'nvg_scope',
    description: 'Used on night vision and scope attachment models.',
  },
];

export const PRESET_NAMES = HELPER_PRESETS.map((p) => p.name);

/**
 * The rotation the game's models give each helper (row-major 3x3), taken
 * from the most common one per name (e.g. 78 of 96 muzzles). Attachments
 * like scopes and suppressors line up with this frame.
 */
const SOCKET_ROTATION = [0, 0, -1, 0, 1, 0, 1, 0, 0];
export const HELPER_ROTATIONS = {
  muzzle: SOCKET_ROTATION,
  optics_socket: SOCKET_ROTATION,
  silencer_socket: SOCKET_ROTATION,
  underbarrel: SOCKET_ROTATION,
  optics_socket_pistol: SOCKET_ROTATION,
  muzzle_sup: SOCKET_ROTATION,
  IKHandL: [1, 0, 0, 0, -1, 0, 0, 0, -1],
};

// Rotation for a helper name; unknown names get no rotation
export const helperRotation = (name) =>
  HELPER_ROTATIONS[name] || [1, 0, 0, 0, 1, 0, 0, 0, 1];

/**
 * Game weapon models by kind ("rifle" includes LMGs and DMRs):
 *   helpers  - how many models of the kind have each helper
 *   length   - typical length in meters (median), and the range
 *   rearX    - where the rear end sits, as a fraction of the length
 *              (the origin is near the grip, not the middle)
 * All weapons point the muzzle along +X with +Y up.
 */
export const WEAPON_KINDS = {
  rifle: {
    label: 'Rifle / LMG / DMR',
    models: 64,
    length: 0.89,
    lengthRange: [0.3, 1.29],
    rearX: -0.29,
    helpers: {
      muzzle: 64,
      optics_socket: 53,
      IKHandL: 41,
      silencer_socket: 41,
      underbarrel: 8,
    },
  },
  pistol: {
    label: 'Pistol',
    models: 18,
    length: 0.22,
    lengthRange: [0.17, 0.44],
    rearX: -0.06,
    helpers: { muzzle: 18, optics_socket_pistol: 8, silencer_socket: 6 },
  },
  shotgun: {
    label: 'Shotgun',
    models: 5,
    length: 0.82,
    lengthRange: [0.5, 1.16],
    rearX: -0.22,
    helpers: { muzzle: 5, optics_socket: 2 },
  },
  launcher: {
    label: 'Launcher',
    models: 5,
    length: 0.78,
    lengthRange: [0.76, 1.02],
    rearX: -0.5,
    helpers: { muzzle: 5 },
  },
};

// The weapon kind for a firearm's category in the game's XML, or null
// (e.g. melee). Faction variants like "opforrifle" or "uslmg" count too.
export const kindForCategory = (category = '') => {
  const c = category.toLowerCase();
  if (c.endsWith('pistol')) return 'pistol';
  if (c.endsWith('shotgun')) return 'shotgun';
  if (c === 'rpg' || c.endsWith('launcher')) return 'launcher';
  if (/(rifle|lmg|dmr|smg)$/.test(c)) return 'rifle';
  return null;
};

// A stable color for each helper name
export const helperColor = (name) => {
  const hash = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return new THREE.Color(`hsl(${(hash * 37) % 360}, 100%, 50%)`);
};

// Frees an object's GPU memory (and its children's)
export const disposeObject = (obj) =>
  obj.traverse((child) => {
    child.geometry?.dispose();
    [].concat(child.material || []).forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
  });
