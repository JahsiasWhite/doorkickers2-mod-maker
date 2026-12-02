import JSZip from 'jszip';
import {
  addItem,
  buildProjectFiles,
  createProject,
  duplicateItem,
  exportFileName,
  removeItem,
  updateItem,
  validateProject,
} from './projectModel.js';
import { readModFile } from './projectZip.js';
import { MOD_TYPES } from '../modTypes/index.js';
import { parseXml, validateXml } from '../xml/xmlUtils.js';

// jsdom's File has no arrayBuffer(), so tests use a stand-in with the parts we need
const fakeFile = (name, bytes = [1, 2, 3]) => ({
  name,
  size: bytes.length,
  arrayBuffer: async () => new Uint8Array(bytes).buffer,
});

const armor = (fields = {}) => ({
  ...MOD_TYPES.armor.initial,
  name: 'Heavy Vest',
  bindTo: ['Rangers'],
  ...fields,
});

const ammo = (fields = {}) => ({
  ...MOD_TYPES.ammo.initial,
  name: '556_HOT',
  bindTo: ['M4A1'],
  ...fields,
});

const readyProject = () => {
  let project = createProject({ title: 'My Mod', author: 'Me' });
  project = addItem(project, 'armor', armor(), 'a1');
  project = addItem(project, 'ammo', ammo(), 'a2');
  return project;
};

describe('project items', () => {
  it('adds, updates and removes items', () => {
    let project = readyProject();
    expect(project.items.map((i) => i.id)).toEqual(['a1', 'a2']);

    project = updateItem(project, 'a1', (form) => ({
      ...form,
      name: 'Light Vest',
    }));
    expect(project.items[0].form.name).toBe('Light Vest');

    project = updateItem(project, 'a2', ammo({ name: 'replaced' }));
    expect(project.items[1].form.name).toBe('replaced');

    project = removeItem(project, 'a1');
    expect(project.items.map((i) => i.id)).toEqual(['a2']);
  });

  it('duplicates an item right after the original with a new name', () => {
    const project = duplicateItem(readyProject(), 'a1', 'copy');
    expect(project.items.map((i) => i.id)).toEqual(['a1', 'copy', 'a2']);
    expect(project.items[1].form.name).toBe('Heavy Vest copy');
  });
});

describe('validateProject', () => {
  const messages = (project) =>
    validateProject(project).errors.map((e) => e.message);

  it('accepts a complete project', () => {
    expect(validateProject(readyProject())).toEqual({
      errors: [],
      warnings: [],
    });
  });

  it('needs items, a title and an author', () => {
    expect(messages(createProject())).toEqual([
      'Add at least one item.',
      'Give the mod a title.',
      'Add an author name.',
    ]);
  });

  it('flags unnamed equipment', () => {
    const project = addItem(
      readyProject(),
      'scope',
      MOD_TYPES.scope.initial,
      's1',
    );
    const { errors } = validateProject(project);
    expect(errors).toEqual([
      { itemId: 's1', message: 'A Scope item has no name.' },
    ]);
  });

  it('flags two items with the same name', () => {
    const project = addItem(readyProject(), 'scope', {
      ...MOD_TYPES.scope.initial,
      name: 'Heavy Vest',
    });
    expect(messages(project)).toEqual([
      'Two items are named "Heavy Vest". Equipment names must be unique.',
    ]);
  });

  it('flags items that would write the same file', () => {
    let project = addItem(
      readyProject(),
      'armor',
      armor({ name: 'Heavy/Vest' }),
    );
    expect(messages(project)[0]).toMatch(/would overwrite/);

    project = addItem(
      readyProject(),
      'humanParams',
      MOD_TYPES.humanParams.initial,
    );
    project = addItem(project, 'humanParams', MOD_TYPES.humanParams.initial);
    expect(messages(project)).toEqual([
      'The mod has more than one Human Parameters. Keep just one.',
    ]);
  });

  it('warns when an item replaces a built-in one', () => {
    const project = addItem(readyProject(), 'scope', {
      ...MOD_TYPES.scope.initial,
      name: 'Holosight',
    });
    expect(validateProject(project).warnings[0].message).toMatch(
      /same name as a built-in item/,
    );
  });
});

describe('buildProjectFiles', () => {
  it('writes mod.xml, every item and their assets into one mod', () => {
    let project = readyProject();
    project = updateItem(project, 'a1', (form) => ({
      ...form,
      ddsFile: fakeFile('vest_ui.dds'),
    }));
    project = addItem(project, 'xpTables', {
      ...MOD_TYPES.xpTables.initial,
      xpTables: [{ label: 'kills', value: '200' }],
    });
    project = {
      ...project,
      details: { ...project.details, image: fakeFile('Preview.PNG') },
    };

    const files = buildProjectFiles(project);
    expect(files.map((f) => f.path)).toEqual([
      'mod.xml',
      'mod_image.png',
      'equipment/armor_Heavy_Vest.xml',
      'models/weapons/attachments/vest_ui.dds',
      'equipment/ammo_556_HOT.xml',
      'gameplay_settings/xp_tables.xml',
    ]);

    files
      .filter((f) => typeof f.content === 'string')
      .forEach((f) => expect(validateXml(f.content)).toBeNull());
    const mod = parseXml(files[0].content).documentElement;
    expect(mod.getAttribute('title')).toBe('My Mod');
  });

  it('includes a shared asset only once', () => {
    let project = readyProject();
    const icon = fakeFile('shared.dds');
    project = updateItem(project, 'a1', (f) => ({ ...f, ddsFile: icon }));
    project = updateItem(project, 'a2', (f) => ({ ...f, ddsFile: icon }));
    const paths = buildProjectFiles(project).map((f) => f.path);
    expect(
      paths.filter((p) => p === 'models/weapons/attachments/shared.dds'),
    ).toHaveLength(1);
  });

  it('warns when two different same-size files share a path', () => {
    let project = readyProject();
    const first = { ...fakeFile('shared.dds'), lastModified: 1 };
    const second = { ...fakeFile('shared.dds'), lastModified: 2 };
    project = updateItem(project, 'a1', (f) => ({ ...f, ddsFile: first }));
    project = updateItem(project, 'a2', (f) => ({ ...f, ddsFile: second }));
    const { warnings } = validateProject(project);
    expect(warnings.some((w) => /both upload a different/.test(w.message))).toBe(
      true,
    );
  });

  it('names the zip after the mod', () => {
    expect(exportFileName(readyProject())).toBe('My_Mod.zip');
    expect(exportFileName(createProject())).toBe('mod.zip');
  });
});

describe('importing a whole mod', () => {
  it('reads back every item and the mod details from an exported zip', async () => {
    const project = readyProject();
    const zip = new JSZip();
    for (const { path, content } of buildProjectFiles(project)) {
      zip.file(path, content);
    }
    const bytes = await zip.generateAsync({ type: 'uint8array' });

    const imported = await readModFile({
      name: 'my_mod.zip',
      arrayBuffer: async () => bytes.buffer,
    });

    expect(imported.details).toEqual({
      title: 'My Mod',
      author: 'Me',
      description: '',
    });
    expect(imported.items.map((i) => [i.type, i.form.name])).toEqual([
      ['armor', 'Heavy Vest'],
      ['ammo', '556_HOT'],
    ]);

    // Same XML comes back out
    imported.items.forEach((item, i) => {
      const original = project.items[i];
      expect(MOD_TYPES[item.type].generate(item.form)).toBe(
        MOD_TYPES[original.type].generate(original.form),
      );
    });
  });
});
