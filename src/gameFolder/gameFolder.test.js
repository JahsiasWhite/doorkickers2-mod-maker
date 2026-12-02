import fs from 'fs';
import path from 'path';
import { gamePath, readFile, resolveGameFolder, writeModFolder } from './fileSystem.js';
import { WEAPON_KINDS, kindForCategory } from '../KHMConverter/helperPresets.js';
import { KHMLoader } from '../KHMConverter/khmModel.js';
import { copyForMod, loadGameLibrary } from './gameLibrary.js';
import { MOD_TYPES, generatedFiles } from '../modTypes/index.js';
import { addItem, createProject, validateProject } from '../project/projectModel.js';
import { zipEntries } from '../project/projectZip.js';
import { validateXml } from '../xml/xmlUtils.js';
import { TextDecoder } from 'util';

// jsdom has no TextDecoder; the KHM reader needs it for names
global.TextDecoder = global.TextDecoder || TextDecoder;

/* ---------- Folder handles for tests ---------- */

// In-memory stand-in for a browser FileSystemDirectoryHandle
class MemoryDir {
  constructor(name, tree = {}) {
    this.kind = 'directory';
    this.name = name;
    this.children = new Map();
    Object.entries(tree).forEach(([key, value]) => {
      this.children.set(
        key,
        typeof value === 'string' ? new MemoryFile(key, value) : new MemoryDir(key, value),
      );
    });
  }

  async getDirectoryHandle(name, { create } = {}) {
    let dir = this.children.get(name);
    if (!dir && create) this.children.set(name, (dir = new MemoryDir(name)));
    if (!dir || dir.kind !== 'directory') throw new Error(`NotFound: ${name}`);
    return dir;
  }

  async getFileHandle(name, { create } = {}) {
    let file = this.children.get(name);
    if (!file && create) this.children.set(name, (file = new MemoryFile(name, '')));
    if (!file || file.kind !== 'file') throw new Error(`NotFound: ${name}`);
    return file;
  }

  async removeEntry(name) {
    if (!this.children.delete(name)) throw new Error(`NotFound: ${name}`);
  }

  async *entries() {
    yield* this.children.entries();
  }

  // { path: content } of every file below this folder
  flatten(prefix = '') {
    const out = {};
    this.children.forEach((child, name) => {
      if (child.kind === 'file') out[prefix + name] = child.content;
      else Object.assign(out, child.flatten(`${prefix}${name}/`));
    });
    return out;
  }
}

class MemoryFile {
  constructor(name, content) {
    this.kind = 'file';
    this.name = name;
    this.content = content;
  }

  async getFile() {
    const content = this.content;
    return { name: this.name, text: async () => String(content) };
  }

  async createWritable() {
    const chunks = [];
    return {
      write: async (data) => chunks.push(data),
      close: async () => {
        this.content =
          typeof chunks[0] === 'string'
            ? chunks.join('')
            : new TextDecoder().decode(chunks[0]);
      },
    };
  }
}

// Read-only handle over a real folder on disk (for the installed game)
class DiskDir {
  constructor(dirPath) {
    this.kind = 'directory';
    this.path = dirPath;
    this.name = path.basename(dirPath);
  }

  async getDirectoryHandle(name) {
    const p = path.join(this.path, name);
    if (!fs.existsSync(p) || !fs.statSync(p).isDirectory()) throw new Error(`NotFound: ${name}`);
    return new DiskDir(p);
  }

  async getFileHandle(name) {
    const p = path.join(this.path, name);
    if (!fs.existsSync(p)) throw new Error(`NotFound: ${name}`);
    return {
      kind: 'file',
      getFile: async () => ({
        name,
        text: async () => fs.readFileSync(p, 'utf8'),
        arrayBuffer: async () => {
          const bytes = fs.readFileSync(p);
          return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
        },
      }),
    };
  }

  async *entries() {
    for (const entry of fs.readdirSync(this.path, { withFileTypes: true })) {
      yield [entry.name, { kind: entry.isDirectory() ? 'directory' : 'file' }];
    }
  }
}

/* ---------- A tiny game folder ---------- */

const GAME = {
  data: {
    equipment: {
      'firearms_rifles.xml': `<Equipment>
        <Bind eqp="MP5A"><to name="Assault"/><to name="919_MP5"/><to name="IronSights"/></Bind>
        <Firearm name="MP5A" inventoryBinding="PrimaryWeapon" category="rifle" tooltip="@firearm_mp5a_name">
          <ModifiableParams roundsPerMagazine="30"/>
          <RenderObject3D model="data/models/weapons/mp5.khm" attachSlot="RightHand"/>
          <AttackTypes><AttackType name="Rangers_RapidFire" rangeMeters="7"/></AttackTypes>
        </Firearm>
      </Equipment>`,
      'firearm_ammo.xml': `<Equipment>
        <Ammo name="919_MP5" tooltip="@ammo_919_name"><Params roundsPerSecond="13"/></Ammo>
      </Equipment>`,
      'patch1.xml': `<Equipment>
        <Ammo name="919_MP5" tooltip="@ammo_919_name"><Params roundsPerSecond="14"/></Ammo>
      </Equipment>`,
      'firearm_attacktypes.xml': '<FirearmAttackTypes/>',
    },
    units: {
      'units.xml': `<Units><Unit name="Rangers" nameUI="@unit_rangers_name" rndNameEntry="@#squadnamerangers">
        <Classes><Class name="Assault" nameUI="@unit_rangers_assault" numSlots="8" supply="100"/></Classes>
      </Unit></Units>`,
      'human_identities.xml': `<HumanIdentities>
        <Portrait tex="data/textures/portraits/ranger1.dds" unit="Rangers" gender="0"/>
      </HumanIdentities>`,
    },
    entities: {
      'humans_goodguys.xml': `<Entities><Entity name="Ranger Assault" type="Human">
        <RenderObject3D model="data/models/humans/ranger_assaulter.khm" diffuseTex="data/models/humans/ranger_assaulter.dds"/>
        <PhysicalParams health="100"/>
        <Human type="GoodGuy" unit="Rangers" class="Assault"><Equipment><Item name="MP5A"/></Equipment></Human>
      </Entity></Entities>`,
    },
    gameplay_settings: {
      'human_params.xml': '<HumanParams crouchDownTimeMsec="300"/>',
      'game_settings.xml': '<GameSettings/>',
    },
    localization: {
      'game.txt': [
        '@firearm_mp5a_name=MP5A5 SMG',
        '@ammo_919_name=9mm FMJ',
        '@#squadnamerangers=RANGERS ALPHA',
        '@#squadnamerangers=RANGERS BRAVO',
      ].join('\n'),
    },
  },
};

describe('connecting the game folder', () => {
  it('accepts the install folder or its data folder, and nothing else', async () => {
    const root = new MemoryDir('DoorKickers2', GAME);
    expect((await resolveGameFolder(root)).root).toBe(root);

    const data = await root.getDirectoryHandle('data');
    const fromData = await resolveGameFolder(data);
    expect(fromData).toEqual({ root: null, data });

    expect(await resolveGameFolder(new MemoryDir('Downloads', { 'a.txt': 'x' }))).toBeNull();
  });
});

describe('the game library', () => {
  const library = async () =>
    loadGameLibrary(await new MemoryDir('DoorKickers2', GAME).getDirectoryHandle('data'));

  it('lists every item with its in-game name', async () => {
    const { entries, counts } = await library();
    expect(counts).toEqual({ ammo: 1, firearm: 1, humanParams: 1, squad: 1 });
    const mp5 = entries.find((e) => e.name === 'MP5A');
    expect(mp5.display).toBe('MP5A5 SMG');
    expect(mp5.file).toBe('equipment/firearms_rifles.xml');
    // the KHM converter lists game weapons of a kind by these
    expect(mp5.category).toBe('rifle');
    expect(mp5.model).toBe('data/models/weapons/mp5.khm');
  });

  it('uses the patched version when a later file redefines an item', async () => {
    const ammo = (await library()).entries.find((e) => e.type === 'ammo');
    expect(ammo.file).toBe('equipment/patch1.xml');
    expect((await ammo.build()).rps).toBe('14');
  });

  it('copies a firearm as a new item with its bindings and stats', async () => {
    const mp5 = (await library()).entries.find((e) => e.name === 'MP5A');
    const form = copyForMod('firearm', await mp5.build());
    expect(form.name).toBe('MP5A Custom');
    expect(form.tooltip).toBe('@firearm_mp5a_name'); // the game's text is reused
    expect(form.bindToClasses).toEqual(['Assault']);
    expect(form.bindToAmmo).toEqual(['919_MP5']);
    expect(form.bindToScopes).toEqual(['IronSights']);
    expect(form.attackTypes).toEqual([{ name: 'Rangers_RapidFire', rangeMeters: '7' }]);
    generatedFiles(form).forEach((f) => {
      if (f.path.endsWith('.xml')) expect(validateXml(f.content)).toBeNull();
    });
  });

  it('copies a game unit as a new squad that passes the checks', async () => {
    const rangers = (await library()).entries.find((e) => e.type === 'squad');
    const form = copyForMod('squad', await rangers.build());
    expect(form.name).toBe('Rangers Custom');
    expect(form.classes.map((c) => c.name)).toEqual(['AssaultCopy']);
    expect(form.classes[0].defaultEquipment).toEqual(['MP5A']);
    expect(form.squadNames).toEqual(['RANGERS ALPHA', 'RANGERS BRAVO']);
    expect(MOD_TYPES.squad.validate(form).errors).toEqual([]);
  });

  it('keeps game settings as they are, since a mod overrides that file', async () => {
    const params = (await library()).entries.find((e) => e.type === 'humanParams');
    const form = copyForMod('humanParams', await params.build());
    expect(form.humanParams).toEqual([{ label: 'crouchDownTimeMsec', value: '300' }]);
  });
});

describe('installing into the game', () => {
  const project = () =>
    addItem(createProject({ title: 'My Mod', author: 'Me' }), 'humanParams', {
      ...MOD_TYPES.humanParams.initial,
      humanParams: [{ label: 'crouchDownTimeMsec', value: '200' }],
    });

  it('writes the mod folder into mods/, replacing an older install', async () => {
    const mods = new MemoryDir('mods', {
      My_Mod: { 'old_file.xml': 'stale' },
      Other_Mod: { 'mod.xml': '<Mod/>' },
    });
    expect(validateProject(project()).errors).toEqual([]);

    await writeModFolder(mods, zipEntries(project()));

    const files = mods.flatten();
    expect(Object.keys(files).sort()).toEqual([
      'My_Mod/gameplay_settings/human_params.xml',
      'My_Mod/mod.xml',
      'Other_Mod/mod.xml',
    ]);
    expect(files['My_Mod/gameplay_settings/human_params.xml']).toContain(
      'crouchDownTimeMsec="200"',
    );
  });
});

// Runs against the real install when Door Kickers 2 is on this machine
const gameDir = process.env.DK2_DIR || 'D:/Steam/steamapps/common/DoorKickers2';
(fs.existsSync(gameDir) ? describe : describe.skip)('the installed game', () => {
  it('loads the whole library and copies a real weapon cleanly', async () => {
    const game = await resolveGameFolder(new DiskDir(gameDir));
    const { entries, counts } = await loadGameLibrary(game.data);
    expect(counts.firearm).toBeGreaterThan(200);
    expect(counts.ammo).toBeGreaterThan(200);
    expect(counts.squad).toBe(3);

    const mp5 = entries.find((e) => e.type === 'firearm' && e.name === 'MP5A');
    expect(mp5.display).toBe('MP5A5 SMG');
    const form = copyForMod('firearm', await mp5.build());
    generatedFiles(form).forEach((f) => {
      if (f.path.endsWith('.xml')) expect(validateXml(f.content)).toBeNull();
    });

    for (const unit of entries.filter((e) => e.type === 'squad')) {
      const squad = copyForMod('squad', await unit.build());
      expect(MOD_TYPES.squad.validate(squad).errors).toEqual([]);
    }
  });

  it('has a readable reference model for every weapon kind', async () => {
    const game = await resolveGameFolder(new DiskDir(gameDir));
    const { entries } = await loadGameLibrary(game.data);
    for (const kind of Object.keys(WEAPON_KINDS)) {
      const weapons = entries.filter(
        (e) => e.type === 'firearm' && e.model && kindForCategory(e.category) === kind,
      );
      expect(weapons.length).toBeGreaterThan(0);
      const file = await readFile(game.data, gamePath(weapons[0].model));
      const { model } = new KHMLoader(await file.arrayBuffer()).loadModel();
      expect(model).toBeTruthy();
    }
  });
});
