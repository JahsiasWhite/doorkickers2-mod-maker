import React, { useState } from 'react';
import BackButton from '../components/BackButton.js';
import SingleInput from '../components/SingleInput.js';
import SingleFileUpload from '../components/SingleFileUpload.js';
import SquadExportZip from './SquadExportZip.js';

// Default class template
const createDefaultClass = (index) => ({
  id: `class_${Date.now()}_${index}`,
  name: '',
  nameUI: '',
  description: '',
  numSlots: 4,
  supply: 100,
  iconTex: 'data/textures/gui/deploy/class_icon_assaulter.dds',
  // Human entity settings
  model: 'data/models/humans/ranger_assaulter.khm',
  modelTex: 'data/models/humans/ranger_assaulter.dds',
  helmetModel: 'data/models/humans/attachments/ranger_assaulter_helmet.khm',
  helmetTex: 'data/models/humans/attachments/ranger_assaulter_helmet.dds',
  vestModel: 'data/models/humans/attachments/ranger_assaulter_vest.khm',
  vestTex: 'data/models/humans/attachments/ranger_assaulter_vest.dds',
  health: 100,
  fovDegrees: 90,
  fovDistance: 999,
  moveSpeedMin: 1.1,
  moveSpeedDefault: 2.28,
  moveSpeedMax: 10,
  turnSpeedMin: 6,
  turnSpeedDefault: 13,
  turnSpeedMax: 20,
  suppressionRecovery: 30.0,
  voicePack: 'nws_male',
  defaultEquipment: [
    'M16A4',
    'IronSights',
    'M9 Pistol',
    'IronSights_Pistol',
    'Flashbang',
    'Slap Charge',
    'Spy Camera',
    'Crowbar',
    'Rangers SFLCS Level III',
  ],
});

// Available human models
const HUMAN_MODELS = [
  { label: 'Ranger Assaulter', value: 'data/models/humans/ranger_assaulter.khm', tex: 'data/models/humans/ranger_assaulter.dds' },
  { label: 'CIA Undercover', value: 'data/models/humans/cia_undercover.khm', tex: 'data/models/humans/civilian_male_war_correspondent.dds' },
  { label: 'NWS SWAT', value: 'data/models/humans/nws_swat.khm', tex: 'data/models/humans/nws_swat.dds' },
  { label: 'Ranger Medic', value: 'data/models/humans/ranger_medic.khm', tex: 'data/models/humans/ranger_medic.dds' },
];

// Available class icons
const CLASS_ICONS = [
  { label: 'Assaulter', value: 'data/textures/gui/deploy/class_icon_assaulter.dds' },
  { label: 'Support', value: 'data/textures/gui/deploy/class_icon_support.dds' },
  { label: 'Marksman', value: 'data/textures/gui/deploy/class_icon_marksman.dds' },
  { label: 'Medic', value: 'data/textures/gui/deploy/class_icon_medic.dds' },
  { label: 'Grenadier', value: 'data/textures/gui/deploy/class_icon_grenadier.dds' },
  { label: 'Undercover', value: 'data/textures/gui/deploy/class_icon_undercover.dds' },
  { label: 'Black Ops', value: 'data/textures/gui/deploy/class_icon_blackops.dds' },
];

// Voice packs
const VOICE_PACKS = [
  { label: 'NWS Male', value: 'nws_male' },
  { label: 'NWS Female', value: 'nws_female' },
  { label: 'CIA Male', value: 'cia_male' },
  { label: 'CIA Female', value: 'cia_female' },
  { label: 'Commander', value: 'commander_eng' },
];

// Equipment categories for binding
const EQUIPMENT_CATEGORIES = [
  { label: 'All Firearms', value: 'Firearm' },
  { label: 'All Grenades', value: 'Grenade' },
  { label: 'All Explosives', value: 'Explosives' },
  { label: 'All Armor', value: 'Armor' },
  { label: 'All Helmets', value: 'Helmet' },
  { label: 'All NVGs', value: 'HelmetNVG' },
];

// Individual equipment items
const EQUIPMENT_ITEMS = [
  { label: 'Breaching Charge', value: 'Breaching Charge' },
  { label: 'Lockpick Machine', value: 'Lockpick Machine' },
  { label: 'Dynamic Hammer', value: 'Dynamic Hammer' },
  { label: 'Spy Camera', value: 'Spy Camera' },
  { label: 'AT4 Rocket Launcher', value: 'AT4 Rocket Launcher' },
  { label: 'RPG 26 CIA BOps', value: 'RPG 26 CIA BOps' },
  { label: 'Poncho', value: 'Poncho' },
  { label: 'TEC Torch', value: 'TEC Torch' },
];

const SquadCreator = ({ setSelectedOption }) => {
  const [squadForm, setSquadForm] = useState({
    type: 'squad',
    // Basic Info
    name: '',
    nameUI: '',
    description: '',
    flagColor: 'f0f0f0',
    voicepack: 'commander_eng',
    incapacitationChance: 80,
    incapacitationChanceCrit: 25,

    // Classes
    classes: [createDefaultClass(0)],

    // Equipment Bindings
    equipmentCategories: ['Firearm', 'Grenade', 'Explosives', 'Armor', 'Helmet', 'HelmetNVG'],
    equipmentItems: ['Breaching Charge', 'Lockpick Machine', 'Dynamic Hammer', 'Spy Camera'],

    // Portraits
    portraits: [],

    // Squad Names
    squadNames: [
      'ALPHA ONE',
      'ALPHA TWO',
      'BRAVO ONE',
      'BRAVO TWO',
    ],
    dayTexts: ['Ready!', 'Let\'s go!'],

    // Textures
    flagTexture: null,

    // Rank settings (using default CIA ranks)
    useDefaultRanks: true,
  });

  const updateClass = (classId, field, value) => {
    setSquadForm((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, [field]: value } : c
      ),
    }));
  };

  const addClass = () => {
    setSquadForm((prev) => ({
      ...prev,
      classes: [...prev.classes, createDefaultClass(prev.classes.length)],
    }));
  };

  const removeClass = (classId) => {
    setSquadForm((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== classId),
    }));
  };

  const addPortrait = (file, gender = 0) => {
    const portrait = {
      id: `portrait_${Date.now()}`,
      file,
      fileName: file.name,
      gender,
      customName: `Operator ${squadForm.portraits.length + 1}`,
    };
    setSquadForm((prev) => ({
      ...prev,
      portraits: [...prev.portraits, portrait],
    }));
  };

  const removePortrait = (portraitId) => {
    setSquadForm((prev) => ({
      ...prev,
      portraits: prev.portraits.filter((p) => p.id !== portraitId),
    }));
  };

  const updatePortrait = (portraitId, field, value) => {
    setSquadForm((prev) => ({
      ...prev,
      portraits: prev.portraits.map((p) =>
        p.id === portraitId ? { ...p, [field]: value } : p
      ),
    }));
  };

  const addSquadName = () => {
    setSquadForm((prev) => ({
      ...prev,
      squadNames: [...prev.squadNames, ''],
    }));
  };

  const updateSquadName = (index, value) => {
    setSquadForm((prev) => ({
      ...prev,
      squadNames: prev.squadNames.map((name, i) => (i === index ? value : name)),
    }));
  };

  const removeSquadName = (index) => {
    setSquadForm((prev) => ({
      ...prev,
      squadNames: prev.squadNames.filter((_, i) => i !== index),
    }));
  };

  const toggleEquipmentCategory = (category) => {
    setSquadForm((prev) => ({
      ...prev,
      equipmentCategories: prev.equipmentCategories.includes(category)
        ? prev.equipmentCategories.filter((c) => c !== category)
        : [...prev.equipmentCategories, category],
    }));
  };

  const toggleEquipmentItem = (item) => {
    setSquadForm((prev) => ({
      ...prev,
      equipmentItems: prev.equipmentItems.includes(item)
        ? prev.equipmentItems.filter((i) => i !== item)
        : [...prev.equipmentItems, item],
    }));
  };

  return (
    <div className="p-8 bg-gray-900 min-h-screen">
      <BackButton setEquipmentType={setSelectedOption} text={'Main Menu'} />

      <h2 className="text-2xl font-bold mb-6 text-white">Create New Squad</h2>

      <form className="space-y-8">
        {/* Basic Info Section */}
        <section className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-semibold mb-4 text-white border-b border-gray-600 pb-2">
            Basic Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SingleInput
              title="Squad Internal Name (no spaces)"
              value={squadForm.name}
              onChange={(e) =>
                setSquadForm({ ...squadForm, name: e.target.value.toUpperCase().replace(/\s+/g, '_') })
              }
            />
            <SingleInput
              title="Squad Display Name"
              value={squadForm.nameUI}
              onChange={(e) =>
                setSquadForm({ ...squadForm, nameUI: e.target.value })
              }
            />
            <SingleInput
              title="Description"
              value={squadForm.description}
              onChange={(e) =>
                setSquadForm({ ...squadForm, description: e.target.value })
              }
            />
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-300">
                Flag Color (hex without #)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={squadForm.flagColor}
                  onChange={(e) =>
                    setSquadForm({ ...squadForm, flagColor: e.target.value })
                  }
                  className="w-full p-2 border rounded bg-gray-700 text-white border-gray-600"
                  maxLength={6}
                />
                <div
                  className="w-10 h-10 rounded border border-gray-500"
                  style={{ backgroundColor: `#${squadForm.flagColor}` }}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-300">
                Commander Voice Pack
              </label>
              <select
                value={squadForm.voicepack}
                onChange={(e) =>
                  setSquadForm({ ...squadForm, voicepack: e.target.value })
                }
                className="w-full p-2 border rounded bg-gray-700 text-white border-gray-600"
              >
                {VOICE_PACKS.map((vp) => (
                  <option key={vp.value} value={vp.value}>
                    {vp.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-300">
                Squad Flag Texture (DDS, 256x256 recommended)
              </label>
              <SingleFileUpload
                onFileUpload={(file) =>
                  setSquadForm({ ...squadForm, flagTexture: file })
                }
                accept=".dds"
              />
              {squadForm.flagTexture && (
                <p className="text-sm text-green-400 mt-1">
                  Uploaded: {squadForm.flagTexture.name}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Classes Section */}
        <section className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4 border-b border-gray-600 pb-2">
            <h3 className="text-xl font-semibold text-white">Classes</h3>
            <button
              type="button"
              onClick={addClass}
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
            >
              + Add Class
            </button>
          </div>

          {squadForm.classes.map((cls, index) => (
            <div
              key={cls.id}
              className="bg-gray-700 rounded-lg p-4 mb-4 border border-gray-600"
            >
              <div className="flex justify-between items-center mb-4">
                <h4 className="text-lg font-medium text-white">
                  Class {index + 1}
                </h4>
                {squadForm.classes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeClass(cls.id)}
                    className="text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <SingleInput
                  title="Internal Name (no spaces)"
                  value={cls.name}
                  onChange={(e) =>
                    updateClass(cls.id, 'name', e.target.value.replace(/\s+/g, ''))
                  }
                />
                <SingleInput
                  title="Display Name"
                  value={cls.nameUI}
                  onChange={(e) => updateClass(cls.id, 'nameUI', e.target.value)}
                />
                <SingleInput
                  title="Description"
                  value={cls.description}
                  onChange={(e) =>
                    updateClass(cls.id, 'description', e.target.value)
                  }
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">
                    Number of Slots
                  </label>
                  <input
                    type="number"
                    value={cls.numSlots}
                    onChange={(e) =>
                      updateClass(cls.id, 'numSlots', parseInt(e.target.value) || 1)
                    }
                    min="1"
                    max="12"
                    className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">
                    Supply Cost
                  </label>
                  <input
                    type="number"
                    value={cls.supply}
                    onChange={(e) =>
                      updateClass(cls.id, 'supply', parseInt(e.target.value) || 100)
                    }
                    min="50"
                    max="500"
                    step="25"
                    className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">
                    Class Icon
                  </label>
                  <select
                    value={cls.iconTex}
                    onChange={(e) => updateClass(cls.id, 'iconTex', e.target.value)}
                    className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                  >
                    {CLASS_ICONS.map((icon) => (
                      <option key={icon.value} value={icon.value}>
                        {icon.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">
                    Voice Pack
                  </label>
                  <select
                    value={cls.voicePack}
                    onChange={(e) => updateClass(cls.id, 'voicePack', e.target.value)}
                    className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                  >
                    {VOICE_PACKS.map((vp) => (
                      <option key={vp.value} value={vp.value}>
                        {vp.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">
                    Base Model
                  </label>
                  <select
                    value={cls.model}
                    onChange={(e) => {
                      const selected = HUMAN_MODELS.find((m) => m.value === e.target.value);
                      updateClass(cls.id, 'model', e.target.value);
                      if (selected) {
                        updateClass(cls.id, 'modelTex', selected.tex);
                      }
                    }}
                    className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                  >
                    {HUMAN_MODELS.map((model) => (
                      <option key={model.value} value={model.value}>
                        {model.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 text-gray-300">
                    Health
                  </label>
                  <input
                    type="number"
                    value={cls.health}
                    onChange={(e) =>
                      updateClass(cls.id, 'health', parseInt(e.target.value) || 100)
                    }
                    min="50"
                    max="200"
                    className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                  />
                </div>
              </div>

              <details className="mb-4">
                <summary className="cursor-pointer text-gray-300 hover:text-white">
                  Advanced: Movement & Stats
                </summary>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 pl-4">
                  <SingleInput
                    title="Move Speed Min"
                    value={cls.moveSpeedMin}
                    onChange={(e) =>
                      updateClass(cls.id, 'moveSpeedMin', parseFloat(e.target.value) || 1)
                    }
                  />
                  <SingleInput
                    title="Move Speed Default"
                    value={cls.moveSpeedDefault}
                    onChange={(e) =>
                      updateClass(cls.id, 'moveSpeedDefault', parseFloat(e.target.value) || 2.28)
                    }
                  />
                  <SingleInput
                    title="Move Speed Max"
                    value={cls.moveSpeedMax}
                    onChange={(e) =>
                      updateClass(cls.id, 'moveSpeedMax', parseFloat(e.target.value) || 10)
                    }
                  />
                  <SingleInput
                    title="FOV Degrees"
                    value={cls.fovDegrees}
                    onChange={(e) =>
                      updateClass(cls.id, 'fovDegrees', parseInt(e.target.value) || 90)
                    }
                  />
                </div>
              </details>
            </div>
          ))}
        </section>

        {/* Equipment Bindings Section */}
        <section className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-semibold mb-4 text-white border-b border-gray-600 pb-2">
            Equipment Bindings
          </h3>
          <p className="text-gray-400 mb-4">
            Select which equipment categories and items your squad can use.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-lg font-medium text-white mb-2">Categories</h4>
              <div className="space-y-2">
                {EQUIPMENT_CATEGORIES.map((cat) => (
                  <label key={cat.value} className="flex items-center text-gray-300">
                    <input
                      type="checkbox"
                      checked={squadForm.equipmentCategories.includes(cat.value)}
                      onChange={() => toggleEquipmentCategory(cat.value)}
                      className="mr-2"
                    />
                    {cat.label}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-lg font-medium text-white mb-2">
                Individual Items
              </h4>
              <div className="space-y-2">
                {EQUIPMENT_ITEMS.map((item) => (
                  <label key={item.value} className="flex items-center text-gray-300">
                    <input
                      type="checkbox"
                      checked={squadForm.equipmentItems.includes(item.value)}
                      onChange={() => toggleEquipmentItem(item.value)}
                      className="mr-2"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Portraits Section */}
        <section className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-semibold mb-4 text-white border-b border-gray-600 pb-2">
            Portraits
          </h3>
          <p className="text-gray-400 mb-4">
            Upload DDS portrait files for your squad members. Recommended size:
            128x128 for small, 256x256 for large.
          </p>

          <div className="flex gap-4 mb-4">
            <div className="flex-1">
              <label className="block text-sm font-medium mb-1 text-gray-300">
                Add Portrait (DDS)
              </label>
              <SingleFileUpload
                onFileUpload={(file) => addPortrait(file, 0)}
                accept=".dds"
              />
            </div>
          </div>

          {squadForm.portraits.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {squadForm.portraits.map((portrait) => (
                <div
                  key={portrait.id}
                  className="bg-gray-700 rounded p-3 flex flex-col gap-2"
                >
                  <div className="flex justify-between items-center">
                    <span className="text-white text-sm">{portrait.fileName}</span>
                    <button
                      type="button"
                      onClick={() => removePortrait(portrait.id)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                  <SingleInput
                    title="Custom Name"
                    value={portrait.customName}
                    onChange={(e) =>
                      updatePortrait(portrait.id, 'customName', e.target.value)
                    }
                  />
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-300">
                      Gender
                    </label>
                    <select
                      value={portrait.gender}
                      onChange={(e) =>
                        updatePortrait(portrait.id, 'gender', parseInt(e.target.value))
                      }
                      className="w-full p-2 border rounded bg-gray-600 text-white border-gray-500"
                    >
                      <option value={0}>Male</option>
                      <option value={1}>Female</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}

          {squadForm.portraits.length === 0 && (
            <p className="text-yellow-400 text-sm">
              Note: If no portraits are uploaded, the mod will use existing game
              portraits.
            </p>
          )}
        </section>

        {/* Squad Names Section */}
        <section className="bg-gray-800 rounded-lg p-6">
          <div className="flex justify-between items-center mb-4 border-b border-gray-600 pb-2">
            <h3 className="text-xl font-semibold text-white">Squad Names Pool</h3>
            <button
              type="button"
              onClick={addSquadName}
              className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
            >
              + Add Name
            </button>
          </div>
          <p className="text-gray-400 mb-4">
            These names will be randomly assigned to new squads.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {squadForm.squadNames.map((name, index) => (
              <div key={index} className="flex gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => updateSquadName(index, e.target.value)}
                  placeholder="e.g., ALPHA ONE"
                  className="flex-1 p-2 border rounded bg-gray-700 text-white border-gray-600"
                />
                {squadForm.squadNames.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSquadName(index)}
                    className="text-red-400 hover:text-red-300 px-2"
                  >
                    X
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Export Section */}
        <section className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-semibold mb-4 text-white border-b border-gray-600 pb-2">
            Export Mod
          </h3>
          <SquadExportZip squadForm={squadForm} />
        </section>
      </form>
    </div>
  );
};

export default SquadCreator;
