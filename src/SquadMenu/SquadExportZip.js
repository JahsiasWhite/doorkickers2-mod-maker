import React, { useState } from 'react';
import JSZip from 'jszip';
import SingleInput from '../components/SingleInput.js';
import SingleFileUpload from '../components/SingleFileUpload.js';

// XML Generators
const generateModXML = (modDetails) => {
  return `<!--
"title" uniquely identifies the mod name in Steam Workshop. Once published to workshop, the mod name can no longer be changed.
"description" can be whatever
"author" creator(s)
"tags" only show up in Steam Workshop. comma-separated values. preferably one of:
	Missions,Campaign,New Unit,UI,Equipment,Sound,Translation,Total Conversion,Other
"gameVersion" game version with which the mod is compatible (if the game says we're at 0.35 gameVersion="35". If the game says 1.24 gameVersion="124")
"changeNotes" only used when updating an already published mod, redundant otherwise
"languageMod" should only be valid if this adds a new language to the game, in which case it will show up in the Languages options list
-->
<Mod
	title="${modDetails.title}"
	description="${modDetails.description}"
	author="${modDetails.author}"
	tags="New Unit"
	changeNotes=""
	languageMod=""
	gameVersion="100"
/>
`;
};

const generateHumansXML = (squadForm) => {
  const entities = squadForm.classes
    .map((cls) => {
      const entityName = `${cls.name}TemplateHuman`;
      return `	<Entity name="${entityName}" type="Human" editorAutoHeight="false">
		<RenderObject3D model="${cls.model}" diffuseTex="${cls.modelTex}"/>
		<RenderObject3D model="${cls.helmetModel}" diffuseTex="${cls.helmetTex}">
			<Specular shininess="8" intensity="1.3"/>
		</RenderObject3D>
		<RenderObject3D model="${cls.vestModel}" diffuseTex="${cls.vestTex}"/>
		<Breakable template="GenericTrooperGibs" breakOnDamage="explosive" deleteOnDeath="false"/>
		<PhysicalParams health="${cls.health}"/>
		<Human type="GoodGuy"
			unit="${squadForm.name}"
			class="${cls.name}">

      <!-- default ID, only visible in editor -->
			<Id name="${entityName}" portrait="data/textures/portraits/ranger2.dds" gender="0" voicePack="${cls.voicePack}"/>
			<FOV degrees="${cls.fovDegrees}" distanceMeters="${cls.fovDistance}" eyeRadiusMeters="0.6"/>
			<Brain suppressionRecovery="${cls.suppressionRecovery}"/>

      <!-- mobility can be changed by the current equipment, in the specified range -->
			<Mobility>
				<MoveSpeed min="${cls.moveSpeedMin}" defaultMetersPerSec="${cls.moveSpeedDefault}" max="${cls.moveSpeedMax}"/>
				<TurnSpeed min="${cls.turnSpeedMin}" defaultMetersPerSec="${cls.turnSpeedDefault}" max="${cls.turnSpeedMax}"/>
			</Mobility>

      <!-- default inventory -->
			<Equipment>
${cls.defaultEquipment.map((item) => `				<Item name="${item}"/>`).join('\n')}
			</Equipment>
		</Human>
	</Entity>`;
    })
    .join('\n\n');

  return `<Entities>
${entities}
</Entities>
`;
};

const generateBindsXML = (squadForm) => {
  const categoryBinds = squadForm.equipmentCategories
    .map((cat) => `	<Bind eqp="${cat}" to="${squadForm.name}"/>`)
    .join('\n');

  const itemBinds = squadForm.equipmentItems
    .map((item) => `	<Bind eqp="${item}" to="${squadForm.name}"/>`)
    .join('\n');

  return `<Equipment>
<!--
	Equipment bindings for ${squadForm.name}
	This allows the unit to use the specified equipment categories and items.
-->

<!-- Equipment Categories -->
${categoryBinds}

<!-- Individual Equipment Items -->
${itemBinds}

</Equipment>
`;
};

const generateDeployXML = (squadForm) => {
  // Calculate slot layout based on classes
  let slotIndex = 0;
  const classLayouts = squadForm.classes.map((cls, classIndex) => {
    const numRows = Math.ceil(cls.numSlots / 4);
    const slots = [];

    for (let row = 0; row < numRows; row++) {
      const slotsInRow = Math.min(4, cls.numSlots - row * 4);
      const rowSlots = [];
      for (let col = 0; col < slotsInRow; col++) {
        rowSlots.push(`				<StaticImage name="#slot${slotIndex}" origin="${col * 90} 0">
					<RenderObject2D texture="data/textures/gui/deploy/deploy_trooperbackground_01.tga"/>
				</StaticImage>`);
        slotIndex++;
      }
      slots.push(`			<Item origin="${-45 * (slotsInRow - 1)} ${-70 * row + 23}">
${rowSlots.join('\n')}
			</Item>`);
    }

    const height = 148 + (numRows - 1) * 93;
    const isFirstClass = classIndex === 0;
    const sizeX = isFirstClass ? 380 : 184;

    return `	<StaticImage name="${cls.name}" origin="${isFirstClass ? '0 -120' : `${(classIndex - 1) * 196 - 98} -330`}">
		<RenderObject2D texture="data/textures/gui/square.tga" sizeX="${sizeX}" sizeY="${height}" color="211e1dcc"/>

		<StaticImage name="#ClassHeader" origin="0 0" align="t">
			<RenderObject2D texture="data/textures/gui/square.tga" sizeX="${sizeX}" sizeY="46" color="cb893e"/>
		</StaticImage>
		<StaticImage origin="0 0" align="lt">
			<RenderObject2D texture="data/textures/gui/deploy/deploy_class_diagonalbars.dds" color="0c0b0b33"/>
		</StaticImage>
		<StaticImage name="#ClassBackgroundLeftBar" origin="-16 0" align="lt">
			<RenderObject2D texture="data/textures/gui/square.tga" sizeX="8" sizeY="${height}" color="f97b0380"/>
		</StaticImage>

		<StaticText  name="#ClassName" origin="-6 ${isFirstClass ? 98 : 50}" text="" align="r" font="header_4" textColor="211e1d"/>
		<StaticImage name="#ClassIcon" origin="8 ${isFirstClass ? 98 : 50}" align="l">
			<RenderObject2D texture="${cls.iconTex.replace('class_icon_', 'class_name_icon_')}"/>
		</StaticImage>

${slots.join('\n')}
	</StaticImage>`;
  });

  return `<GUIItems>

<!--
	This EventActionBatch triggers an OnOpen event to add the unit to deploy.xml at startup
-->
<EventActionBatch name="GAME_GUI_LOADTIME_ACTIONS">
	<Action type="Show" target="${squadForm.name}"/>
</EventActionBatch>

<Item name="${squadForm.name}" origin="0 -312" hidden="true" align="rt" sizeX="380">
	<OnOpen>
		<Action type="AddMeToParent" target="#unit_header"/>
	</OnOpen>

${classLayouts.join('\n\n')}
</Item>
</GUIItems>
`;
};

const generateUnitXML = (squadForm) => {
  const prefix = squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '');

  const classesXML = squadForm.classes
    .map(
      (cls) =>
        `            <Class name="${cls.name}" nameUI="${cls.nameUI}" description="${cls.description}" numSlots="${cls.numSlots}" supply="${cls.supply}" iconTex="${cls.iconTex}" upgrades="BH_Defence1, BH_Offence1, BH_Defence2, BH_Offence2" maxUpgradeable="2"/>`,
    )
    .join('\n');

  return `<Units>
    <!--
        'name' uniquely identifies this unit throughout the xml files
        'nameUI' is the localized version that shows up in the game's UI
        '@#squadname${prefix}' refers to the pool of random names for new squads
        'supply' is how much a single trooper counts in total supply allowed
    -->
    <Unit
        name="${squadForm.name}"
        nameUI="${squadForm.nameUI || squadForm.name}"
        description="${squadForm.description}"
        flagTex="data/textures/${prefix}_squad_bg.dds"
        flagColor="${squadForm.flagColor}"
        rndNameEntry="@#squadname${prefix}"
		voicepack="${squadForm.voicepack}"
		incapacitationChance="${squadForm.incapacitationChance}"
		incapacitationChanceCrit="${squadForm.incapacitationChanceCrit}">

        <Classes>
${classesXML}
        </Classes>

        <TrooperRanks>
            <Rank name="@agent_rank_0" xpNeeded="0"         badgeTex="data/textures/gui/customization/cia_rank_01.dds"/>
            <Rank name="@agent_rank_1" xpNeeded="700"       badgeTex="data/textures/gui/customization/cia_rank_02.dds"/>
            <Rank name="@agent_rank_2" xpNeeded="2300"      badgeTex="data/textures/gui/customization/cia_rank_03.dds"/>
            <Rank name="@agent_rank_3" xpNeeded="5600"      badgeTex="data/textures/gui/customization/cia_rank_04.dds"/>
            <Rank name="@agent_rank_4" xpNeeded="11800"     badgeTex="data/textures/gui/customization/cia_rank_05.dds"/>
            <Rank name="@agent_rank_5" xpNeeded="22400"     badgeTex="data/textures/gui/customization/cia_rank_06.dds"/>
            <Rank name="@agent_rank_6" xpNeeded="38400"     badgeTex="data/textures/gui/customization/cia_rank_07.dds"/>
            <Rank name="@agent_rank_7" xpNeeded="60200"     badgeTex="data/textures/gui/customization/cia_rank_08.dds"/>
            <Rank name="@agent_rank_8" xpNeeded="86400"     badgeTex="data/textures/gui/customization/cia_rank_09.dds"/>
            <Rank name="@agent_rank_9" xpNeeded="126400"    badgeTex="data/textures/gui/customization/cia_rank_10.dds"/>
        </TrooperRanks>

        <Ranks>
            <Rank xpNeeded="0"      badgeTex=""/>
            <Rank xpNeeded="4000"   badgeTex=""/>
            <Rank xpNeeded="9000"   badgeTex=""/>
            <Rank xpNeeded="14980"  badgeTex=""/>
            <Rank xpNeeded="21920"  badgeTex=""/>
            <Rank xpNeeded="29800"  badgeTex=""/>
            <Rank xpNeeded="38600"  badgeTex=""/>
            <Rank xpNeeded="48310"  badgeTex=""/>
            <Rank xpNeeded="58900"  badgeTex=""/>
            <Rank xpNeeded="70360"  badgeTex=""/>
            <Rank xpNeeded="82680"  badgeTex=""/>
            <Rank xpNeeded="95820"  badgeTex=""/>
            <Rank xpNeeded="109790" badgeTex=""/>
            <Rank xpNeeded="124550" badgeTex=""/>
            <Rank xpNeeded="140100" badgeTex=""/>
            <Rank xpNeeded="156420" badgeTex=""/>
        </Ranks>
    </Unit>
</Units>
`;
};

const generateIdentitiesXML = (squadForm) => {
  if (squadForm.portraits.length === 0) {
    // Generate default identities using existing game portraits
    const defaultPortraits = [];
    for (let i = 1; i <= 12; i++) {
      defaultPortraits.push(
        `	<Portrait tex="data/textures/portraits/ranger${i}.dds" unit="${squadForm.name}" gender="0" customName="Operator ${i}"/>`,
      );
    }
    for (let i = 1; i <= 5; i++) {
      defaultPortraits.push(
        `	<Portrait tex="data/textures/portraits/ranger_female${i}.dds" unit="${squadForm.name}" gender="1" customName="Operator F${i}"/>`,
      );
    }
    return `<HumanIdentities>
${defaultPortraits.join('\n')}
</HumanIdentities>
`;
  }

  const portraits = squadForm.portraits
    .map(
      (p) =>
        `	<Portrait tex="data/textures/portraits/${p.fileName}" unit="${squadForm.name}" gender="${p.gender}" customName="${p.customName}"/>`,
    )
    .join('\n');

  return `<HumanIdentities>
${portraits}
</HumanIdentities>
`;
};

const generateSquadNamesFile = (squadForm) => {
  const prefix = squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '');

  const squadNames = squadForm.squadNames
    .filter((name) => name.trim())
    .map(
      (name) =>
        `@#squadname${prefix}=${squadForm.nameUI || squadForm.name} ${name}`,
    )
    .join('\n');

  const dayTexts = squadForm.dayTexts
    .filter((text) => text.trim())
    .map((text) => `@#daytext_${squadForm.name}=${text}`)
    .join('\n');

  return `${squadNames}

#for campaign New Day text
${dayTexts}
`;
};

const SquadExportZip = ({ squadForm }) => {
  const [modDetails, setModDetails] = useState({
    title: squadForm.nameUI || squadForm.name || '',
    description: squadForm.description || '',
    author: '',
    image: null,
  });

  const handleBackgroundImageChange = (file) => {
    const fileExtension = file.name.split('.').pop().toLowerCase();
    setModDetails((prev) => ({
      ...prev,
      image: file,
      imageExt: fileExtension,
    }));
  };

  const handleExportZip = async () => {
    // Validate required fields
    if (!modDetails.title || !modDetails.author) {
      alert('Please enter a mod title and author name');
      return;
    }

    if (!squadForm.name) {
      alert('Please enter a squad internal name');
      return;
    }

    if (squadForm.classes.length === 0) {
      alert('Please add at least one class');
      return;
    }

    const hasInvalidClass = squadForm.classes.some((c) => !c.name || !c.nameUI);
    if (hasInvalidClass) {
      alert('Please fill in name and display name for all classes');
      return;
    }

    const zip = new JSZip();
    const prefix = squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '');

    // Add mod.xml
    zip.file('mod.xml', generateModXML(modDetails));

    // Add mod_image if uploaded
    if (modDetails.image) {
      const ddsBlob = await modDetails.image.arrayBuffer();
      zip.file(`mod_image.${modDetails.imageExt}`, ddsBlob);
    }

    // Add entities/humans.xml
    zip.file(`entities/${prefix}_humans.xml`, generateHumansXML(squadForm));

    // Add equipment/binds.xml
    zip.file(`equipment/${prefix}_binds.xml`, generateBindsXML(squadForm));

    // Add gui/deploy.xml
    zip.file(`gui/${prefix}_deploy.xml`, generateDeployXML(squadForm));

    // Add units/unit.xml
    zip.file(`units/${prefix}_unit.xml`, generateUnitXML(squadForm));

    // Add units/human_identities.xml
    zip.file(
      `units/${prefix}_human_identities.xml`,
      generateIdentitiesXML(squadForm),
    );

    // Add localization/squadname_pool.txt
    zip.file(
      `localization/${prefix}_squadname_pool.txt`,
      generateSquadNamesFile(squadForm),
    );

    // Add flag texture if uploaded
    if (squadForm.flagTexture) {
      const flagBlob = await squadForm.flagTexture.arrayBuffer();
      zip.file(`textures/${prefix}_squad_bg.dds`, flagBlob);
    }

    // Add portrait files
    for (const portrait of squadForm.portraits) {
      const portraitBlob = await portrait.file.arrayBuffer();
      zip.file(`textures/portraits/${portrait.fileName}`, portraitBlob);
    }

    // Generate ZIP and trigger download
    zip.generateAsync({ type: 'blob' }).then((content) => {
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${modDetails.title.replace(/\s+/g, '_')}_mod.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  };

  // Update modDetails when squadForm changes
  React.useEffect(() => {
    setModDetails((prev) => ({
      ...prev,
      title: squadForm.nameUI || squadForm.name || prev.title,
      description: squadForm.description || prev.description,
    }));
  }, [squadForm.name, squadForm.nameUI, squadForm.description]);

  return (
    <div className="space-y-4 text-gray-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SingleInput
          title={'Mod Title'}
          value={modDetails.title}
          onChange={(e) =>
            setModDetails({
              ...modDetails,
              title: e.target.value,
            })
          }
        />

        <SingleInput
          title={'Mod Author'}
          value={modDetails.author}
          onChange={(e) =>
            setModDetails({
              ...modDetails,
              author: e.target.value,
            })
          }
        />

        <SingleInput
          title={'Mod Description'}
          value={modDetails.description}
          onChange={(e) =>
            setModDetails({
              ...modDetails,
              description: e.target.value,
            })
          }
        />

        <div>
          <label htmlFor="image" className="block text-sm font-medium">
            Mod Image (shown in Steam Workshop)
          </label>
          <SingleFileUpload
            onFileUpload={(file, filePath) =>
              handleBackgroundImageChange(file, filePath)
            }
            accept="image/*"
          />
        </div>
      </div>

      <div className="bg-gray-700 rounded p-4">
        <h4 className="text-lg font-medium text-white mb-2">
          Files that will be generated:
        </h4>
        <ul className="text-sm text-gray-300 space-y-1">
          <li>mod.xml - Mod metadata</li>
          <li>
            entities/
            {squadForm.name
              ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
              : 'squad'}
            _humans.xml - Human entity definitions
          </li>
          <li>
            equipment/
            {squadForm.name
              ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
              : 'squad'}
            _binds.xml - Equipment bindings
          </li>
          <li>
            gui/
            {squadForm.name
              ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
              : 'squad'}
            _deploy.xml - Deploy UI layout
          </li>
          <li>
            units/
            {squadForm.name
              ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
              : 'squad'}
            _unit.xml - Unit definition
          </li>
          <li>
            units/
            {squadForm.name
              ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
              : 'squad'}
            _human_identities.xml - Portrait pool
          </li>
          <li>
            localization/
            {squadForm.name
              ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
              : 'squad'}
            _squadname_pool.txt - Squad names
          </li>
          {squadForm.flagTexture && (
            <li>
              textures/
              {squadForm.name
                ? squadForm.name.toLowerCase().replace(/[^a-z0-9]/g, '')
                : 'squad'}
              _squad_bg.dds - Flag texture
            </li>
          )}
          {squadForm.portraits.length > 0 && (
            <li>
              textures/portraits/ - {squadForm.portraits.length} portrait
              file(s)
            </li>
          )}
        </ul>
      </div>

      <div>
        <button
          type="button"
          className="w-full bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition duration-300"
          onClick={handleExportZip}
        >
          Download Squad Mod ZIP
        </button>
      </div>
    </div>
  );
};

export default SquadExportZip;
