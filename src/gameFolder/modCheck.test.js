import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import {
  checkMods,
  closestCopy,
  findModsInFolder,
  findModsInZip,
  versionLabel,
} from './modCheck.js';

/* ---------- Folder handles for tests ---------- */

// In-memory stand-in for a browser FileSystemDirectoryHandle.
// File contents are strings or Uint8Arrays (for zips).
class MemoryDir {
  constructor(name, tree = {}) {
    this.kind = 'directory';
    this.name = name;
    this.children = new Map(
      Object.entries(tree).map(([key, value]) => [
        key,
        typeof value === 'string' || value instanceof Uint8Array
          ? new MemoryFile(key, value)
          : new MemoryDir(key, value),
      ]),
    );
  }

  async getDirectoryHandle(name) {
    const dir = this.children.get(name);
    if (!dir || dir.kind !== 'directory') throw new Error(`NotFound: ${name}`);
    return dir;
  }

  async getFileHandle(name) {
    const file = this.children.get(name);
    if (!file || file.kind !== 'file') throw new Error(`NotFound: ${name}`);
    return file;
  }

  async *entries() {
    yield* this.children.entries();
  }
}

class MemoryFile {
  constructor(name, content) {
    this.kind = 'file';
    this.name = name;
    this.content = content;
  }

  async getFile() {
    const { content, name } = this;
    return {
      name,
      text: async () =>
        typeof content === 'string' ? content : new TextDecoder().decode(content),
      arrayBuffer: async () =>
        typeof content === 'string' ? new TextEncoder().encode(content).buffer : content,
    };
  }
}

const zipOf = (files) => {
  const zip = new JSZip();
  Object.entries(files).forEach(([name, text]) => zip.file(name, text));
  return zip.generateAsync({ type: 'uint8array' });
};

/* ---------- A tiny game with two older versions ---------- */

const MENUS_OLD = `<GUIItems>
  <Item name="Menu_Main">
    <Button name="Play" textColor="40382b"/>
    <Button name="Options" textColor="40382b"/>
  </Item>
</GUIItems>`;

const MENUS_NEW = `<GUIItems>
  <Item name="Menu_Main">
    <Button name="Play" textColor="40382b"/>
    <Button name="Options" textColor="40382b"/>
    <Button name="ImportSaves" textColor="40382b"/>
  </Item>
</GUIItems>`;

const OPTIONS = `<GUIItems><Item name="Options"/></GUIItems>`;

const SOUNDS = `<Sounds>
  <Sound ID="music_ingame" channel="music">
    <Path name="data/sounds/music/ingame1.ogg"/>
    <Path name="data/sounds/music/ingame2.ogg"/>
    <Path name="data/sounds/music/ingame3.ogg"/>
  </Sound>
  <Sound ID="music_win" channel="music">
    <Path name="data/sounds/music/win1.ogg"/>
  </Sound>
</Sounds>`;

const makeGame = async () => {
  const root = new MemoryDir('DoorKickers2', {
    'changelist.txt': 'CHANGELIST\n\nr17079 December 1st 2026 v1.14\n- stuff\n\nv1.13\n',
    data: {
      gui: { 'menus.xml': MENUS_NEW, 'options.xml': OPTIONS },
      sounds: { 'sounds_library.xml': SOUNDS },
      equipment: {},
    },
    'v1.07': {
      'data.zip': await zipOf({ 'gui/menus.xml': MENUS_OLD, 'gui/options.xml': OPTIONS }),
    },
    // older versions only keep the files that differ from the current game
    'v1.13': {
      'data.zip': await zipOf({ 'gui/hud.xml': '<GUIItems/>' }),
    },
    v_notes: {},
  });
  return { root, data: await root.getDirectoryHandle('data') };
};

const mod = (name, files, gameVersion = '107') => ({
  name,
  title: name,
  gameVersion,
  files: Object.entries(files).map(([p, text]) => ({ path: p, text: async () => text })),
});

describe('checking mods against the game', () => {
  test('a copy of an older game file the game has changed since is outdated', async () => {
    const game = await makeGame();
    const recolored = MENUS_OLD.replace(/40382b/g, 'FFFFFF');
    const result = await checkMods([mod('Recolor', { 'gui/menus.xml': recolored })], game);

    expect(result.gameVersion).toBe('v1.14');
    expect(result.versions).toEqual(['v1.07', 'v1.13']);
    expect(result.mods[0].replaced).toEqual([
      { path: 'gui/menus.xml', status: 'outdated', basedOn: 'v1.07' },
    ]);
    expect(result.mods[0].problems).toBe(1);
  });

  test('a copy made from the current file is fine', async () => {
    const game = await makeGame();
    const recolored = MENUS_NEW.replace('"Play" textColor="40382b"', '"Play" textColor="FFFFFF"');
    const result = await checkMods([mod('Recolor', { 'gui/menus.xml': recolored })], game);
    expect(result.mods[0].replaced[0].status).toBe('current');
    expect(result.mods[0].problems).toBe(0);
  });

  test('a file no older version kept is unchanged, so fine', async () => {
    const game = await makeGame();
    const result = await checkMods(
      [mod('Bg', { 'gui/main_menu_background.xml': '<GUIItems/>' })],
      { ...game, data: new MemoryDir('data', { gui: { 'main_menu_background.xml': '<GUIItems><Item/></GUIItems>' } }) },
    );
    expect(result.mods[0].replaced[0].status).toBe('current');
  });

  test("an old copy of a file the game hasn't changed is fine", async () => {
    const game = await makeGame();
    const result = await checkMods(
      [mod('Opts', { 'gui/options.xml': `<GUIItems><Item name="Options" hidden="true"/></GUIItems>` })],
      game,
    );
    expect(result.mods[0].replaced[0].status).toBe('current');
  });

  test('new files the mod adds are not reported', async () => {
    const game = await makeGame();
    const result = await checkMods(
      [mod('Guns', { 'equipment/my_guns.xml': '<Equipment/>' })],
      game,
    );
    expect(result.mods[0].replaced).toEqual([]);
    expect(result.mods[0].problems).toBe(0);
  });

  test('without the older versions, replaced files are listed as unknown', async () => {
    const { data } = await makeGame();
    const result = await checkMods(
      [mod('Recolor', { 'gui/menus.xml': MENUS_OLD })],
      { data, root: null },
    );
    expect(result.gameVersion).toBe('');
    expect(result.mods[0].replaced).toEqual([
      { path: 'gui/menus.xml', status: 'unknown', basedOn: '' },
    ]);
    expect(result.mods[0].problems).toBe(0);
  });

  test('music that replaces fewer tracks than the game now has', async () => {
    const game = await makeGame();
    const music = `<Sounds>
      <Sound ID="music_ingame" channel="music">
        <Path name="data/sounds/music/a.ogg"/>
        <!-- <Path name="data/sounds/music/commented.ogg"/> -->
        <Path name="data/sounds/music/b.ogg"/>
      </Sound>
      <Sound ID="music_win" channel="music"><Path name="data/sounds/music/w.ogg"/></Sound>
    </Sounds>`;
    const result = await checkMods([mod('Music', { 'sounds/soundtrack_library.xml': music })], game);
    expect(result.mods[0].music).toEqual([{ id: 'music_ingame', modTracks: 2, gameTracks: 3 }]);
    expect(result.mods[0].problems).toBe(1);
  });

  test('the closest copy wins ties toward the newer one', () => {
    const best = closestCopy('<a/>', [
      { label: 'v1.07', text: '<a/>' },
      { label: 'v1.13', text: '<a/>' },
    ]);
    expect(best.label).toBe('v1.13');
  });

  test('version numbers from mod.xml', () => {
    expect(versionLabel('107')).toBe('v1.07');
    expect(versionLabel('114')).toBe('v1.14');
    expect(versionLabel('')).toBe('');
  });
});

describe('finding mods', () => {
  test('in a folder of mods', async () => {
    const mods = new MemoryDir('mods_upload', {
      MenuMod: {
        'mod.xml': `<!-- title="not this" --><Mod title="Menu Mod" gameVersion="107"/>`,
        'mod_image.jpg': 'x',
        gui: { 'menus.xml': MENUS_OLD },
      },
      'readme.txt': 'not a mod',
      empty: {},
    });
    const found = await findModsInFolder(mods);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ name: 'MenuMod', title: 'Menu Mod', gameVersion: '107' });
    expect(found[0].files.map((f) => f.path)).toEqual(['gui/menus.xml']);
    expect(await found[0].files[0].text()).toBe(MENUS_OLD);
  });

  test('in a zip, inside its folder', async () => {
    const data = await zipOf({
      'MenuMod/mod.xml': `<Mod title="Menu Mod" gameVersion="107"/>`,
      'MenuMod/gui/menus.xml': MENUS_OLD,
      'MenuMod/mod_image.jpg': 'x',
    });
    const [found] = await findModsInZip(data, 'MenuMod.zip');
    expect(found).toMatchObject({ name: 'MenuMod', title: 'Menu Mod', gameVersion: '107' });
    expect(found.files.map((f) => f.path)).toEqual(['gui/menus.xml']);
  });

  test('a zip without a mod.xml is one mod', async () => {
    const data = await zipOf({ 'gui/menus.xml': MENUS_OLD });
    const [found] = await findModsInZip(data, 'Loose.zip');
    expect(found.name).toBe('Loose');
    expect(found.files.map((f) => f.path)).toEqual(['gui/menus.xml']);
  });
});

/* ---------- Against the real game, when installed ---------- */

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
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) throw new Error(`NotFound: ${name}`);
    return {
      kind: 'file',
      getFile: async () => ({
        name,
        text: async () => fs.readFileSync(p, 'utf8'),
        // a plain Uint8Array: JSZip doesn't recognise Node's ArrayBuffer under jsdom
        arrayBuffer: async () => new Uint8Array(fs.readFileSync(p)),
      }),
    };
  }

  async *entries() {
    for (const entry of fs.readdirSync(this.path, { withFileTypes: true })) {
      yield [
        entry.name,
        entry.isDirectory() ? new DiskDir(path.join(this.path, entry.name)) : await this.getFileHandle(entry.name),
      ];
    }
  }
}

const gameDir = process.env.DK2_DIR || 'D:/Steam/steamapps/common/DoorKickers2';
const uploads = path.join(gameDir, 'mods_upload');
(fs.existsSync(path.join(uploads, 'CODBO2Menu')) ? describe : describe.skip)(
  'mods in the installed game',
  () => {
    test(
      'finds the outdated main menu',
      async () => {
        const root = new DiskDir(gameDir);
        const game = { root, data: await root.getDirectoryHandle('data') };
        const mods = await findModsInFolder(new DiskDir(uploads));
        const result = await checkMods(mods, game);
        const byName = Object.fromEntries(result.mods.map((m) => [m.name, m]));

        const menus = byName.CODBO2Menu.replaced.find((r) => r.path === 'gui/menus.xml');
        expect(menus.status).toBe('outdated');
        expect(menus.basedOn).toMatch(/^v1\.(0\d|1[0-2])$/);
        // main_menu_background.xml hasn't changed since the mod was made
        const background = byName.CODBO2Menu.replaced.find(
          (r) => r.path === 'gui/main_menu_background.xml',
        );
        expect(background.status).toBe('current');

        if (byName.CODBO2Music) {
          expect(byName.CODBO2Music.music.map((m) => m.id)).toContain('music_ingame');
        }
      },
      180000,
    );
  },
);
