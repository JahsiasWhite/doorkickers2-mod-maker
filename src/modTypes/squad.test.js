import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import squad, { applyPreset, createClass } from './squad.js';
import { collectBinds } from './equipmentShared.js';
import { generatedFiles } from './index.js';
import gameData from '../constants/gameData.json';
import { parseXml, validateXml } from '../xml/xmlUtils.js';
import {
  addItem,
  buildProjectFiles,
  createProject,
  validateProject,
} from '../project/projectModel.js';
import { readModFile } from '../project/projectZip.js';

const preset = (unit, cls) =>
  gameData.trooperClasses.find((t) => t.unit === unit && t.class === cls);

const sealsClass = (name, numSlots, base = preset('Rangers', 'Assault')) => ({
  ...applyPreset(createClass(), base),
  id: name,
  name,
  nameUI: name.toUpperCase(),
  numSlots,
});

// Shaped like the game's template mod: one 8-slot class and two 2-slot classes
const seals = (fields = {}) => ({
  ...squad.initial,
  name: 'BABY SEALS',
  nameUI: 'BABY SEALS',
  description: 'cute little baby seals',
  classes: [
    sealsClass('SeaLionClass', 8),
    sealsClass('WalrusClass', 2),
    sealsClass('HarpSealClass', 2, preset('CIA', 'Undercover')),
  ],
  ...fields,
});

const files = (form) =>
  Object.fromEntries(generatedFiles(form).map((f) => [f.path, f.content]));

const fakeFile = (name) => ({
  name,
  size: 3,
  arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
});

describe('squad files', () => {
  it('writes the six files of the game template, all valid', () => {
    const out = files(seals());
    expect(Object.keys(out)).toEqual([
      'units/babyseals_unit.xml',
      'entities/babyseals_humans.xml',
      'equipment/babyseals_binds.xml',
      'gui/babyseals_deploy.xml',
      'units/babyseals_human_identities.xml',
      'localization/babyseals_squadname_pool.txt',
    ]);
    Object.entries(out)
      .filter(([p]) => p.endsWith('.xml'))
      .forEach(([, xml]) => expect(validateXml(xml)).toBeNull());
  });

  it('lays out the deploy screen like the template', () => {
    const deploy = parseXml(files(seals())['gui/babyseals_deploy.xml']);
    const box = (name) =>
      Array.from(deploy.getElementsByTagName('StaticImage')).find(
        (n) => n.getAttribute('name') === name,
      );
    const size = (name) => {
      const r = box(name).getElementsByTagName('RenderObject2D')[0];
      return `${r.getAttribute('sizeX')}x${r.getAttribute('sizeY')}`;
    };
    const rows = (name) =>
      Array.from(box(name).children)
        .filter((c) => c.tagName === 'Item')
        .map((r) => `${r.getAttribute('origin')}:${r.children.length}`);

    expect(box('SeaLionClass').getAttribute('origin')).toBe('0 -120');
    expect(box('WalrusClass').getAttribute('origin')).toBe('-98 -330');
    expect(box('HarpSealClass').getAttribute('origin')).toBe('98 -330');
    expect(size('SeaLionClass')).toBe('380x242');
    expect(size('WalrusClass')).toBe('184x148');
    expect(rows('SeaLionClass')).toEqual(['-138 23:4', '-138 -70:4']);
    expect(rows('WalrusClass')).toEqual(['-45 -24:2']);
    // the template keeps an empty text attribute on the class name
    expect(files(seals())['gui/babyseals_deploy.xml']).toContain('text=""');
  });

  it('gives each class the look of the game class it started from', () => {
    const humans = files(seals())['entities/babyseals_humans.xml'];
    expect(humans).toContain('model="data/models/humans/ranger_assaulter.khm"');
    expect(humans).toContain('model="data/models/humans/cia_undercover.khm"');
    expect(humans).toContain('<Specular shininess="8" intensity="1.3"/>');
    // the CIA class keeps its jacket instead of getting Ranger attachments
    const harp = humans.slice(humans.indexOf('HarpSealClassTemplateHuman'));
    expect(harp).toContain('cia_jacket.khm');
    expect(harp).not.toContain('ranger_assaulter_helmet.khm');
  });

  it("uses a game unit's real portraits, not made-up ones", () => {
    const identities = files(seals())['units/babyseals_human_identities.xml'];
    expect(identities).not.toContain('ranger_female');
    const doc = parseXml(identities);
    const portraits = Array.from(doc.getElementsByTagName('Portrait'));
    expect(portraits).toHaveLength(gameData.portraits.Rangers.length);
    expect(
      portraits.every((p) => p.getAttribute('unit') === 'BABY SEALS'),
    ).toBe(true);
  });

  it('ships uploaded portraits with their large versions and the flag', () => {
    const form = seals({
      flagTexture: fakeFile('flag.dds'),
      portraits: [
        {
          id: 'p',
          file: fakeFile('seal1.dds'),
          largeFile: fakeFile('big.dds'),
          gender: '0',
        },
      ],
    });
    expect(squad.assets(form).map((a) => a.path)).toEqual([
      'textures/babyseals_squad_bg.dds',
      'textures/portraits/seal1.dds',
      'textures/portraits/seal1_large.dds',
    ]);
    expect(files(form)['units/babyseals_unit.xml']).toContain(
      'flagTex="data/textures/babyseals_squad_bg.dds"',
    );
  });

  it('escapes text and writes the squad name pool', () => {
    const out = files(seals({ description: 'Seals & "walruses"' }));
    expect(validateXml(out['units/babyseals_unit.xml'])).toBeNull();
    expect(out['localization/babyseals_squadname_pool.txt']).toContain(
      '@#squadnamebabyseals=BABY SEALS ALPHA ONE',
    );
    expect(out['localization/babyseals_squadname_pool.txt']).toContain(
      '@#daytext_BABY SEALS=Ready!',
    );
  });
});

describe('squad checks', () => {
  const messages = (form) => squad.validate(form);

  it('accepts the template-shaped squad', () => {
    expect(messages(seals()).errors).toEqual([]);
  });

  it('rejects class IDs the game already uses', () => {
    const form = seals();
    form.classes[0] = { ...form.classes[0], name: 'Assault' };
    expect(messages(form).errors[0]).toMatch(/already used by the game/);
  });

  it('rejects a unit ID the game already uses', () => {
    expect(messages(seals({ name: 'Rangers' })).errors[0]).toMatch(
      /already a game unit/,
    );
  });

  it('warns about untested layouts and missing large portraits', () => {
    const form = seals({
      classes: [...seals().classes, sealsClass('ElephantSealClass', 2)],
      portraits: [{ id: 'p', file: fakeFile('a.dds'), gender: '0' }],
    });
    expect(messages(form).warnings).toHaveLength(2);
  });

  it('catches the same class ID in two squads of one mod', () => {
    let project = createProject({ title: 'Two squads', author: 'Me' });
    project = addItem(project, 'squad', seals());
    project = addItem(project, 'squad', seals({ name: 'MORE SEALS' }));
    expect(validateProject(project).errors.map((e) => e.message)).toContain(
      '"SeaLionClass" is used by two items. IDs like class names must be unique in the mod.',
    );
  });

  it('tags the mod for the Workshop', () => {
    let project = createProject({ title: 'Seals', author: 'Me' });
    project = addItem(project, 'squad', seals());
    const modXml = buildProjectFiles(project)[0].content;
    expect(parseXml(modXml).documentElement.getAttribute('tags')).toBe(
      'New Unit',
    );
  });
});

describe('binds', () => {
  it('reads all three forms the game accepts', () => {
    const doc = parseXml(`<Equipment>
      <Bind eqp="A" to="Unit1"/>
      <Bind eqp="B"><to name="Unit1"/><to name="Class1"/></Bind>
      <Bind to="Unit2"><eqp name="C"/><eqp name="D"/></Bind>
    </Equipment>`);
    expect(collectBinds([doc])).toEqual([
      { eqp: 'A', to: ['Unit1'] },
      { eqp: 'B', to: ['Unit1', 'Class1'] },
      { eqp: 'C', to: ['Unit2'] },
      { eqp: 'D', to: ['Unit2'] },
    ]);
  });
});

const zipOf = async (entries) => {
  const zip = new JSZip();
  entries.forEach(([p, content]) => zip.file(p, content));
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return { name: 'mod.zip', arrayBuffer: async () => bytes.buffer };
};

describe('importing squads', () => {
  it('reads back an exported squad the same', async () => {
    const form = seals({ squadNames: ['ONE', 'TWO'], dayTexts: ['Hi'] });
    let project = createProject({ title: 'Seals', author: 'Me' });
    project = addItem(project, 'squad', form);
    const upload = await zipOf(
      buildProjectFiles(project).map((f) => [f.path, f.content]),
    );

    const { items } = await readModFile(upload);
    const imported = items.find((i) => i.type === 'squad').form;
    expect(imported.squadNames).toEqual(['ONE', 'TWO']);
    expect(imported.dayTexts).toEqual(['Hi']);
    expect(imported.classes.map((c) => c.name)).toEqual([
      'SeaLionClass',
      'WalrusClass',
      'HarpSealClass',
    ]);

    // the borrowed portrait pool comes back as explicit entries, so compare the rest
    const exported = files(form);
    const reExported = files(imported);
    Object.keys(exported)
      .filter((p) => !p.includes('identities'))
      .forEach((p) => expect(reExported[p]).toBe(exported[p]));
  });

  // Uses the game's own template mod when the game is installed here
  const templateDir = path.join(
    process.env.DK2_DIR || 'D:/Steam/steamapps/common/DoorKickers2',
    'mods/template_new_squad_with_custom_deploy_ui/baby_seals_with_custom_deploy_ui',
  );
  const haveTemplate = fs.existsSync(templateDir);

  (haveTemplate ? it : it.skip)(
    'imports the official template mod',
    async () => {
      const walk = (dir) =>
        fs
          .readdirSync(dir, { withFileTypes: true })
          .flatMap((e) =>
            e.isDirectory()
              ? walk(path.join(dir, e.name))
              : [path.join(dir, e.name)],
          );
      const upload = await zipOf(
        walk(templateDir).map((p) => [
          path.relative(templateDir, p).replace(/\\/g, '/'),
          fs.readFileSync(p),
        ]),
      );

      const { details, items } = await readModFile(upload);
      expect(details.title).toBe('baby seals mod');
      const seal = items.find((i) => i.type === 'squad').form;
      expect(seal.name).toBe('BABY SEALS');
      expect(seal.classes.map((c) => [c.name, c.numSlots])).toEqual([
        ['SeaLionClass', '8'],
        ['WalrusClass', '2'],
        ['HarpSealClass', '2'],
      ]);
      expect(seal.equipmentCategories.sort()).toEqual([
        'Armor',
        'Explosives',
        'Firearm',
        'Grenade',
        'Helmet',
        'HelmetNVG',
      ]);
      expect(seal.equipmentItems).toContain('Breaching Charge');
      expect(seal.equipmentItems).toContain('Stinger Single');
      expect(seal.squadNames).toHaveLength(12);
      expect(seal.dayTexts).toEqual(['Squeal!', 'Growl!', 'Bark!', 'Honk!']);
      expect(seal.portraits).toHaveLength(17);
      expect(seal.portraits[0].largeFile).toBeTruthy();
      expect(squad.validate(seal).errors).toEqual([]);

      // and it exports again as valid XML
      Object.entries(files(seal))
        .filter(([p]) => p.endsWith('.xml'))
        .forEach(([, xml]) => expect(validateXml(xml)).toBeNull());
    },
  );
});
