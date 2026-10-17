import JSZip from 'jszip';
import { MOD_TYPES, generatedFiles } from './index.js';
import { collectBinds } from './equipmentShared.js';
import gameData from '../constants/gameData.json';
import { parseXml, validateXml } from '../xml/xmlUtils.js';
import {
  addItem,
  buildProjectFiles,
  createProject,
  validateProject,
} from '../project/projectModel.js';
import { readModFile } from '../project/projectZip.js';

const { firearm, armor } = MOD_TYPES;

const gun = (fields = {}) => ({
  ...firearm.initial,
  name: 'Raider SMG',
  tooltip: 'Raider SMG',
  description: 'Fast and light.\nLoud.',
  bindToClasses: ['Assault'],
  ...fields,
});

const filesByPath = (form) =>
  Object.fromEntries(generatedFiles(form).map((f) => [f.path, f.content]));

const importFrom = async (xml, type, name, strings = {}) => {
  const doc = parseXml(xml);
  const ctx = {
    docs: [doc],
    binds: collectBinds([doc]),
    strings,
    loadFile: null,
  };
  const node = Array.from(
    doc.getElementsByTagName(MOD_TYPES[type].importTag),
  ).find((n) => n.getAttribute('name') === name);
  return {
    ...MOD_TYPES[type].initial,
    ...(await MOD_TYPES[type].fromXml(node, ctx)),
  };
};

describe('localization strings', () => {
  it('writes plain text to a strings file and references it by key', () => {
    const files = filesByPath(gun());
    const xml = files['equipment/firearm_Raider_SMG.xml'];
    expect(xml).toContain('tooltip="@mod_firearm_raider_smg_name"');
    expect(xml).toContain('description="@mod_firearm_raider_smg_desc"');
    expect(files['localization/mod_firearm_raider_smg.txt']).toBe(
      '# Raider SMG\n' +
        '@mod_firearm_raider_smg_name=Raider SMG\n' +
        '@mod_firearm_raider_smg_desc=Fast and light.\\nLoud.\n',
    );
  });

  it("keeps the game's @keys as they are and writes no strings file", () => {
    const files = filesByPath(
      gun({ tooltip: '@firearm_mp5a_name', description: '@firearm_mp5a_desc' }),
    );
    expect(Object.keys(files)).toEqual(['equipment/firearm_Raider_SMG.xml']);
    expect(files['equipment/firearm_Raider_SMG.xml']).toContain(
      'tooltip="@firearm_mp5a_name"',
    );
  });

  it('localizes custom caliber and fire mode text', () => {
    const form = gun({
      params: [
        { label: 'caliberInfoText', value: '4.6x30mm' },
        {
          label: 'operationInfoText',
          value: '@firearm_operation_semifull_name',
        },
      ],
    });
    const files = filesByPath(form);
    expect(files['equipment/firearm_Raider_SMG.xml']).toContain(
      'caliberInfoText="@mod_firearm_raider_smg_caliber"',
    );
    expect(files['equipment/firearm_Raider_SMG.xml']).toContain(
      'operationInfoText="@firearm_operation_semifull_name"',
    );
    expect(files['localization/mod_firearm_raider_smg.txt']).toContain(
      '@mod_firearm_raider_smg_caliber=4.6x30mm',
    );
  });

  it('applies to every equipment type', () => {
    const files = filesByPath({
      ...armor.initial,
      name: 'Vest',
      tooltip: 'Plate vest',
    });
    expect(files['localization/mod_armor_vest.txt']).toContain(
      '@mod_armor_vest_name=Plate vest',
    );
  });

  it('turns keys back into text when importing a mod that has its strings', async () => {
    const form = gun();
    const files = filesByPath(form);
    const strings = Object.fromEntries(
      files['localization/mod_firearm_raider_smg.txt']
        .split('\n')
        .filter((l) => l.startsWith('@'))
        .map((l) => l.split(/=(.*)/s).slice(0, 2)),
    );
    const imported = await importFrom(
      files['equipment/firearm_Raider_SMG.xml'],
      'firearm',
      'Raider SMG',
      strings,
    );
    expect(imported.tooltip).toBe('Raider SMG');
    expect(imported.description).toBe('Fast and light.\nLoud.');
  });
});

describe('firearm editor data', () => {
  it('uses only attack types that exist in the game by default', () => {
    const known = new Set(gameData.attackTypes.map((a) => a.name));
    firearm.initial.attackTypes.forEach((at) =>
      expect(known.has(at.name)).toBe(true),
    );
  });

  it('writes attack types, muzzle flash and sounds from the form', () => {
    const xml = firearm.generate(
      gun({
        attackTypes: [
          { name: 'Rangers_RapidFire', rangeMeters: '7' },
          {
            name: 'Rangers_CarbineAimedFire',
            rangeMeters: '9999',
            disabled: true,
          },
        ],
        muzzleFlash: {
          lightTemplate: 'ShotLightLarge',
          tracerTemplate: 'Tracer_Pistol',
          flares: ['FX_A', '', 'FX_B'],
        },
        sounds: { Fire: 'mp5a_fire', Equip: 'smg_eqp', Reload: '' },
      }),
    );
    expect(validateXml(xml)).toBeNull();
    expect(xml).toContain(
      '<AttackTypes>\n' +
        '      <AttackType name="Rangers_RapidFire" rangeMeters="7"/>\n' +
        '      <AttackType name="Rangers_CarbineAimedFire" rangeMeters="9999" disabled="true"/>\n' +
        '    </AttackTypes>',
    );
    expect(xml).toContain(
      '<MuzzleFlash lightTemplate="ShotLightLarge" tracerTemplate="Tracer_Pistol">\n' +
        '      <Flare particles="FX_A"/>\n' +
        '      <Flare particles="FX_B"/>\n' +
        '    </MuzzleFlash>',
    );
    // sounds follow the game's slot order, empty slots are left out
    expect(xml).toContain(
      '<Sounds>\n      <Equip name="smg_eqp"/>\n      <Fire name="mp5a_fire"/>\n    </Sounds>',
    );
  });

  it('puts new attack types in their own file', () => {
    const form = gun({
      attackTypes: [{ name: 'Raider_Burst', rangeMeters: '9999' }],
      customAttackTypes: [
        {
          name: 'Raider_Burst',
          params: [
            { label: 'minAimTime', value: '300' },
            { label: 'maxShots', value: '3' },
          ],
        },
      ],
    });
    const files = filesByPath(form);
    const attackFile = files['equipment/firearm_Raider_SMG_attacktypes.xml'];
    expect(validateXml(attackFile)).toBeNull();
    expect(attackFile).toBe(
      '<FirearmAttackTypes>\n' +
        '  <AttackType name="Raider_Burst">\n' +
        '    <ModifiableParams minAimTime="300" maxShots="3"/>\n' +
        '  </AttackType>\n' +
        '</FirearmAttackTypes>',
    );
  });

  it('uses the inventory slot to place an uploaded model', () => {
    const model = { name: 'raider.khm' };
    expect(firearm.generate(gun({ model3D: model }))).toContain(
      'attachSlot="prop_front_rifle"',
    );
    expect(
      firearm.generate(
        gun({ model3D: model, inventoryBinding: 'SecondaryWeapon' }),
      ),
    ).toContain('attachSlot="prop_sidearm"');
    expect(
      firearm.generate(
        gun({ model3D: model, modelAttachSlot: 'prop_back_rifle' }),
      ),
    ).toContain('attachSlot="prop_back_rifle"');
  });
});

const GAME_GUN = `
<Equipment>
  <Bind eqp="MP5A"><to name="Assault"/></Bind>
  <Firearm name="MP5A" inventoryBinding="PrimaryWeapon" category="rifle" tooltip="@firearm_mp5a_name">
    <ModifiableParams roundsPerMagazine="30" reloadTime="2700"/>
    <Params caliberInfoText="@firearm_caliber_9x19_name" ai_rangeMax="25.0"/>
    <AttackTypes>
      <AttackType name="Rangers_SMGAutoFire" rangeMeters="4" disabled="true"/>
      <AttackType name="Rangers_CarbineAimedFire" rangeMeters="20"/>
    </AttackTypes>
    <AttackTypesSuppressiveFire>
      <AttackType name="AreaSuppression_LAMG" rangeMeters="9999"/>
    </AttackTypesSuppressiveFire>
    <MuzzleFlash lightTemplate="ShotLightLarge" tracerTemplate="Tracer_Rifle">
      <Flare particles="FX_MUZZLE_FLASH_PISTOL_01"/>
    </MuzzleFlash>
    <Sounds>
      <Equip name="smg_eqp"/>
      <Fire name="mp5a_fire"/>
    </Sounds>
  </Firearm>
</Equipment>`;

describe('importing a game firearm', () => {
  it('fills the structured editor fields', async () => {
    const form = await importFrom(GAME_GUN, 'firearm', 'MP5A');
    expect(form.attackTypes).toEqual([
      { name: 'Rangers_SMGAutoFire', rangeMeters: '4', disabled: true },
      { name: 'Rangers_CarbineAimedFire', rangeMeters: '20' },
    ]);
    expect(form.muzzleFlash).toEqual({
      lightTemplate: 'ShotLightLarge',
      tracerTemplate: 'Tracer_Rifle',
      flares: ['FX_MUZZLE_FLASH_PISTOL_01'],
    });
    expect(form.sounds).toEqual({ Equip: 'smg_eqp', Fire: 'mp5a_fire' });
    expect(form.tooltip).toBe('@firearm_mp5a_name');
  });

  it('remembers the original stats to compare against', async () => {
    const form = await importFrom(GAME_GUN, 'firearm', 'MP5A');
    expect(form.baseline.name).toBe('MP5A');
    expect(form.baseline.modifiableParams).toEqual([
      { label: 'roundsPerMagazine', value: '30' },
      { label: 'reloadTime', value: '2700' },
    ]);
  });

  it('keeps sections the editor does not handle yet', async () => {
    const xml = firearm.generate(await importFrom(GAME_GUN, 'firearm', 'MP5A'));
    expect(validateXml(xml)).toBeNull();
    expect(xml).toContain('<AttackTypesSuppressiveFire>');
    expect(xml.match(/<AttackTypes>/g)).toHaveLength(1);
    expect(xml.match(/<Sounds>/g)).toHaveLength(1);
  });
});

describe('a weapon mod end to end', () => {
  it('exports gun, attack type and strings, then imports them back the same', async () => {
    const form = gun({
      attackTypes: [{ name: 'Raider_Burst', rangeMeters: '9999' }],
      customAttackTypes: [
        { name: 'Raider_Burst', params: [{ label: 'maxShots', value: '3' }] },
      ],
    });
    let project = createProject({ title: 'Raider', author: 'Me' });
    project = addItem(project, 'firearm', form, 'g1');
    expect(validateProject(project).errors).toEqual([]);

    const files = buildProjectFiles(project);
    expect(files.map((f) => f.path)).toEqual([
      'mod.xml',
      'equipment/firearm_Raider_SMG.xml',
      'equipment/firearm_Raider_SMG_attacktypes.xml',
      'localization/mod_firearm_raider_smg.txt',
    ]);

    const zip = new JSZip();
    files.forEach(({ path, content }) => zip.file(path, content));
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const imported = await readModFile({
      name: 'raider.zip',
      arrayBuffer: async () => bytes.buffer,
    });

    const [item] = imported.items;
    expect(item.form.tooltip).toBe('Raider SMG');
    expect(item.form.customAttackTypes).toEqual(form.customAttackTypes);
    expect(filesByPath(item.form)).toEqual(filesByPath(form));
  });
});
