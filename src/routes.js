import React from 'react';

import Ammo from './EquipmentMenu/Ammo.js';
import Armor from './EquipmentMenu/Armor.js';
import Firearm from './EquipmentMenu/Firearm.js';
import Scopes from './EquipmentMenu/Scopes.js';
import HumanParams from './GameSettingsMenu/HumanParams.js';
import SoundRanges from './GameSettingsMenu/SoundRanges.js';
import XPTables from './GameSettingsMenu/XPTables.js';
import Textures from './TextureMenu/Textures.js';
import Soundtrack from './SoundMenu/Soundtrack.js';
import SquadCreator from './SquadMenu/SquadCreator.js';
import HowToUseMods from './HowToUseMods.js';

// Lazy load the KHMConverter component to avoid downloading THREE.js until needed
const KHMConverter = React.lazy(() => import('./KHMConverter/KHMConverter.js'));

/**
 * Every page in the app. A section either has its own `Component`, or a list
 * of `items` shown as a menu at /<section> with each item at /<section>/<item>.
 */
const SECTIONS = [
  {
    path: 'equipment',
    title: 'Create New Equipment',
    icon: '/MenuIcons/equipment.svg',
    description:
      'Add new weapons, scopes, or items to the game. Customize their attributes and appearance.',
    items: [
      { path: 'ammo', title: 'Ammo', icon: '/MenuIcons/ammo.svg', Component: Ammo },
      { path: 'armor', title: 'Armor', icon: '/MenuIcons/shield.svg', Component: Armor },
      { path: 'firearm', title: 'Firearm - WIP', icon: '/MenuIcons/gun.svg', Component: Firearm },
      { path: 'scope', title: 'Scope', icon: '/MenuIcons/scope.svg', Component: Scopes },
    ],
  },
  {
    path: 'squad',
    title: 'Create New Squad',
    icon: '/MenuIcons/shield.svg',
    description:
      'Create an entirely new squad with custom classes, equipment, portraits, and deploy UI.',
    Component: SquadCreator,
  },
  {
    path: 'settings',
    title: 'Edit Game Settings',
    icon: '/MenuIcons/gear.svg',
    description: 'Update human parameters, sound ranges, or xp tables.',
    items: [
      { path: 'human-params', title: 'Human Parameters', icon: '/MenuIcons/human_params.svg', Component: HumanParams },
      { path: 'sound-ranges', title: 'Sound Ranges', icon: '/MenuIcons/sound.svg', Component: SoundRanges },
      { path: 'xp-tables', title: 'XP Tables', icon: '/MenuIcons/graph.svg', Component: XPTables },
    ],
  },
  {
    path: 'textures',
    title: 'Edit Textures',
    icon: '/MenuIcons/wall.svg',
    description: 'Add new main menu backgrounds.',
    items: [
      { path: 'main-menu-background', title: 'Main Menu Background', icon: '/MenuIcons/bg_image.svg', Component: Textures },
    ],
  },
  {
    path: 'audio',
    title: 'Edit Audio',
    icon: '/MenuIcons/sound.svg',
    description: 'Replace the main menu, mission, win and lose music.',
    items: [
      { path: 'music', title: 'Music', icon: '/MenuIcons/sound.svg', Component: Soundtrack },
    ],
  },
  {
    path: 'khm-converter',
    title: 'KHM Converter - WIP',
    icon: '/MenuIcons/convert.svg',
    description: "View the game's .khm 3D models and convert them.",
    Component: KHMConverter,
  },
  {
    path: 'how-to',
    title: 'How To Use',
    icon: '/MenuIcons/question.svg',
    description: 'Install and test the mods you make.',
    Component: HowToUseMods,
  },
];

export default SECTIONS;
