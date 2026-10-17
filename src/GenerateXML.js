import ExportZip from './ExportZIP.js';
import { esc, isNonZero, validateXml } from './xmlUtils.js';

const GenerateXML = ({ equipmentForm }) => {
  const generateXML = () => {
    if (equipmentForm.inventoryBinding === 'Armor') {
      return generateArmorXML();
    }
    if (equipmentForm.type === 'firearm') {
      return generateFirearmXML();
    }
    if (equipmentForm.type === 'humanParams') {
      return generateHumanParamsXML();
    }
    if (equipmentForm.type === 'soundRanges') {
      return generateSoundRangesXML();
    }
    if (equipmentForm.type === 'xpTables') {
      return generateXPTablesXML();
    }
    if (equipmentForm.type === 'ammo') {
      return generateAmmoXML();
    }
    if (equipmentForm.type === 'scope') {
      return generateScopeXML();
    }
    if (equipmentForm.type === 'textures') {
      return generateTexturesXML();
    }
    if (equipmentForm.type === 'soundtrack') {
      return generateSoundtrackXML();
    }

    console.error(equipmentForm);
    console.error('No type found...');
    return 'ERROR: No type found. Please report this bug';
  };

  function generateBindXML() {
    let bindXML = '';

    bindXML += `  <Bind eqp="${esc(equipmentForm.name)}">\n`;
    equipmentForm.bindTo.forEach((param) => {
      bindXML += `    <to name="${esc(param)}" />\n`;
    });
    bindXML += '  </Bind>\n';
    return bindXML;
  }

  // Uploaded icon wins; otherwise keep the path from an imported item
  function generateImgXML() {
    if (equipmentForm.ddsFile?.name) {
      return `\n\timg="data/models/weapons/attachments/${esc(
        equipmentForm.ddsFile.name,
      )}"`;
    }
    if (equipmentForm.img) {
      return `\n\timg="${esc(equipmentForm.img)}"`;
    }
    return '';
  }

  function generateMobilityModifiersXML() {
    let mobilityModifiersXML = `    <MobilityModifiers `;
    equipmentForm.mobilityModifiers.forEach((param) => {
      mobilityModifiersXML += `${param.label}="${esc(param.value)}" `;
    });
    mobilityModifiersXML += '/>';
    return mobilityModifiersXML;
  }

  function generateModifiableParamsXML() {
    let modifiableParamsXML = `\n    <ModifiableParams\n`;
    equipmentForm.modifiableParams.forEach((param) => {
      modifiableParamsXML += `       ${param.label}="${esc(param.value)}"\n`;
    });
    modifiableParamsXML += '    />';
    return modifiableParamsXML;
  }

  function generateParamsXML() {
    let paramsXML = `\n    <Params>\n`;

    if (equipmentForm.equipmentModifier?.length > 0) {
      paramsXML += generateEquipmentModifierXML();
    }

    if (equipmentForm.attackTypeModifier?.length > 0) {
      paramsXML += generateAttackTypeModifierXML();
    }

    if (equipmentForm.protectionArc?.length > 0) {
      paramsXML += generateProtectionArcXML();
    }

    paramsXML += '\n\t</Params>';
    return paramsXML;
  }

  function generateEquipmentModifierXML() {
    let equipmentModifierXML = `\t\t<EquipmentModifier>\n`;
    equipmentModifierXML += `\t\t\t<AddTo\n`;
    equipmentForm.equipmentModifier.forEach((param) => {
      equipmentModifierXML += `\t\t\t\t${param.label}="${esc(param.value)}"\n`;
    });
    equipmentModifierXML += `\t\t\t/>\n`;
    equipmentModifierXML += `\t\t</EquipmentModifier>\n`;
    return equipmentModifierXML;
  }

  function generateAttackTypeModifierXML() {
    let attackTypeModifierXML = `\t\t<AttackTypeModifier>\n`;
    attackTypeModifierXML += `\t\t\t<AddTo\n`;
    equipmentForm.attackTypeModifier.forEach((param) => {
      attackTypeModifierXML += `\t\t\t\t${param.label}="${esc(param.value)}"\n`;
    });
    attackTypeModifierXML += `\t\t\t/>\n`;
    attackTypeModifierXML += `\t\t</AttackTypeModifier>`;
    return attackTypeModifierXML;
  }

  function generateProtectionArcXML() {
    let protectionArcXML = '';

    // Check if protectionArc exists and is an array
    if (Array.isArray(equipmentForm.protectionArc)) {
      // Generate a separate XML element for each arc type (Front, Back, Side)
      equipmentForm.protectionArc.forEach((arc) => {
        protectionArcXML += `\n\t\t<ProtectionArc`;

        // Add each property of the arc
        protectionArcXML += ` degrees="${esc(arc.degrees)}"`;
        protectionArcXML += ` coveragePercent="${esc(arc.coveragePercent)}"`;
        protectionArcXML += ` piercingProtectionLevel="${esc(arc.piercingProtectionLevel)}"`;

        protectionArcXML += ` />`;
      });
    }

    return protectionArcXML;
  }

  function generateConcealmentModifierXML() {
    return `\n    <ConcealmentModifier add="${esc(equipmentForm.concealmentModifier)}"/>`;
  }

  function generateSoundRangesXML() {
    let xml = '<SoundsRangeMeters\n';

    equipmentForm.soundRanges.forEach((param) => {
      xml += `\t${param.label}="${esc(param.value)}"\n`;
    });

    xml += '/>';
    return xml;
  }

  function generateXPTablesXML() {
    let xml = '<XPTables>\n';
    xml += '\t<XPGainTable>\n';

    equipmentForm.xpTables.forEach((param) => {
      xml += `\t\t<Stat name="${esc(param.label)}" xpPerUnit="${esc(param.value)}" />\n`;
    });

    xml += '\t</XPGainTable>\n';
    xml += '</XPTables>';
    return xml;
  }

  function generateHumanParamsXML() {
    let xml = '<HumanParams\n';

    equipmentForm.humanParams.forEach((param) => {
      xml += `\t${param.label}="${esc(param.value)}"\n`;
    });

    xml += '/>';
    return xml;
  }

  function generateArmorXMLContent() {
    let scopeXML = `  <Armor ${
      equipmentForm.unlockCost !== '' && equipmentForm.unlockCost != null
        ? `unlockCost="${esc(equipmentForm.unlockCost)}"`
        : ''
    }
    name="${esc(equipmentForm.name)}" 
    inventoryBinding="${esc(equipmentForm.inventoryBinding)}"
    tooltip="${esc(equipmentForm.tooltip)}"
    description="${esc(equipmentForm.description)}"`;

    scopeXML += generateImgXML();
    scopeXML += `\n  >\n`;

    // Add RenderObject3D if available
    if (equipmentForm.renderObject3D) {
      // scopeXML += generateRenderObject3DXML();
    }

    // Add MobilityModifiers if available
    if (equipmentForm.mobilityModifiers.length > 0) {
      scopeXML += generateMobilityModifiersXML();
    }

    // Add ConcealmentModifier if available
    if (isNonZero(equipmentForm.concealmentModifier)) {
      scopeXML += generateConcealmentModifierXML();
    }

    // Add ModifiableParams if available
    if (equipmentForm.modifiableParams.length > 0) {
      scopeXML += generateModifiableParamsXML();
    }

    // Add Equipment or AttackType Modifiers if available
    if (
      equipmentForm.equipmentModifier?.length > 0 ||
      equipmentForm.attackTypeModifier?.length > 0 ||
      equipmentForm.protectionArc?.length > 0
    ) {
      scopeXML += generateParamsXML();
    }

    scopeXML += '\n  </Armor>';
    return scopeXML;
  }

  function generateArmorXML() {
    let xml = '<Equipment>\n';

    // Generate Bind section
    xml += generateBindXML();

    // Generate Scope section
    xml += generateArmorXMLContent();

    xml += '\n</Equipment>';
    return xml;
  }

  function generateRenderObject3DXML() {
    // <RenderObject3D model="data/models/weapons/urg_i.khm" attachSlot="prop_front_rifle" skipGOSSAO="true" diffuseTex="data/models/weapons/urg_i.dds"/>
    let renderObject3DXML = `\n    <RenderObject3D model="data/models/weapons/${esc(
      equipmentForm.model3D?.name,
    )}" attachSlot="prop_front_rifle" skipGOSSAO="true" diffuseTex="data/models/weapons/${esc(
      equipmentForm.model3DTexture?.name,
    )}"/>\n`;
    return renderObject3DXML;
  }

  function generateFirearmXMLContent() {
    let scopeXML = `  <Firearm ${
      equipmentForm.unlockCost !== '' && equipmentForm.unlockCost != null
        ? `unlockCost="${esc(equipmentForm.unlockCost)}"`
        : ''
    }
    name="${esc(equipmentForm.name)}" 
    inventoryBinding="${esc(equipmentForm.inventoryBinding)}"
    category="${esc(equipmentForm.category)}"
    tooltip="${esc(equipmentForm.tooltip)}"
    description="${esc(equipmentForm.description)}"
    animationSet="${esc(equipmentForm.category)}"`;

    scopeXML += generateImgXML();
    scopeXML += `\n  >\n`;

    // Add RenderObject3D if available
    if (equipmentForm.model3D) {
      scopeXML += generateRenderObject3DXML();
    }

    // Add MobilityModifiers if available
    if (equipmentForm.mobilityModifiers.length > 0) {
      scopeXML += generateMobilityModifiersXML();
    }

    // Add ConcealmentModifier if available
    if (isNonZero(equipmentForm.concealmentModifier)) {
      scopeXML += generateConcealmentModifierXML();
    }

    // Add ModifiableParams if available
    if (equipmentForm.modifiableParams.length > 0) {
      scopeXML += generateModifiableParamsXML();
    }

    // Add Equipment or AttackType Modifiers if available
    if (equipmentForm.params?.length > 0) {
      scopeXML += generateFirearmParamsXML();
    }

    // TODO: Hardcoding for now - AttackTypes, MuzzleFlash, Sounds
    scopeXML += `\n
    <AttackTypes>
      <AttackType name="Rangers_URGICarbineAutoFire" rangeMeters="6" disabled="true"/>
      <AttackType name="Rangers_RapidFire" rangeMeters="7"/>		
      <AttackType name="Rangers_UnregBurstFire" rangeMeters="7" disabled="true"/>
      <AttackType name="Rangers_UnregBurstFireMed" rangeMeters="17" disabled="true"/>
      <AttackType name="Rangers_URGIRapidFireMed" rangeMeters="20"/>
      <AttackType name="Rangers_URGICarbineAimedFire" rangeMeters="40"/>
      <AttackType name="Rangers_CarbineAimedFireXX" rangeMeters="9999"/>
    </AttackTypes>
		
    <MuzzleFlash lightTemplate="ShotLightSmall" tracerTemplate="Tracer_Rifle">
      <Flare particles="FX_MUZZLE_FLASH_RIFLE_05" />
      <Flare particles="FX_MUZZLE_FLASH_RIFLE_06" />
      <Flare particles="FX_MUZZLE_FLASH_RIFLE_07" />
      <Flare particles="FX_MUZZLE_FLASH_RIFLE_08" />
    </MuzzleFlash>

    <Sounds> 
      <Equip name="rifle_eqp"/>
      <Unequip name="rifle_neqp"/>
      <Reload name="rifle_reld"/>
      <ReloadEmpty name="rifle_reldempt"/>
      <Fire name="m4sup_fire"/>
      <ShellDrop name="rifle_shell_drop"/>
      <Empty name="gen_empty"/>
    </Sounds>`;

    scopeXML += '\n  </Firearm>';
    return scopeXML;
  }

  function generateFirearmParamsXML() {
    let xml = '\n    <Params\n';

    equipmentForm.params.forEach((param) => {
      xml += `       ${param.label}="${esc(param.value)}"\n`;
    });

    xml += '    />';
    return xml;
  }

  function generateFirearmXML() {
    let xml = '<Equipment>\n';

    // Generate Bind section
    let bindXML = '';
    bindXML += `  <Bind eqp="${esc(equipmentForm.name)}">\n`;
    equipmentForm.bindToClasses.forEach((param) => {
      bindXML += `    <to name="${esc(param)}" />\n`;
    });
    bindXML +=
      (equipmentForm.bindToClasses.length > 0) &&
      (equipmentForm.bindToAmmo.length > 0)
        ? '\n'
        : '';

    equipmentForm.bindToAmmo.forEach((param) => {
      bindXML += `    <to name="${esc(param)}" />\n`;
    });
    bindXML +=
      (equipmentForm.bindToAmmo.length > 0) &&
      (equipmentForm.bindToScopes.length > 0)
        ? '\n'
        : '';

    equipmentForm.bindToScopes.forEach((param) => {
      bindXML += `    <to name="${esc(param)}" />\n`;
    });
    bindXML += '  </Bind>\n';
    xml += bindXML;
    // xml += generateBindXML();

    // Generate Scope section
    xml += generateFirearmXMLContent();

    xml += '\n</Equipment>';
    return xml;
  }

  function generateSoundtrackXML() {
    let xml = '<Sounds>';

    if (equipmentForm.files.mainMenuMusic.filePath) {
      xml += `
    <Sound ID="music_main_menu" channel="music" stream="true" preload="true">
      <Path name="data/sounds/music/${esc(equipmentForm.files.mainMenuMusic.filePath)}" />
	</Sound>`;
    }

    if (equipmentForm.files.soundtracks?.length > 0) {
      xml += `\n
    <!-- in case of streamed sounds, 'preload' means that only their headers are parsed, they won't be entirely preloaded -->
	<Sound ID="music_ingame" channel="music" stream="true" preload="true">`;

      equipmentForm.files.soundtracks.forEach((param) => {
        xml += `
      <Path name="data/sounds/music/${esc(param.filePath)}"/>`;
      });
      xml += `
    </Sound>`;
    }

    if (equipmentForm.files.winSounds?.length > 0) {
      xml += `\n
	<Sound ID="music_win" channel="music" stream="true" preload="true">`;

      equipmentForm.files.winSounds.forEach((param) => {
        xml += `
      <Path name="data/sounds/music/${esc(param.filePath)}"/>`;
      });

      xml += `
    </Sound>`;
    }

    if (equipmentForm.files.loseSounds?.length > 0) {
      xml += `\n
	<Sound ID="music_fail" channel="music" stream="true" preload="true">`;

      equipmentForm.files.loseSounds.forEach((param) => {
        xml += `
      <Path name="data/sounds/music/${esc(param.filePath)}"/>`;
      });

      xml += `
    </Sound>`;
    }

    xml += '\n</Sounds>';
    return xml;
  }

  // Just using rangers background for now...
  function generateTexturesXML() {
    const uploadedBgImages = () => {
      if (equipmentForm.bgImages.length < 2) {
        return `<Item>
          <StaticImage origin="0 0">
            <RenderObject2D texture="${esc(equipmentForm.bgImages[0].bgPath)}"/>

            <!-- 'origin' for these is a multiplier for the movement speed of each layer, gets multiplied by #parallax_speed -->
            <Item name="#parallax_layer_speed" origin="${equipmentForm.bgImages[0].xSpeed} ${equipmentForm.bgImages[0].ySpeed}"/>
          </StaticImage>
        </Item>`;
      }

      let images = '';
      for (let i = 1; i < equipmentForm.bgImages.length; i++) {
        images += `
        <Item>
            <StaticImage origin="${equipmentForm.bgImages[i].xLoc} ${
          equipmentForm.bgImages[i].yLoc
        }">
              <RenderObject2D texture="data/textures/gui/${esc(
                equipmentForm.bgImages[i].bgPath,
              )}"/>
              ${
                equipmentForm.bgImages[i].anim
                  ? `\n\t\t\t  <ImageAnim type="scroll" speed="${equipmentForm.bgImages[i].animSpeed}" direction="${equipmentForm.bgImages[i].animX} ${equipmentForm.bgImages[i].animY}"/>`
                  : ''
              }
              <!-- 'origin' for these is a multiplier for the movement speed of each layer, gets multiplied by #parallax_speed -->
              <Item name="#parallax_layer_speed" origin="${
                equipmentForm.bgImages[i].xSpeed
              } ${equipmentForm.bgImages[i].ySpeed}"/>
            </StaticImage>
          </Item>`;
      }
      return images;
    };

    let xml = `<GUIItems>

  <Item name="Menu_Main_Blurred_Background" hidden="true">
    <OnOpen>
      <Action type="MoveToBackground" target="Menu_Main_Blurred_Background"/>
    </OnOpen>

    <!-- 
      name is Menu_Main_Background_## , where the game tries to match the unit name as ## 
        if not found, it will fall back to Rangers
    -->
    

  <Item name="Menu_Main_Background_Rangers">
      <!-- global speed with which the layers move around in their default animation -->
      <Item name="#parallax_speed" origin="${equipmentForm.parallaxSpeedX} ${
      equipmentForm.parallaxSpeedY
    }"/>  <!-- the layers go out of screen in 16:10, no Y movement -->
      <!--<Item name="#parallax_speed" origin="0.0 0"/>-->

      <!-- multiplier for how much the screen moves with the mouse horizontally/vertically (vertical (y) movement scales the image, while horizontal (x) movement will add on top of the default horizontal animation -->
      <Item name="#parallax_mouse_scale" origin="${equipmentForm.mouseScaleX} ${
      equipmentForm.mouseScaleY
    }"/>
      <!--<Item name="#parallax_mouse_scale" origin="-1.0 0.003"/>-->

      <Item name="#parallax_elements">
        ${uploadedBgImages()}
      </Item>
    </Item>
  </Item>

</GUIItems>`;

    return xml;
  }

  function generateAmmoXML() {
    let xml = '<Equipment>\n';

    // xml += generateBindXML();
    equipmentForm.bindTo.forEach((param) => {
      xml += `  <Bind eqp="${esc(param)}">\n`;
      xml += `    <to name="${esc(equipmentForm.name)}" />\n`;
      xml += '  </Bind>\n';
    });

    xml += `  <Ammo ${
      equipmentForm.unlockCost !== '' && equipmentForm.unlockCost != null
        ? `unlockCost="${esc(equipmentForm.unlockCost)}"`
        : ''
    }
    name="${esc(equipmentForm.name)}" 
    tooltip="${esc(equipmentForm.tooltip)}"
    description="${esc(equipmentForm.description)}"`;

    xml += generateImgXML();
    xml += `\n  >\n`;

    xml += `\t\t<!-- defines base ROF and sound of weapon -->
		<Params roundsPerSecond="${equipmentForm.rps}"
				audibleSoundRadius="${equipmentForm.soundRadius}"
				physicsImpactForce="${equipmentForm.impactForce}"${
      equipmentForm.silenced?.[0] ? '\n\t\t\t\tsilenced="1"' : ''
    }
				>

			<!-- the damage value is linearly interpolated in the given range, between min/max damage -->
			<Damage start="${equipmentForm.dmgStart}" end="${
      equipmentForm.dmgEnd
    }" startDist="${equipmentForm.dmgStartDist}" endDist="${
      equipmentForm.dmgEndDist
    }"/>

			<!-- base value, can be modified by AttackType/Abilities/Doctrine/etc. -->
			<CriticalChancePercent start="${equipmentForm.critChanceStart}" end="${
      equipmentForm.critChanceEnd
    }" startDist="${equipmentForm.critChanceStartDist}" endDist="${
      equipmentForm.critChanceEndDist
    }"/>

			<!-- i.e. divides distance range in (end - start) discrete intervals for AP -->
			<ArmorPenetration start="${equipmentForm.armorPenStart}" end="${
      equipmentForm.armorPenEnd
    }" startDist="${equipmentForm.armorPenStartDist}" endDist="${
      equipmentForm.armorPenEndDist
    }"/>
		</Params>`;

    xml += '\n  </Ammo>';

    xml += '\n</Equipment>';
    return xml;
  }

  function generateScopeXML() {
    let xml = '<Equipment>\n';

    // xml += generateBindXML();
    equipmentForm.bindTo.forEach((param) => {
      xml += `  <Bind eqp="${esc(param)}">\n`;
      xml += `    <to name="${esc(equipmentForm.name)}" />\n`;
      xml += '  </Bind>\n';
    });

    xml += `  <Scope ${
      equipmentForm.unlockCost !== '' && equipmentForm.unlockCost != null
        ? `unlockCost="${esc(equipmentForm.unlockCost)}"`
        : ''
    }
    name="${esc(equipmentForm.name)}" 
    inventoryBinding="${esc(equipmentForm.inventoryBinding)}"
    tooltip="${esc(equipmentForm.tooltip)}"
    description="${esc(equipmentForm.description)}"`;

    xml += generateImgXML();
    xml += `\n  >\n`;

    if (equipmentForm.renderObject3D) {
      xml += `\n\n    <RenderObject3D model="${esc(
        equipmentForm.renderObject3D.model,
      )}" attachSlot="${esc(
        equipmentForm.renderObject3D.attachSlot,
      )}" skipGOSSAO="true" diffuseTex="${esc(
        equipmentForm.renderObject3D.diffuseTex,
      )}"/>`;
    }
    if (equipmentForm.mobilityModifiers.length > 0) {
      xml += generateMobilityModifiersXML();
    }
    if (isNonZero(equipmentForm.concealmentModifier)) {
      xml += `\n    <ConcealmentModifier add="${esc(equipmentForm.concealmentModifier)}"/>`;
    }
    if (equipmentForm.modifiableParams.length > 0) {
      // Is there a second RenderObject3D if this is true?

      xml += generateModifiableParamsXML();
    }
    if (
      equipmentForm.equipmentModifier?.length > 0 ||
      equipmentForm.attackTypeModifier?.length > 0
    ) {
      // Is there a second RenderObject3D if this is true?

      xml += generateParamsXML();
    }

    xml += '\n  </Scope>';

    xml += '\n</Equipment>';
    return xml;
  }

  const xml = generateXML();
  const xmlError = validateXml(xml);

  return (
    <>
      <div>
        <label className="block text-sm font-medium mb-1 text-gray-300">
          Preview
        </label>
        {xmlError && (
          <p className="mb-2 p-2 rounded bg-red-900 text-red-100 text-sm">
            This XML is not valid and the game will not load it: {xmlError}
          </p>
        )}
        <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-sm">
          {xml}
        </pre>
      </div>

      <ExportZip equipmentForm={equipmentForm} generateXML={generateXML} />
    </>
  );
};

export default GenerateXML;
