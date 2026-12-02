import React from 'react';

import Ammo from './EquipmentMenu/Ammo.jsx';
import Armor from './EquipmentMenu/Armor.jsx';
import Firearm from './EquipmentMenu/Firearm.jsx';
import Scopes from './EquipmentMenu/Scopes.jsx';
import HumanParams from './GameSettingsMenu/HumanParams.jsx';
import SoundRanges from './GameSettingsMenu/SoundRanges.jsx';
import XPTables from './GameSettingsMenu/XPTables.jsx';
import Textures from './TextureMenu/Textures.jsx';
import Soundtrack from './SoundMenu/Soundtrack.jsx';
import SquadCreator from './SquadMenu/SquadCreator.jsx';
import HowToUseMods from './HowToUseMods.jsx';

// Lazy load the KHMConverter component to avoid downloading THREE.js until needed
const KHMConverter = React.lazy(() => import('./KHMConverter/KHMConverter.jsx'));

/**
 * Every page in the app. A section either has its own `Component`, or a list
 * of `items` shown as a menu at /<section> with each item at /<section>/<item>.
 * Items (or sections) with a mod `type` are editors: /<section>/<item> starts a new one and
 * /<section>/<item>/<itemId> edits that item in the open mod.
 */
const SECTIONS = [
  {
    path: 'equipment',
    title: 'Create New Equipment',
    icon: '/MenuIcons/equipment.svg',
    description:
      'Add new weapons, scopes, or items to the game. Customize their attributes and appearance.',
    items: [
      {
        path: 'ammo',
        type: 'ammo',
        title: 'Ammo',
        icon: '/MenuIcons/ammo.svg',
        Component: Ammo,
      },
      {
        path: 'armor',
        type: 'armor',
        title: 'Armor',
        icon: '/MenuIcons/shield.svg',
        Component: Armor,
      },
      {
        path: 'firearm',
        type: 'firearm',
        title: 'Firearm',
        icon: '/MenuIcons/gun.svg',
        Component: Firearm,
      },
      {
        path: 'scope',
        type: 'scope',
        title: 'Scope',
        icon: '/MenuIcons/scope.svg',
        Component: Scopes,
      },
    ],
  },
  {
    path: 'squad',
    type: 'squad',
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
      {
        path: 'human-params',
        type: 'humanParams',
        title: 'Human Parameters',
        icon: '/MenuIcons/human_params.svg',
        Component: HumanParams,
      },
      {
        path: 'sound-ranges',
        type: 'soundRanges',
        title: 'Sound Ranges',
        icon: '/MenuIcons/sound.svg',
        Component: SoundRanges,
      },
      {
        path: 'xp-tables',
        type: 'xpTables',
        title: 'XP Tables',
        icon: '/MenuIcons/graph.svg',
        Component: XPTables,
      },
    ],
  },
  {
    path: 'textures',
    title: 'Edit Textures',
    icon: '/MenuIcons/wall.svg',
    description: 'Add new main menu backgrounds.',
    items: [
      {
        path: 'main-menu-background',
        type: 'textures',
        title: 'Main Menu Background',
        icon: '/MenuIcons/bg_image.svg',
        Component: Textures,
      },
    ],
  },
  {
    path: 'audio',
    title: 'Edit Audio',
    icon: '/MenuIcons/sound.svg',
    description: 'Replace the main menu, mission, win and lose music.',
    items: [
      {
        path: 'music',
        type: 'soundtrack',
        title: 'Music',
        icon: '/MenuIcons/sound.svg',
        Component: Soundtrack,
      },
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

// Editor URL for a mod type, optionally for an existing item
export const editorPath = (type, itemId) => {
  for (const section of SECTIONS) {
    if (section.type === type) {
      return itemId ? `/${section.path}/${itemId}` : `/${section.path}`;
    }
    const item = section.items?.find((i) => i.type === type);
    if (item) {
      const base = `/${section.path}/${item.path}`;
      return itemId ? `${base}/${itemId}` : base;
    }
  }
  return '/';
};

export default SECTIONS;
