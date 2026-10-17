/**
 * Builds src/constants/gameData.json from an installed copy of Door Kickers 2.
 * Re-run after a game update:
 *
 *   node tools/extractGameData.js "D:\Steam\steamapps\common\DoorKickers2"
 *
 * Only reads the game files. Extracts names, reference lists and typical
 * value ranges that the editors use for dropdowns and help text.
 */
const fs = require('fs');
const path = require('path');

const gameDir = process.argv[2] || 'D:\\Steam\\steamapps\\common\\DoorKickers2';
const dataDir = path.join(gameDir, 'data');
const outFile = path.join(__dirname, '..', 'src', 'constants', 'gameData.json');

/* ---------- Tiny XML reader (game files are simple, but not always strict XML) ---------- */

const parseXmlTree = (text) => {
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  const body = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '');
  const tagRe = /<(\/?)([A-Za-z_][\w.-]*)([^>]*?)(\/?)>/g;
  let match;
  while ((match = tagRe.exec(body))) {
    const [, closing, tag, attrText, selfClosing] = match;
    if (closing) {
      // pop back to the matching element (tolerates unclosed tags)
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const attrs = {};
    for (const [, k, v] of attrText.matchAll(/([\w.:-]+)\s*=\s*"([^"]*)"/g)) {
      attrs[k] = v;
    }
    const node = { tag, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
};

const all = (node, tag, out = []) => {
  node.children.forEach((c) => {
    if (c.tag === tag) out.push(c);
    all(c, tag, out);
  });
  return out;
};
const child = (node, tag) => node?.children.find((c) => c.tag === tag);

const readTree = (file) => parseXmlTree(fs.readFileSync(file, 'utf8'));
const equipmentFiles = fs
  .readdirSync(path.join(dataDir, 'equipment'))
  .filter((f) => f.endsWith('.xml'))
  .sort();

/* ---------- Helpers ---------- */

const uniqueSorted = (values) =>
  [...new Set(values.filter((v) => v !== undefined && v !== ''))].sort((a, b) =>
    a.localeCompare(b),
  );

const countValues = (values) => {
  const counts = {};
  values.forEach((v) => {
    if (v !== undefined && v !== '') counts[v] = (counts[v] || 0) + 1;
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([value]) => value);
};

// min / median / max for numeric attributes, or the common values otherwise
const describeValues = (values) => {
  const numbers = values.map(Number).filter((n) => !Number.isNaN(n));
  if (numbers.length === values.length && numbers.length > 0) {
    numbers.sort((a, b) => a - b);
    return {
      min: numbers[0],
      median: numbers[Math.floor(numbers.length / 2)],
      max: numbers[numbers.length - 1],
      count: numbers.length,
    };
  }
  return { values: countValues(values).slice(0, 25), count: values.length };
};

const statsFor = (nodes) => {
  const byAttr = {};
  nodes.forEach((n) =>
    Object.entries(n.attrs).forEach(([k, v]) => {
      (byAttr[k] = byAttr[k] || []).push(v);
    }),
  );
  return Object.fromEntries(
    Object.keys(byAttr)
      .sort()
      .map((k) => [k, describeValues(byAttr[k])]),
  );
};

const firearmGroup = (file) => {
  if (/cia/i.test(file)) return 'CIA';
  if (/nws/i.test(file)) return 'NWS';
  if (/enemy/i.test(file)) return 'Enemy';
  if (file === 'firearms_pistols.xml') return 'Pistols';
  if (file === 'firearms_rifles.xml') return 'Rifles';
  return 'Other';
};

/* ---------- Equipment ---------- */

const firearms = [];
const ammo = [];
const scopes = [];
const attackTypes = [];

equipmentFiles.forEach((file) => {
  const tree = readTree(path.join(dataDir, 'equipment', file));

  all(tree, 'Firearm').forEach((f) => firearms.push({ file, node: f }));
  all(tree, 'Ammo').forEach((a) => a.attrs.name && ammo.push(a.attrs.name));
  all(tree, 'Scope').forEach((s) => s.attrs.name && scopes.push(s.attrs.name));

  // attack type definitions live under <FirearmAttackTypes> (some files mix them in)
  all(tree, 'FirearmAttackTypes').forEach((group) =>
    group.children
      .filter((c) => c.tag === 'AttackType' && c.attrs.name)
      .forEach((at) =>
        attackTypes.push({
          name: at.attrs.name,
          params: child(at, 'ModifiableParams')?.attrs || {},
        }),
      ),
  );
});

// Later files (patches) override earlier definitions with the same name
const attackTypeByName = new Map(attackTypes.map((a) => [a.name, a.params]));

const firearmNodes = firearms.map((f) => f.node);
const usage = {};
firearmNodes.forEach((f) =>
  (child(f, 'AttackTypes')?.children || []).forEach((at) => {
    usage[at.attrs.name] = (usage[at.attrs.name] || 0) + 1;
  }),
);

const soundSlots = {};
firearmNodes.forEach((f) =>
  (child(f, 'Sounds')?.children || []).forEach((s) => {
    (soundSlots[s.tag] = soundSlots[s.tag] || []).push(s.attrs.name);
  }),
);

const muzzle = firearmNodes.map((f) => child(f, 'MuzzleFlash')).filter(Boolean);

/* ---------- English text for the tokens the firearm editor offers ---------- */

const strings = {};
const locDir = path.join(dataDir, 'localization');
fs.readdirSync(locDir)
  .filter((f) => f.endsWith('.txt'))
  .forEach((f) => {
    fs.readFileSync(path.join(locDir, f), 'utf8')
      .split(/\r?\n/)
      .forEach((line) => {
        const m = line.match(/^(@[\w.-]+)=(.*)$/);
        if (m) strings[m[1]] = m[2];
      });
  });

const paramValues = (attr) =>
  countValues(firearmNodes.map((f) => child(f, 'Params')?.attrs[attr]));

const withText = (tokens) =>
  tokens.map((token) => ({ value: token, text: strings[token] || '' }));

/* ---------- Units, trooper classes and equipment (for the squad editor) ---------- */

// Writes a parsed node back out as XML (attributes and children only)
const toXml = (node, indent = '') => {
  const attrs = Object.entries(node.attrs)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join('');
  if (node.children.length === 0) return `${indent}<${node.tag}${attrs}/>`;
  return [
    `${indent}<${node.tag}${attrs}>`,
    ...node.children.map((c) => toXml(c, indent + '\t')),
    `${indent}</${node.tag}>`,
  ].join('\n');
};

// Every equipment item name, grouped by its tag (Firearm, Armor, Grenade...)
const SKIP_EQUIPMENT_TAGS = ['Bind', 'Unbind', 'FirearmAttackTypes'];
const equipmentByTag = {};
equipmentFiles.forEach((file) => {
  const tree = readTree(path.join(dataDir, 'equipment', file));
  all(tree, 'Equipment').forEach((root) =>
    root.children
      .filter((c) => c.attrs.name && !SKIP_EQUIPMENT_TAGS.includes(c.tag))
      .forEach((c) => {
        (equipmentByTag[c.tag] = equipmentByTag[c.tag] || []).push(
          c.attrs.name,
        );
      }),
  );
});

const unitsTree = readTree(path.join(dataDir, 'units', 'units.xml'));
const units = all(unitsTree, 'Unit').map((u) => ({
  name: u.attrs.name,
  classes: all(u, 'Class').map((c) => c.attrs.name),
}));

// Core Human children the squad editor edits; others are kept as raw XML
const CORE_HUMAN = ['Id', 'FOV', 'Brain', 'Mobility', 'Equipment'];
const CORE_ENTITY = ['RenderObject3D', 'Breakable', 'PhysicalParams', 'Human'];

const trooperClasses = [];
fs.readdirSync(path.join(dataDir, 'entities'))
  .filter((f) => /^humans_goodguys.*\.xml$/.test(f))
  .sort()
  .forEach((file) => {
    const tree = readTree(path.join(dataDir, 'entities', file));
    all(tree, 'Entity').forEach((entity) => {
      const human = child(entity, 'Human');
      if (human?.attrs.type !== 'GoodGuy' || !human.attrs.class) return;
      const mobility = child(human, 'Mobility');
      const move = child(mobility, 'MoveSpeed')?.attrs || {};
      const turn = child(mobility, 'TurnSpeed')?.attrs || {};
      trooperClasses.push({
        entity: entity.attrs.name,
        unit: human.attrs.unit,
        class: human.attrs.class,
        renderObjects: entity.children
          .filter((c) => c.tag === 'RenderObject3D')
          .map((r) => ({
            ...r.attrs,
            ...(child(r, 'Specular')
              ? { specular: child(r, 'Specular').attrs }
              : {}),
          })),
        health: child(entity, 'PhysicalParams')?.attrs.health,
        voicePack: child(human, 'Id')?.attrs.voicePack,
        fovDegrees: child(human, 'FOV')?.attrs.degrees,
        fovDistance: child(human, 'FOV')?.attrs.distanceMeters,
        suppressionRecovery: child(human, 'Brain')?.attrs.suppressionRecovery,
        moveSpeedMin: move.min,
        moveSpeedDefault: move.defaultMetersPerSec,
        moveSpeedMax: move.max,
        turnSpeedMin: turn.min,
        turnSpeedDefault: turn.defaultMetersPerSec,
        turnSpeedMax: turn.max,
        defaultEquipment: (child(human, 'Equipment')?.children || []).map(
          (i) => i.attrs.name,
        ),
        entityExtraXml: entity.children
          .filter((c) => !CORE_ENTITY.includes(c.tag))
          .map((c) => toXml(c))
          .join('\n'),
        humanExtraXml: human.children
          .filter((c) => !CORE_HUMAN.includes(c.tag))
          .map((c) => toXml(c))
          .join('\n'),
      });
    });
  });

/* ---------- Write ---------- */

const versions = fs
  .readdirSync(gameDir)
  .filter((d) => /^v\d+\.\d+$/.test(d))
  .sort((a, b) => parseFloat(a.slice(1)) - parseFloat(b.slice(1)));

const data = {
  source: `Extracted from Door Kickers 2 ${versions.pop() || ''}`.trim(),
  firearms: firearms
    .filter((f) => f.node.attrs.name)
    .map(({ file, node }) => ({
      name: node.attrs.name,
      group: firearmGroup(file),
      category: node.attrs.category || '',
      inventoryBinding: node.attrs.inventoryBinding || '',
      attackTypes: (child(node, 'AttackTypes')?.children || []).map((at) => ({
        name: at.attrs.name,
        rangeMeters: at.attrs.rangeMeters,
        ...(at.attrs.disabled === 'true' ? { disabled: true } : {}),
      })),
    })),
  ammo: uniqueSorted(ammo),
  scopes: [...new Set(scopes)],
  categories: countValues(firearmNodes.map((f) => f.attrs.category)),
  animationSets: countValues(firearmNodes.map((f) => f.attrs.animationSet)),
  inventoryBindings: countValues(
    firearmNodes.map((f) => f.attrs.inventoryBinding),
  ),
  attackTypes: [...attackTypeByName.entries()]
    .map(([name, params]) => ({ name, params, usedBy: usage[name] || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name)),
  firearmStats: {
    modifiableParams: statsFor(
      firearmNodes.map((f) => child(f, 'ModifiableParams')).filter(Boolean),
    ),
    params: statsFor(
      firearmNodes.map((f) => child(f, 'Params')).filter(Boolean),
    ),
    mobilityModifiers: statsFor(
      firearmNodes.map((f) => child(f, 'MobilityModifiers')).filter(Boolean),
    ),
    attackTypeParams: statsFor(
      [...attackTypeByName.values()].map((attrs) => ({ attrs })),
    ),
  },
  calibers: withText(paramValues('caliberInfoText')),
  operations: withText(paramValues('operationInfoText')),
  shellEntities: paramValues('ejectingShellEntity'),
  magazineEntities: paramValues('magazineEntity'),
  muzzleFlash: {
    lightTemplates: countValues(muzzle.map((m) => m.attrs.lightTemplate)),
    tracerTemplates: countValues(muzzle.map((m) => m.attrs.tracerTemplate)),
    flares: uniqueSorted(
      muzzle.flatMap((m) => m.children.map((c) => c.attrs.particles)),
    ),
  },
  units,
  classIcons: uniqueSorted(all(unitsTree, 'Class').map((c) => c.attrs.iconTex)),
  flagTextures: uniqueSorted(
    all(unitsTree, 'Unit').map((u) => u.attrs.flagTex),
  ),
  // portrait pool of each player unit: { Rangers: [{ tex, gender }] }
  portraits: Object.fromEntries(
    units.map((u) => [
      u.name,
      all(
        readTree(path.join(dataDir, 'units', 'human_identities.xml')),
        'Portrait',
      )
        .filter((p) => p.attrs.unit === u.name && p.attrs.tex)
        .map((p) => ({ tex: p.attrs.tex, gender: p.attrs.gender || '0' })),
    ]),
  ),
  commanderVoices: uniqueSorted(
    all(unitsTree, 'Unit').map((u) => u.attrs.voicepack),
  ),
  trooperVoices: countValues(trooperClasses.map((t) => t.voicePack)),
  // humans_goodguys_release.xml redefines some classes; the later file wins
  trooperClasses: [
    ...new Map(trooperClasses.map((t) => [`${t.unit}/${t.class}`, t])).values(),
  ],
  equipment: Object.fromEntries(
    Object.entries(equipmentByTag)
      .filter(([tag]) => !['Firearm', 'Ammo', 'Scope'].includes(tag))
      .map(([tag, names]) => [tag, [...new Set(names)]]),
  ),
  sounds: Object.fromEntries(
    Object.entries(soundSlots).map(([slot, names]) => [
      slot,
      countValues(names),
    ]),
  ),
};

fs.writeFileSync(outFile, JSON.stringify(data, null, 1) + '\n');
console.log(
  `Wrote ${path.relative(process.cwd(), outFile)}: ${data.firearms.length} firearms, ` +
    `${data.attackTypes.length} attack types, ${data.ammo.length} ammo, ${data.scopes.length} scopes (${data.source})`,
);
