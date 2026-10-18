import { EMPTY, comment, el, raw, render } from '../xml/builder.js';
import { attr, child, children, unknownChildrenXml } from '../xml/read.js';
import gameData from '../constants/gameData.json';

const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * A new playable unit (squad), following the game's official template mod
 * (mods/template_new_squad_with_custom_deploy_ui). It writes six files:
 *   units/<prefix>_unit.xml             - the unit and its classes
 *   entities/<prefix>_humans.xml        - one trooper template per class
 *   equipment/<prefix>_binds.xml        - what the unit can equip
 *   gui/<prefix>_deploy.xml             - the deploy screen layout
 *   units/<prefix>_human_identities.xml - portraits
 *   localization/<prefix>_squadname_pool.txt - random squad names
 */

// Whole equipment groups a unit can be given access to at once
export const EQUIPMENT_CATEGORIES = [
  'Firearm',
  'Grenade',
  'Explosives',
  'Armor',
  'Helmet',
  'HelmetNVG',
];

const BUILT_IN_UNITS = gameData.units.map((u) => u.name);
const BUILT_IN_CLASSES = new Set([
  ...gameData.units.flatMap((u) => u.classes),
  ...gameData.trooperClasses.map((t) => t.class),
]);

// The CIA agent ranks, as used by the template
const TROOPER_RANKS = [
  0, 700, 2300, 5600, 11800, 22400, 38400, 60200, 86400, 126400,
];
const SQUAD_RANKS = [
  0, 4000, 9000, 14980, 21920, 29800, 38600, 48310, 58900, 70360, 82680, 95820,
  109790, 124550, 140100, 156420,
];

export const unitPrefix = (form) =>
  String(form.name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'squad';

/* ---------- Classes ---------- */

const CLASS_FIELDS = [
  'renderObjects',
  'health',
  'voicePack',
  'fovDegrees',
  'fovDistance',
  'suppressionRecovery',
  'moveSpeedMin',
  'moveSpeedDefault',
  'moveSpeedMax',
  'turnSpeedMin',
  'turnSpeedDefault',
  'turnSpeedMax',
  'defaultEquipment',
  'entityExtraXml',
  'humanExtraXml',
];

export const presetLabel = (preset) => `${preset.unit} ${preset.class}`;

// Copies a game class's look, stats, abilities and gear into a class
export const applyPreset = (cls, preset) => ({
  ...cls,
  ...Object.fromEntries(CLASS_FIELDS.map((f) => [f, preset[f]])),
  renderObjects: preset.renderObjects.map((r) => ({ ...r })),
  defaultEquipment: [...preset.defaultEquipment],
  basedOn: presetLabel(preset),
});

const DEFAULT_PRESET =
  gameData.trooperClasses.find(
    (t) => t.unit === 'Rangers' && t.class === 'Assault',
  ) || gameData.trooperClasses[0];

export const createClass = () =>
  applyPreset(
    {
      id: newId(),
      name: '',
      nameUI: '',
      description: '',
      numSlots: 4,
      supply: 100,
      iconTex: 'data/textures/gui/deploy/class_icon_assaulter.dds',
      upgrades: 'BH_Defence1, BH_Offence1, BH_Defence2, BH_Offence2',
      maxUpgradeable: 2,
    },
    DEFAULT_PRESET,
  );

/* ---------- Files ---------- */

const flagPath = (form) =>
  form.flagTexture
    ? `data/textures/${unitPrefix(form)}_squad_bg.dds`
    : form.flagTex || gameData.flagTextures[0];

const unitXml = (form) =>
  render(
    el(
      'Units',
      null,
      el(
        'Unit',
        {
          name: form.name,
          nameUI: form.nameUI || form.name,
          description: form.description,
          flagTex: flagPath(form),
          flagColor: form.flagColor,
          rndNameEntry: `@#squadname${unitPrefix(form)}`,
          voicepack: form.voicepack,
          incapacitationChance: form.incapacitationChance,
          incapacitationChanceCrit: form.incapacitationChanceCrit,
        },
        el(
          'Classes',
          null,
          form.classes.map((cls) =>
            el('Class', {
              name: cls.name,
              nameUI: cls.nameUI,
              description: cls.description,
              numSlots: cls.numSlots,
              supply: cls.supply,
              iconTex: cls.iconTex,
              upgrades: cls.upgrades,
              maxUpgradeable: cls.maxUpgradeable,
            }),
          ),
        ),
        el(
          'TrooperRanks',
          null,
          TROOPER_RANKS.map((xp, i) =>
            el('Rank', {
              name: `@agent_rank_${i}`,
              xpNeeded: xp,
              badgeTex: `data/textures/gui/customization/cia_rank_${String(i + 1).padStart(2, '0')}.dds`,
            }),
          ),
        ),
        el(
          'Ranks',
          null,
          SQUAD_RANKS.map((xp) =>
            el('Rank', { xpNeeded: xp, badgeTex: EMPTY }),
          ),
        ),
      ),
    ),
  );

const renderObjectNode = ({ specular, ...attrs }) =>
  el('RenderObject3D', attrs, specular && el('Specular', specular));

const humansXml = (form) =>
  render(
    el(
      'Entities',
      null,
      form.classes.map((cls) =>
        el(
          'Entity',
          {
            name: `${cls.name}TemplateHuman`,
            type: 'Human',
            editorAutoHeight: 'false',
          },
          (cls.renderObjects || []).map(renderObjectNode),
          raw(cls.entityExtraXml),
          el('Breakable', {
            template: 'GenericTrooperGibs',
            breakOnDamage: 'explosive',
            deleteOnDeath: 'false',
          }),
          el('PhysicalParams', { health: cls.health }),
          el(
            'Human',
            { type: 'GoodGuy', unit: form.name, class: cls.name },
            comment('default ID, only visible in editor'),
            el('Id', {
              name: `${cls.name}TemplateHuman`,
              portrait: 'data/textures/portraits/ranger2.dds',
              gender: 0,
              voicePack: cls.voicePack,
            }),
            el('FOV', {
              degrees: cls.fovDegrees,
              distanceMeters: cls.fovDistance,
              eyeRadiusMeters: '0.6',
            }),
            el('Brain', { suppressionRecovery: cls.suppressionRecovery }),
            el(
              'Mobility',
              null,
              el('MoveSpeed', {
                min: cls.moveSpeedMin,
                defaultMetersPerSec: cls.moveSpeedDefault,
                max: cls.moveSpeedMax,
              }),
              el('TurnSpeed', {
                min: cls.turnSpeedMin,
                defaultMetersPerSec: cls.turnSpeedDefault,
                max: cls.turnSpeedMax,
              }),
            ),
            raw(cls.humanExtraXml),
            el(
              'Equipment',
              null,
              (cls.defaultEquipment || [])
                .filter(Boolean)
                .map((name) => el('Item', { name })),
            ),
          ),
        ),
      ),
    ),
  );

const bindsXml = (form) =>
  render(
    el(
      'Equipment',
      null,
      comment(
        `Equipment ${form.name} can use. Without these it won't show up in customization.`,
      ),
      [...form.equipmentCategories, ...form.equipmentItems]
        .filter(Boolean)
        .map((eqp) => el('Bind', { eqp, to: form.name })),
    ),
  );

/**
 * Deploy screen layout, matching the template: the first class gets a wide box
 * (4 slots per row), the others get narrow boxes (2 per row) above it in pairs.
 */
const ROW_X = { 1: 0, 2: -45, 3: -90, 4: -138 };
const SLOT_TEX = 'data/textures/gui/deploy/deploy_trooperbackground_01.tga';
const SQUARE = 'data/textures/gui/square.tga';

const deployXml = (form) => {
  let slot = 0;
  const boxes = form.classes.map((cls, index) => {
    const first = index === 0;
    const perRow = first ? 4 : 2;
    const total = Math.max(1, Number(cls.numSlots) || 1);
    const rows = Math.ceil(total / perRow);
    const width = first ? 380 : 184;
    const height = 148 + 94 * (rows - 1);
    const headerY = first ? 98 : 50;
    const firstRowY = first ? 23 : -24;

    let origin = '0 -120';
    if (!first) {
      const n = index - 1;
      origin = `${(n % 2) * 196 - 98} ${-330 - Math.floor(n / 2) * 160}`;
    }

    const rowNodes = [];
    for (let row = 0; row < rows; row++) {
      const inRow = Math.min(perRow, total - row * perRow);
      const slots = [];
      for (let col = 0; col < inRow; col++) {
        slots.push(
          el(
            'StaticImage',
            { name: `#slot${slot++}`, origin: `${col * 90} 0` },
            el('RenderObject2D', { texture: SLOT_TEX }),
          ),
        );
      }
      rowNodes.push(
        el(
          'Item',
          {
            origin: `${ROW_X[inRow] ?? -45 * (inRow - 1)} ${firstRowY - 93 * row}`,
          },
          slots,
        ),
      );
    }

    return el(
      'StaticImage',
      { name: cls.name, origin },
      el('RenderObject2D', {
        texture: SQUARE,
        sizeX: width,
        sizeY: height,
        color: '211e1dcc',
      }),
      el(
        'StaticImage',
        { name: '#ClassHeader', origin: '0 0', align: 't' },
        el('RenderObject2D', {
          texture: SQUARE,
          sizeX: width,
          sizeY: 46,
          color: 'cb893e',
        }),
      ),
      el(
        'StaticImage',
        { origin: '0 0', align: 'lt' },
        el('RenderObject2D', {
          texture: 'data/textures/gui/deploy/deploy_class_diagonalbars.dds',
          color: '0c0b0b33',
        }),
      ),
      el(
        'StaticImage',
        { name: '#ClassBackgroundLeftBar', origin: '-16 0', align: 'lt' },
        el('RenderObject2D', {
          texture: SQUARE,
          sizeX: 8,
          sizeY: height,
          color: 'f97b0380',
        }),
      ),
      el('StaticText', {
        name: '#ClassName',
        origin: `-6 ${headerY}`,
        text: EMPTY,
        align: 'r',
        font: 'header_4',
        textColor: '211e1d',
      }),
      el(
        'StaticImage',
        { name: '#ClassIcon', origin: `8 ${headerY}`, align: 'l' },
        el('RenderObject2D', {
          texture: String(cls.iconTex).replace(
            'class_icon_',
            'class_name_icon_',
          ),
        }),
      ),
      rowNodes,
    );
  });

  return render(
    el(
      'GUIItems',
      null,
      comment(
        'Shows the unit at startup so its OnOpen adds it to the deploy screen',
      ),
      el(
        'EventActionBatch',
        { name: 'GAME_GUI_LOADTIME_ACTIONS' },
        el('Action', { type: 'Show', target: form.name }),
      ),
      el(
        'Item',
        {
          name: form.name,
          origin: '0 -312',
          hidden: 'true',
          align: 'rt',
          sizeX: 380,
        },
        el(
          'OnOpen',
          null,
          el('Action', { type: 'AddMeToParent', target: '#unit_header' }),
        ),
        boxes,
      ),
    ),
  );
};

const portraitTex = (portrait) =>
  portrait.file
    ? `data/textures/portraits/${portrait.file.name}`
    : portrait.tex;

const largeName = (fileName) => fileName.replace(/\.dds$/i, '_large.dds');

const identitiesXml = (form) => {
  const borrowed = form.portraitSource
    ? (gameData.portraits[form.portraitSource] || []).map((p) => ({
        tex: p.tex,
        gender: p.gender,
      }))
    : [];
  return render(
    el(
      'HumanIdentities',
      null,
      [...form.portraits, ...borrowed]
        .filter((p) => portraitTex(p))
        .map((p) =>
          el('Portrait', {
            tex: portraitTex(p),
            unit: form.name,
            gender: p.gender,
            customName: p.customName,
          }),
        ),
    ),
  );
};

const squadNamesFile = (form) => {
  const prefix = unitPrefix(form);
  const display = form.nameUI || form.name;
  const lines = [
    ...form.squadNames
      .filter((n) => n.trim())
      .map((n) => `@#squadname${prefix}=${display} ${n.trim()}`),
    '',
    '#for campaign New Day text',
    ...form.dayTexts
      .filter((t) => t.trim())
      .map((t) => `@#daytext_${form.name}=${t.trim()}`),
  ];
  return `${lines.join('\n')}\n`;
};

/* ---------- Importing ---------- */

const classFromXml = (classEl, ctx) => {
  const name = attr(classEl, 'name');
  const human = ctx.docs
    .flatMap((d) => Array.from(d.getElementsByTagName('Human')))
    .find((h) => h.getAttribute('class') === name);
  const entity = human?.parentElement;
  const move = child(child(human, 'Mobility'), 'MoveSpeed');
  const turn = child(child(human, 'Mobility'), 'TurnSpeed');
  const numberAttr = (n, a) => attr(n, a, undefined);

  return {
    id: newId(),
    name,
    nameUI: attr(classEl, 'nameUI'),
    description: attr(classEl, 'description'),
    numSlots: attr(classEl, 'numSlots', 4),
    supply: attr(classEl, 'supply', 100),
    iconTex: attr(classEl, 'iconTex'),
    upgrades: attr(classEl, 'upgrades'),
    maxUpgradeable: attr(classEl, 'maxUpgradeable'),
    renderObjects: children(entity, 'RenderObject3D').map((r) => {
      const { specular, ...rest } = {
        ...Object.fromEntries(
          Array.from(r.attributes).map((a) => [a.name, a.value]),
        ),
        specular: child(r, 'Specular')
          ? Object.fromEntries(
              Array.from(child(r, 'Specular').attributes).map((a) => [
                a.name,
                a.value,
              ]),
            )
          : undefined,
      };
      return specular ? { ...rest, specular } : rest;
    }),
    health: numberAttr(child(entity, 'PhysicalParams'), 'health'),
    voicePack: numberAttr(child(human, 'Id'), 'voicePack'),
    fovDegrees: numberAttr(child(human, 'FOV'), 'degrees'),
    fovDistance: numberAttr(child(human, 'FOV'), 'distanceMeters'),
    suppressionRecovery: numberAttr(
      child(human, 'Brain'),
      'suppressionRecovery',
    ),
    moveSpeedMin: numberAttr(move, 'min'),
    moveSpeedDefault: numberAttr(move, 'defaultMetersPerSec'),
    moveSpeedMax: numberAttr(move, 'max'),
    turnSpeedMin: numberAttr(turn, 'min'),
    turnSpeedDefault: numberAttr(turn, 'defaultMetersPerSec'),
    turnSpeedMax: numberAttr(turn, 'max'),
    defaultEquipment: children(child(human, 'Equipment'), 'Item').map((i) =>
      attr(i, 'name'),
    ),
    entityExtraXml: entity
      ? unknownChildrenXml(entity, [
          'RenderObject3D',
          'Breakable',
          'PhysicalParams',
          'Human',
        ])
      : '',
    humanExtraXml: human
      ? unknownChildrenXml(human, [
          'Id',
          'FOV',
          'Brain',
          'Mobility',
          'Equipment',
        ])
      : '',
  };
};

/* ---------- The mod type ---------- */

const squad = {
  type: 'squad',
  label: 'Squad',
  pluralLabel: 'squads',
  importTag: 'Unit',
  requiresName: true,
  workshopTag: 'New Unit',

  initial: {
    type: 'squad',
    name: '', // unit ID, may contain spaces (the template uses "BABY SEALS")
    nameUI: '',
    description: '',
    flagColor: 'f0f0f0',
    flagTexture: null, // uploaded .dds
    flagTex: '', // game flag (or imported path) when nothing is uploaded
    voicepack: 'commander_eng',
    incapacitationChance: 80,
    incapacitationChanceCrit: 25,
    classes: [createClass()],
    equipmentCategories: [...EQUIPMENT_CATEGORIES],
    equipmentItems: [
      'Breaching Charge',
      'Lockpick Machine',
      'Dynamic Hammer',
      'Spy Camera',
    ],
    // uploaded: [{ id, file, largeFile, gender, customName }], or { tex } from an import
    portraits: [],
    portraitSource: 'Rangers', // also use this game unit's portrait pool ('' for none)
    squadNames: ['ALPHA ONE', 'ALPHA TWO', 'BRAVO ONE', 'BRAVO TWO'],
    dayTexts: ['Ready!', "Let's go!"],
  },

  generate: unitXml,
  outputPath: (form) => `units/${unitPrefix(form)}_unit.xml`,

  extraFiles: (form) => {
    const prefix = unitPrefix(form);
    return [
      { path: `entities/${prefix}_humans.xml`, content: humansXml(form) },
      { path: `equipment/${prefix}_binds.xml`, content: bindsXml(form) },
      { path: `gui/${prefix}_deploy.xml`, content: deployXml(form) },
      {
        path: `units/${prefix}_human_identities.xml`,
        content: identitiesXml(form),
      },
      {
        path: `localization/${prefix}_squadname_pool.txt`,
        content: squadNamesFile(form),
      },
    ];
  },

  assets: (form) => [
    ...(form.flagTexture
      ? [
          {
            path: `textures/${unitPrefix(form)}_squad_bg.dds`,
            file: form.flagTexture,
          },
        ]
      : []),
    ...form.portraits
      .filter((p) => p.file)
      .flatMap((p) => [
        { path: `textures/portraits/${p.file.name}`, file: p.file },
        ...(p.largeFile
          ? [
              {
                path: `textures/portraits/${largeName(p.file.name)}`,
                file: p.largeFile,
              },
            ]
          : []),
      ]),
  ],

  // Class IDs must be unique across the whole mod (and the game)
  globalIds: (form) => form.classes.map((c) => c.name).filter(Boolean),

  // A duplicated squad needs its own class IDs
  prepareCopy: (form) => ({
    ...form,
    classes: form.classes.map((c) => ({
      ...c,
      id: newId(),
      name: c.name ? `${c.name}Copy` : c.name,
    })),
  }),

  validate(form) {
    const errors = [];
    const warnings = [];
    if (BUILT_IN_UNITS.includes(form.name)) {
      errors.push(
        `"${form.name}" is already a game unit. Pick another unit ID.`,
      );
    }
    if (form.classes.length === 0)
      errors.push(`${form.name} needs at least one class.`);

    const seen = new Set();
    form.classes.forEach((cls, i) => {
      const label = cls.name || `Class ${i + 1}`;
      if (!cls.name) errors.push(`Class ${i + 1} of ${form.name} has no ID.`);
      if (!cls.nameUI) errors.push(`${label} has no display name.`);
      if (cls.name && BUILT_IN_CLASSES.has(cls.name)) {
        errors.push(
          `Class ID "${cls.name}" is already used by the game. Prefix it with your unit's name.`,
        );
      }
      if (cls.name && seen.has(cls.name))
        errors.push(`Two classes use the ID "${cls.name}".`);
      seen.add(cls.name);
    });

    if (form.classes.length > 3) {
      warnings.push(
        `${form.name} has more than 3 classes. The deploy screen layout is only checked against the game's 3-class template.`,
      );
    }
    form.portraits
      .filter((p) => p.file && !p.largeFile)
      .forEach((p) =>
        warnings.push(
          `Portrait ${p.file.name} has no large version (${largeName(p.file.name)}).`,
        ),
      );
    return { errors, warnings };
  },

  async fromXml(unitEl, ctx) {
    const name = attr(unitEl, 'name');
    const prefix = unitPrefix({ name });
    const nameUI = attr(unitEl, 'nameUI');
    const classes = children(child(unitEl, 'Classes'), 'Class').map((c) =>
      classFromXml(c, ctx),
    );
    const classNames = classes.map((c) => c.name);

    const bound = [
      ...new Set(
        ctx.binds
          .filter((b) => b.to.some((t) => t === name || classNames.includes(t)))
          .map((b) => b.eqp),
      ),
    ];

    const portraits = [];
    for (const p of ctx.docs.flatMap((d) =>
      Array.from(d.getElementsByTagName('Portrait')),
    )) {
      if (p.getAttribute('unit') !== name) continue;
      const tex = p.getAttribute('tex');
      const file = ctx.loadFile ? await ctx.loadFile(tex) : null;
      portraits.push({
        id: newId(),
        tex,
        file,
        largeFile:
          file && ctx.loadFile ? await ctx.loadFile(largeName(tex)) : null,
        gender: attr(p, 'gender', '0'),
        customName: attr(p, 'customName'),
      });
    }

    const pool = (token) => ctx.stringPools?.[token] || [];
    const flagTex = attr(unitEl, 'flagTex');

    return {
      name,
      nameUI,
      description: attr(unitEl, 'description'),
      flagColor: attr(unitEl, 'flagColor'),
      flagTex,
      flagTexture: ctx.loadFile ? await ctx.loadFile(flagTex) : null,
      voicepack: attr(unitEl, 'voicepack'),
      incapacitationChance: attr(unitEl, 'incapacitationChance'),
      incapacitationChanceCrit: attr(unitEl, 'incapacitationChanceCrit'),
      classes,
      equipmentCategories: bound.filter((e) =>
        EQUIPMENT_CATEGORIES.includes(e),
      ),
      equipmentItems: bound.filter((e) => !EQUIPMENT_CATEGORIES.includes(e)),
      portraits,
      portraitSource: '',
      squadNames: pool(`@#squadname${prefix}`).map((n) =>
        n.startsWith(`${nameUI || name} `)
          ? n.slice((nameUI || name).length + 1)
          : n,
      ),
      dayTexts: pool(`@#daytext_${name}`),
    };
  },
};

export default squad;
