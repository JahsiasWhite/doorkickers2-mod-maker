import { MOD_TYPES, getModType } from './index.js';
import { collectBinds } from './equipmentShared.js';
import { generateModXml } from './modInfo.js';
import { parseXml, validateXml } from '../xml/xmlUtils.js';

/* ---------- Sample forms, one per mod type ---------- */

const file = (name) => new File(['x'], name);

const SAMPLES = {
  armor: {
    ...MOD_TYPES.armor.initial,
    name: 'Heavy Vest',
    tooltip: 'Heavy vest',
    description: 'Stops rifle rounds',
    unlockCost: '3',
    img: 'data/models/equipment/armor_leveliv_ui.dds',
    bindTo: ['Rangers', 'BlackOps'],
    mobilityModifiers: [
      { label: 'moveSpeedModifierPercent', value: '-11' },
      { label: 'turnSpeedModifierPercent', value: '-2' },
    ],
    concealmentModifier: '-2',
    modifiableParams: [{ label: 'flinchResistance', value: '10' }],
    equipmentModifier: [{ label: 'readyTime', value: '+50' }],
    attackTypeModifier: [{ label: 'accuracyAdd', value: '-5' }],
    protectionArc: [
      {
        type: 'Front',
        degrees: '90',
        coveragePercent: '40',
        piercingProtectionLevel: '60',
      },
      {
        type: 'Back',
        degrees: '270',
        coveragePercent: '20',
        piercingProtectionLevel: '40',
      },
      {
        type: 'Side',
        degrees: '360',
        coveragePercent: '40',
        piercingProtectionLevel: '60',
      },
    ],
  },

  ammo: {
    ...MOD_TYPES.ammo.initial,
    name: '556_CUSTOM',
    tooltip: 'Custom 5.56',
    description: 'Hot loads',
    img: 'data/models/weapons/attachments/m855_ammo_ui.dds',
    bindTo: ['M4A1', 'MK 18 CIA BOps'],
    rps: '12.5',
    soundRadius: '40',
    impactForce: '2.0',
    silenced: true,
    dmgStart: '28',
    dmgEnd: '20',
    dmgStartDist: '0',
    dmgEndDist: '100',
    critChanceStart: '35',
    critChanceEnd: '15',
    critChanceStartDist: '0',
    critChanceEndDist: '45',
    armorPenStart: '50',
    armorPenEnd: '50',
    armorPenStartDist: '0',
    armorPenEndDist: '100',
  },

  scope: {
    ...MOD_TYPES.scope.initial,
    name: 'LPVO_10X',
    tooltip: 'LPVO 10x',
    description: 'Long range optic',
    unlockCost: '2',
    img: 'data/models/weapons/attachments/lpvo_6x_ui.dds',
    bindTo: ['M4A1'],
    renderObject3D: {
      model: 'data/models/weapons/attachments/scope_lpvo_6x.khm',
      attachSlot: 'optics_socket',
      diffuseTex: 'data/models/weapons/attachments/scope_lpvo_6x.dds',
    },
    mobilityModifiers: [{ label: 'turnSpeedModifierPercent', value: '-3' }],
    concealmentModifier: '-1',
    equipmentModifier: [
      { label: 'reloadTime', value: '+150' },
      { label: 'changeOutTime', value: '+100' },
    ],
    attackTypeModifier: [{ label: 'minAimTime2', value: '-40' }],
  },

  firearm: {
    ...MOD_TYPES.firearm.initial,
    name: 'MP5 Custom',
    tooltip: 'MP5',
    description: 'Custom SMG',
    unlockCost: '4',
    category: 'rifle',
    img: 'data/models/weapons/mp5a3_ui.dds',
    bindToClasses: ['Assault'],
    bindToAmmo: ['919FMJM882_Mp5SDSMG'],
    bindToScopes: ['IronSights', 'Holosight'],
    renderObject3D: {
      model: 'data/models/weapons/mp5a3.khm',
      attachSlot: 'prop_front_rifle',
      diffuseTex: 'data/models/weapons/mp5a3.dds',
    },
    mobilityModifiers: [{ label: 'moveSpeedModifierPercent', value: '-2' }],
    modifiableParams: [
      { label: 'roundsPerMagazine', value: '30' },
      { label: 'reloadTime', value: '2700' },
    ],
    params: [
      { label: 'caliberInfoText', value: '@firearm_caliber_9x19_name' },
      { label: 'ai_stopWhenShooting', value: 'false' },
    ],
  },

  humanParams: {
    ...MOD_TYPES.humanParams.initial,
    humanParams: [
      { label: 'crouchDownTimeMsec', value: '250' },
      { label: 'meleeStartDistance', value: '1.0' },
    ],
  },

  soundRanges: {
    ...MOD_TYPES.soundRanges.initial,
    soundRanges: [
      { label: 'doorKick', value: '9.0' },
      { label: 'running', value: '3.0' },
    ],
  },

  xpTables: {
    ...MOD_TYPES.xpTables.initial,
    xpTables: [
      { label: 'kills', value: '150' },
      { label: 'mission3Star', value: '900' },
    ],
  },

  textures: {
    ...MOD_TYPES.textures.initial,
    parallaxSpeedX: 0.5,
    mouseScaleX: -1,
    mouseScaleY: 0.003,
    bgImages: [
      MOD_TYPES.textures.initial.bgImages[0],
      {
        xLoc: 0,
        yLoc: 0.5,
        xSpeed: 1,
        ySpeed: 0,
        bgFile: file('sky.dds'),
        bgPath: 'sky.dds',
        anim: true,
        animSpeed: -0.01,
        animX: 1,
        animY: 0,
      },
    ],
  },

  soundtrack: {
    ...MOD_TYPES.soundtrack.initial,
    files: {
      mainMenuMusic: { file: file('menu.ogg'), filePath: 'menu.ogg' },
      soundtracks: [
        { file: file('a.ogg'), filePath: 'a.ogg' },
        { file: file('b.ogg'), filePath: 'b.ogg' },
      ],
      winSounds: [{ file: file('win.ogg'), filePath: 'win.ogg' }],
      loseSounds: [],
    },
  },

  squad: {
    ...MOD_TYPES.squad.initial,
    name: 'SHADOW TEAM',
    nameUI: 'Shadow Team',
    description: 'Quiet professionals',
    classes: MOD_TYPES.squad.initial.classes.map((c) => ({
      ...c,
      id: 'c1',
      name: 'ShadowLead',
      nameUI: 'Lead',
    })),
  },
};

// Generates XML, then imports it back the way the Import button does
const roundTrip = async (form) => {
  const modType = getModType(form.type);
  const doc = parseXml(modType.generate(form));
  const ctx = { docs: [doc], binds: collectBinds([doc]), loadFile: null };
  const node = doc.getElementsByTagName(modType.importTag)[0];
  return { ...modType.initial, ...(await modType.fromXml(node, ctx)) };
};

describe.each(Object.keys(MOD_TYPES))('%s', (type) => {
  const modType = MOD_TYPES[type];
  const sample = SAMPLES[type];

  it('has a sample form for testing', () => {
    expect(sample).toBeDefined();
  });

  it('generates valid XML from its initial values', () => {
    expect(validateXml(modType.generate(modType.initial))).toBeNull();
  });

  it('generates valid XML that matches the snapshot', () => {
    const xml = modType.generate(sample);
    expect(validateXml(xml)).toBeNull();
    expect(xml).toMatchSnapshot();
  });

  it('puts its output somewhere in the mod', () => {
    expect(modType.outputPath(sample)).toMatch(/^[\w/.-]+\.xml$/);
  });

  if (modType.fromXml) {
    it('survives an export -> import -> export round trip', async () => {
      const reimported = await roundTrip(sample);
      expect(modType.generate(reimported)).toBe(modType.generate(sample));
    });
  }
});

describe('equipment details', () => {
  it('escapes user text so odd names still make valid XML', async () => {
    const name = `Bob's "Heavy" Vest <IV> & co`;
    const form = { ...SAMPLES.armor, name };
    const xml = MOD_TYPES.armor.generate(form);
    expect(validateXml(xml)).toBeNull();
    expect((await roundTrip(form)).name).toBe(name);
  });

  it('quotes unlockCost', () => {
    expect(MOD_TYPES.armor.generate(SAMPLES.armor)).toContain('unlockCost="3"');
  });

  it('keeps negative concealment and drops zero', () => {
    expect(MOD_TYPES.scope.generate(SAMPLES.scope)).toContain(
      '<ConcealmentModifier add="-1"/>',
    );
    expect(
      MOD_TYPES.scope.generate({ ...SAMPLES.scope, concealmentModifier: 0 }),
    ).not.toContain('ConcealmentModifier');
  });

  it('closes ammo with </Ammo> and quotes silenced', () => {
    const xml = MOD_TYPES.ammo.generate(SAMPLES.ammo);
    expect(xml).toContain('</Ammo>');
    expect(xml).toContain('silenced="1"');
    expect(
      MOD_TYPES.ammo.generate({ ...SAMPLES.ammo, silenced: false }),
    ).not.toContain('silenced');
  });

  it('reads silenced from older checklist-style drafts', () => {
    const xml = MOD_TYPES.ammo.generate({
      ...SAMPLES.ammo,
      silenced: [{ label: 'Silent shooting', value: 1 }],
    });
    expect(xml).toContain('silenced="1"');
  });

  it('uses an uploaded icon over the imported icon path', () => {
    const form = { ...SAMPLES.armor, ddsFile: file('new_icon.dds') };
    expect(MOD_TYPES.armor.generate(form)).toContain(
      'img="data/models/weapons/attachments/new_icon.dds"',
    );
    expect(MOD_TYPES.armor.assets(form)).toEqual([
      { path: 'models/weapons/attachments/new_icon.dds', file: form.ddsFile },
    ]);
  });

  it('makes a safe file name from the item name', () => {
    expect(
      MOD_TYPES.armor.outputPath({ ...SAMPLES.armor, name: 'My Vest/IV?' }),
    ).toBe('equipment/armor_My_Vest_IV_.xml');
  });

  it('uses an uploaded firearm model and ships it in the zip', () => {
    const form = {
      ...SAMPLES.firearm,
      model3D: file('gun.khm'),
      model3DTexture: file('gun.dds'),
    };
    const xml = MOD_TYPES.firearm.generate(form);
    expect(xml).toContain('model="data/models/weapons/gun.khm"');
    expect(xml).toContain('diffuseTex="data/models/weapons/gun.dds"');
    expect(MOD_TYPES.firearm.assets(form).map((a) => a.path)).toEqual([
      'models/weapons/gun.khm',
      'models/weapons/gun.dds',
    ]);
  });

  it('includes uploaded music and background layers in the zip', () => {
    expect(
      MOD_TYPES.soundtrack.assets(SAMPLES.soundtrack).map((a) => a.path),
    ).toEqual([
      'sounds/music/menu.ogg',
      'sounds/music/a.ogg',
      'sounds/music/b.ogg',
      'sounds/music/win.ogg',
    ]);
    expect(
      MOD_TYPES.textures.assets(SAMPLES.textures).map((a) => a.path),
    ).toEqual(['textures/gui/sky.dds']);
  });
});

/* ---------- Importing game-style XML ---------- */

// Shaped like the game's data/equipment files
const GAME_XML = `
<Equipment>
  <Bind eqp="MP5A">
    <to name="Assault"/>
    <to name="919FMJM882_MP5"/>
    <to name="IronSights"/>
    <to name="Custom Scope"/>
  </Bind>
  <Firearm name="MP5A" inventoryBinding="PrimaryWeapon" category="rifle" unlockCost="4"
      tooltip="@firearm_mp5a_name" description="@firearm_mp5a_desc"
      img="data/models/weapons/mp5a3_ui.dds" animationSet="rifle">
    <MobilityModifiers moveSpeedModifierPercent="-2" turnSpeedModifierPercent="0"/>
    <RenderObject3D model="data/models/weapons/mp5a3.khm" attachSlot="prop_front_rifle" skipGOSSAO="true" diffuseTex="data/models/weapons/mp5a3.dds"/>
    <ModifiableParams roundsPerMagazine="30" reloadTime="2700"/>
    <Params caliberInfoText="@firearm_caliber_9x19_name" ai_rangeMax="25.0"/>
    <AttackTypes>
      <AttackType name="Rangers_SMGAutoFire" rangeMeters="4" disabled="true"/>
      <AttackType name="Rangers_CarbineAimedFire" rangeMeters="20"/>
    </AttackTypes>
    <Sounds>
      <Fire name="mp5a_fire"/>
    </Sounds>
  </Firearm>
  <Scope name="Custom Scope" inventoryBinding="PrimaryWeaponScope" tooltip="t" description="d">
    <Params/>
  </Scope>
  <Ammo name="919FMJM882_MP5" tooltip="t" description="d">
    <Params roundsPerSecond="13" audibleSoundRadius="35" physicsImpactForce="1.5" silenced="1">
      <Damage start="22" end="12" startDist="0" endDist="50"/>
      <CriticalChancePercent start="20" end="10" startDist="0" endDist="30"/>
      <ArmorPenetration start="10" end="0" startDist="0" endDist="30"/>
    </Params>
  </Ammo>
</Equipment>`;

const importFromGameXml = async (type, name) => {
  const modType = getModType(type);
  const doc = parseXml(GAME_XML);
  const ctx = { docs: [doc], binds: collectBinds([doc]), loadFile: null };
  const node = Array.from(doc.getElementsByTagName(modType.importTag)).find(
    (n) => n.getAttribute('name') === name,
  );
  return { ...modType.initial, ...(await modType.fromXml(node, ctx)) };
};

describe('importing game XML', () => {
  it('sorts a firearm binding into classes, ammo and scopes', async () => {
    const form = await importFromGameXml('firearm', 'MP5A');
    expect(form.bindToClasses).toEqual(['Assault']);
    expect(form.bindToAmmo).toEqual(['919FMJM882_MP5']);
    expect(form.bindToScopes).toEqual(['IronSights', 'Custom Scope']);
    expect(form.animationSet).toBe('rifle');
  });

  it("keeps a firearm's attack types, sounds and model instead of the defaults", async () => {
    const form = await importFromGameXml('firearm', 'MP5A');
    const xml = MOD_TYPES.firearm.generate(form);
    expect(validateXml(xml)).toBeNull();
    expect(xml).toContain('Rangers_SMGAutoFire');
    expect(xml).toContain('mp5a_fire');
    expect(xml).not.toContain('Rangers_URGIRapidFireMed');
    expect(xml).toContain('model="data/models/weapons/mp5a3.khm"');
  });

  it('finds the firearms an ammo type is bound to', async () => {
    const form = await importFromGameXml('ammo', '919FMJM882_MP5');
    expect(form.bindTo).toEqual(['MP5A']);
    expect(form.silenced).toBe(true);
    expect(form.dmgStart).toBe('22');
    expect(form.critChanceEndDist).toBe('30');
  });
});

describe('mod.xml', () => {
  it('escapes the mod details', () => {
    const xml = generateModXml({
      title: 'A "great" mod',
      description: 'Guns & gear',
      author: 'Me <3',
    });
    expect(validateXml(xml)).toBeNull();
    const mod = parseXml(xml).documentElement;
    expect(mod.getAttribute('title')).toBe('A "great" mod');
    expect(mod.getAttribute('description')).toBe('Guns & gear');
    expect(mod.getAttribute('author')).toBe('Me <3');
  });
});
