import JSZip from 'jszip';
import { MOD_TYPES } from '../modTypes/index.js';
import {
  addItem,
  createProject,
  duplicateItem,
  validateProject,
} from './projectModel.js';
import { readModFile, zipEntries } from './projectZip.js';
import { parseXml } from '../xml/xmlUtils.js';

const fakeFile = (name, bytes = [1, 2, 3]) => ({
  name,
  size: bytes.length,
  arrayBuffer: async () => new Uint8Array(bytes).buffer,
});

describe('music slots', () => {
  it('skips empty slots and keeps the rest in order', () => {
    const form = {
      ...MOD_TYPES.soundtrack.initial,
      files: {
        mainMenuMusic: { file: '', filePath: '' },
        soundtracks: [
          null,
          { file: fakeFile('b.ogg'), filePath: 'b.ogg' },
          undefined,
        ],
        winSounds: [null],
        loseSounds: [],
      },
    };
    const xml = MOD_TYPES.soundtrack.generate(form);
    const paths = Array.from(parseXml(xml).getElementsByTagName('Path')).map(
      (p) => p.getAttribute('name'),
    );
    expect(paths).toEqual(['data/sounds/music/b.ogg']);
    expect(xml).not.toContain('music_win');
    expect(MOD_TYPES.soundtrack.assets(form).map((a) => a.path)).toEqual([
      'sounds/music/b.ogg',
    ]);
  });
});

describe('icons', () => {
  it('names the small icon after the main one, whatever the upload was called', () => {
    const form = {
      ...MOD_TYPES.armor.initial,
      name: 'Vest',
      ddsFile: fakeFile('vest_ui.dds'),
      ddsFileSmall: fakeFile('tiny version.dds'),
    };
    expect(MOD_TYPES.armor.assets(form).map((a) => a.path)).toEqual([
      'models/weapons/attachments/vest_ui.dds',
      'models/weapons/attachments/vest_ui_small.dds',
    ]);
  });
});

describe('exported zip', () => {
  const project = () => {
    let p = createProject({ title: 'My Cool Mod', author: 'Me' });
    p = addItem(p, 'armor', {
      ...MOD_TYPES.armor.initial,
      name: 'Vest',
      ddsFile: fakeFile('vest_ui.dds', [9, 9, 9, 9]),
    });
    return p;
  };

  it('puts everything in one folder named after the mod', () => {
    const paths = zipEntries(project()).map((e) => e.path);
    expect(paths[0]).toBe('My_Cool_Mod/mod.xml');
    expect(paths.every((p) => p.startsWith('My_Cool_Mod/'))).toBe(true);
  });

  it('imports back from inside that folder, assets included', async () => {
    const zip = new JSZip();
    for (const { path, content } of zipEntries(project())) {
      zip.file(
        path,
        typeof content === 'string' ? content : await content.arrayBuffer(),
      );
    }
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const { details, items } = await readModFile({
      name: 'My_Cool_Mod.zip',
      arrayBuffer: async () => bytes.buffer,
    });
    expect(details.title).toBe('My Cool Mod');
    expect(items[0].form.name).toBe('Vest');
    expect(items[0].form.ddsFile.name).toBe('vest_ui.dds');
  });
});

describe('duplicating', () => {
  it('gives a duplicated squad its own class IDs, so the mod still exports', () => {
    const squad = {
      ...MOD_TYPES.squad.initial,
      name: 'SEALS',
      nameUI: 'Seals',
      classes: MOD_TYPES.squad.initial.classes.map((c) => ({
        ...c,
        name: 'SealsLead',
        nameUI: 'Lead',
      })),
    };
    let project = createProject({ title: 'Seals', author: 'Me' });
    project = addItem(project, 'squad', squad, 's1');
    project = duplicateItem(project, 's1', 's2');

    const copy = project.items[1].form;
    expect(copy.name).toBe('SEALS copy');
    expect(copy.classes[0].name).toBe('SealsLeadCopy');
    expect(validateProject(project).errors).toEqual([]);
  });
});
