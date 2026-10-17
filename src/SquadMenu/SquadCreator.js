import React, { useState } from 'react';
import squad, {
  EQUIPMENT_CATEGORIES,
  applyPreset,
  createClass,
  presetLabel,
} from '../modTypes/squad.js';
import useItemForm from '../hooks/useItemForm.js';
import gameData from '../constants/gameData.json';
import { ALL_FIREARMS } from '../constants/Firearms.js';
import Scopes from '../constants/Scopes.js';
import BackButton from '../components/BackButton.js';
import FormToolbar from '../components/FormToolbar.js';
import XmlPreview from '../components/XmlPreview.js';
import SingleFileUpload from '../components/SingleFileUpload.js';
import {
  ComboInput,
  Field,
  Section,
  Select,
  inputClass,
  smallButtonClass,
} from '../components/editor/EditorParts.js';

const PRESETS = gameData.trooperClasses;
const ALL_EQUIPMENT = [
  ...ALL_FIREARMS,
  ...Scopes,
  ...Object.values(gameData.equipment).flat(),
];
// Support items worth binding one by one (categories cover the rest)
const EXTRA_ITEMS = Object.entries(gameData.equipment)
  .filter(
    ([tag]) =>
      !['Armor', 'Helmet', 'HelmetNVG', 'Grenade', 'Empty'].includes(tag),
  )
  .flatMap(([, names]) => names);
const iconLabel = (tex) =>
  tex
    .replace(/^.*class_icon_/, '')
    .replace(/\.dds$/, '')
    .replace(/_/g, ' ');
const fileLabel = (path) =>
  String(path || '')
    .split('/')
    .pop();

// An editable list of strings with suggestions
const StringList = ({
  values,
  onChange,
  options = [],
  placeholder,
  addLabel,
}) => (
  <div className="space-y-2">
    {values.map((value, i) => (
      <div key={i} className="flex gap-2">
        <ComboInput
          value={value}
          onChange={(v) => onChange(values.map((x, j) => (j === i ? v : x)))}
          options={options}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => onChange(values.filter((_, j) => j !== i))}
          className={`${smallButtonClass} hover:bg-red-700`}
          aria-label="Remove"
        >
          ✕
        </button>
      </div>
    ))}
    <button
      type="button"
      onClick={() => onChange([...values, ''])}
      className={smallButtonClass}
    >
      {addLabel}
    </button>
  </div>
);

const ClassEditor = ({ cls, index, canRemove, onChange, onRemove }) => {
  const [preset, setPreset] = useState('');
  const set = (key) => (value) => onChange({ ...cls, [key]: value });
  const setFromEvent = (key) => (e) => set(key)(e.target.value);

  const usePreset = () => {
    const found = PRESETS.find((p) => presetLabel(p) === preset);
    if (!found) return;
    if (
      window.confirm(
        `Replace this class's look, stats and gear with the game's ${preset}?`,
      )
    ) {
      onChange(applyPreset(cls, found));
    }
  };

  return (
    <div className="p-4 rounded-lg bg-gray-900/40 border border-gray-700 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-lg font-semibold text-white">
          Class {index + 1}
          {index === 0 && (
            <span className="text-sm text-gray-400">
              {' '}
              (large box on the deploy screen)
            </span>
          )}
        </h4>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className={`${smallButtonClass} hover:bg-red-700`}
          >
            Remove class
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">Start from a game class:</span>
        <div className="flex-1 min-w-[12rem] max-w-xs">
          <Select
            value={preset}
            onChange={setPreset}
            options={[
              { value: '', text: 'Pick one' },
              ...PRESETS.map((p) => presetLabel(p)),
            ]}
          />
        </div>
        <button type="button" onClick={usePreset} className={smallButtonClass}>
          Use
        </button>
        {cls.basedOn && (
          <span className="text-xs text-gray-400">Based on {cls.basedOn}</span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field
          label="Class ID"
          help="No spaces. Must be unique across all units, so prefix it with your unit (e.g. SealsAssault)."
        >
          <input
            type="text"
            value={cls.name}
            onChange={(e) => set('name')(e.target.value.replace(/\s+/g, ''))}
            className={inputClass}
          />
        </Field>
        <Field label="Display name">
          <input
            type="text"
            value={cls.nameUI}
            onChange={setFromEvent('nameUI')}
            className={inputClass}
          />
        </Field>
        <Field label="Description">
          <input
            type="text"
            value={cls.description}
            onChange={setFromEvent('description')}
            className={inputClass}
          />
        </Field>
        <Field label="Slots" help="How many troopers of this class can deploy.">
          <input
            type="number"
            min="1"
            max="12"
            value={cls.numSlots}
            onChange={setFromEvent('numSlots')}
            className={inputClass}
          />
        </Field>
        <Field label="Supply cost" help="One slot = 100 supply.">
          <input
            type="number"
            min="0"
            step="25"
            value={cls.supply}
            onChange={setFromEvent('supply')}
            className={inputClass}
          />
        </Field>
        <Field label="Icon">
          <Select
            value={cls.iconTex}
            onChange={set('iconTex')}
            options={gameData.classIcons.map((tex) => ({
              value: tex,
              text: iconLabel(tex),
            }))}
          />
        </Field>
        <Field label="Voice">
          <ComboInput
            value={cls.voicePack}
            onChange={set('voicePack')}
            options={gameData.trooperVoices}
          />
        </Field>
        <Field label="Health">
          <input
            type="number"
            value={cls.health}
            onChange={setFromEvent('health')}
            className={inputClass}
          />
        </Field>
      </div>

      <Field
        label="Look"
        help="Body and attachment models, copied from the game class above."
      >
        <ul className="text-sm text-gray-300 list-disc pl-5">
          {(cls.renderObjects || []).map((r, i) => (
            <li key={i}>{fileLabel(r.model)}</li>
          ))}
        </ul>
      </Field>
      {(cls.humanExtraXml || cls.entityExtraXml) && (
        <p className="text-xs text-gray-400">
          Keeps the abilities and settings of{' '}
          {cls.basedOn || 'the imported class'} (like innate doctrines and
          concealment).
        </p>
      )}

      <details>
        <summary className="cursor-pointer text-gray-300 hover:text-white">
          View range and movement
        </summary>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3">
          {[
            ['fovDegrees', 'View angle (degrees)'],
            ['fovDistance', 'View distance (m)'],
            ['suppressionRecovery', 'Suppression recovery'],
            ['moveSpeedDefault', 'Move speed (m/s)'],
            ['moveSpeedMin', 'Min move speed'],
            ['moveSpeedMax', 'Max move speed'],
            ['turnSpeedDefault', 'Turn speed'],
            ['turnSpeedMin', 'Min turn speed'],
            ['turnSpeedMax', 'Max turn speed'],
          ].map(([key, label]) => (
            <Field key={key} label={label}>
              <input
                type="text"
                value={cls[key] ?? ''}
                onChange={setFromEvent(key)}
                className={inputClass}
              />
            </Field>
          ))}
        </div>
      </details>

      <Field
        label="Starting gear"
        help="What a new trooper of this class carries."
      >
        <StringList
          values={cls.defaultEquipment || []}
          onChange={set('defaultEquipment')}
          options={ALL_EQUIPMENT}
          placeholder="Item name"
          addLabel="Add item"
        />
      </Field>
    </div>
  );
};

const SquadCreator = () => {
  const [form, setForm, draft] = useItemForm(squad);
  const set = (key) => (value) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const setFromEvent = (key) => (e) => set(key)(e.target.value);

  const setClass = (i) => (cls) =>
    setForm((prev) => ({
      ...prev,
      classes: prev.classes.map((c, j) => (j === i ? cls : c)),
    }));

  const toggleCategory = (category) =>
    setForm((prev) => ({
      ...prev,
      equipmentCategories: prev.equipmentCategories.includes(category)
        ? prev.equipmentCategories.filter((c) => c !== category)
        : [...prev.equipmentCategories, category],
    }));

  const setPortrait = (i, patch) =>
    setForm((prev) => ({
      ...prev,
      portraits: prev.portraits.map((p, j) =>
        j === i ? { ...p, ...patch } : p,
      ),
    }));

  return (
    <div className="p-8 bg-gray-900 min-h-screen">
      <BackButton text={'Main Menu'} />
      <h2 className="text-2xl font-bold mb-2 text-white">
        {draft.itemId
          ? `Edit squad: ${form.nameUI || form.name || 'unnamed'}`
          : 'Create a new squad'}
      </h2>
      <p className="mb-4 text-sm text-gray-400">
        Follows the game's own template mod for new units
        (mods/template_new_squad_with_custom_deploy_ui).
      </p>

      <FormToolbar type="squad" draft={draft} />
      <form key={draft.version} className="space-y-6">
        <Section title="Unit">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field
              label="Unit ID"
              help="Used everywhere in the files. Spaces are fine (the template uses BABY SEALS)."
            >
              <input
                type="text"
                value={form.name}
                onChange={setFromEvent('name')}
                className={inputClass}
              />
            </Field>
            <Field label="Display name">
              <input
                type="text"
                value={form.nameUI}
                onChange={setFromEvent('nameUI')}
                className={inputClass}
              />
            </Field>
            <Field label="Description">
              <input
                type="text"
                value={form.description}
                onChange={setFromEvent('description')}
                className={inputClass}
              />
            </Field>
            <Field label="Color" help="Hex without #. Colors the deploy panel.">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={form.flagColor}
                  onChange={setFromEvent('flagColor')}
                  className={inputClass}
                />
                <span
                  className="w-10 h-10 rounded border border-gray-500 shrink-0"
                  style={{ backgroundColor: `#${form.flagColor}` }}
                />
              </div>
            </Field>
            <Field label="Commander voice">
              <ComboInput
                value={form.voicepack}
                onChange={set('voicepack')}
                options={gameData.commanderVoices}
              />
            </Field>
            <Field
              label="Flag"
              help={
                form.flagTexture
                  ? `Using your upload: ${form.flagTexture.name}`
                  : 'Upload a .dds with an alpha channel (256x256), or use a game flag.'
              }
            >
              <SingleFileUpload
                onFileUpload={(file) => set('flagTexture')(file)}
                accept=".dds"
              />
              {!form.flagTexture && (
                <Select
                  value={form.flagTex || gameData.flagTextures[0]}
                  onChange={set('flagTex')}
                  options={gameData.flagTextures.map((tex) => ({
                    value: tex,
                    text: fileLabel(tex),
                  }))}
                />
              )}
            </Field>
            <Field
              label="Incapacitation chance (%)"
              help="Campaign: chance to be incapacitated instead of dying."
            >
              <input
                type="text"
                value={form.incapacitationChance}
                onChange={setFromEvent('incapacitationChance')}
                className={inputClass}
              />
            </Field>
            <Field label="Incapacitation chance on a crit (%)">
              <input
                type="text"
                value={form.incapacitationChanceCrit}
                onChange={setFromEvent('incapacitationChanceCrit')}
                className={inputClass}
              />
            </Field>
          </div>
        </Section>

        <Section
          title="Classes"
          help="The first class gets the large box on the deploy screen; the others share smaller boxes."
        >
          {form.classes.map((cls, i) => (
            <ClassEditor
              key={cls.id || i}
              cls={cls}
              index={i}
              canRemove={form.classes.length > 1}
              onChange={setClass(i)}
              onRemove={() =>
                setForm((prev) => ({
                  ...prev,
                  classes: prev.classes.filter((_, j) => j !== i),
                }))
              }
            />
          ))}
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                classes: [...prev.classes, createClass()],
              }))
            }
            className={smallButtonClass}
          >
            Add class
          </button>
        </Section>

        <Section
          title="Equipment access"
          help="Gear only shows up in customization if the unit is bound to it."
        >
          <div className="flex flex-wrap gap-4">
            {EQUIPMENT_CATEGORIES.map((category) => (
              <label key={category} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.equipmentCategories.includes(category)}
                  onChange={() => toggleCategory(category)}
                  className="rounded border-gray-500 bg-transparent"
                />
                All {category}
              </label>
            ))}
          </div>
          <Field
            label="Other items"
            help="Support gear like breaching charges, which no category covers."
          >
            <StringList
              values={form.equipmentItems}
              onChange={set('equipmentItems')}
              options={EXTRA_ITEMS}
              placeholder="Item name"
              addLabel="Add item"
            />
          </Field>
        </Section>

        <Section
          title="Portraits"
          help="Troopers get a random portrait (and a name matching its gender)."
        >
          <Field label="Also use the portraits of">
            <Select
              value={form.portraitSource}
              onChange={set('portraitSource')}
              options={[
                { value: '', text: 'No game unit (only my uploads)' },
                ...Object.keys(gameData.portraits).map((unit) => ({
                  value: unit,
                  text: `${unit} (${gameData.portraits[unit].length})`,
                })),
              ]}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {form.portraits.map((p, i) => (
              <div
                key={p.id || i}
                className="p-3 rounded-lg bg-gray-900/40 border border-gray-700 space-y-2"
              >
                <div className="flex justify-between gap-2">
                  <span className="text-sm text-white truncate">
                    {p.file?.name || fileLabel(p.tex)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        portraits: prev.portraits.filter((_, j) => j !== i),
                      }))
                    }
                    className="text-sm text-red-400 hover:text-red-300"
                  >
                    Remove
                  </button>
                </div>
                <Field
                  label="Large version"
                  help={
                    p.largeFile
                      ? p.largeFile.name
                      : 'The game also loads <name>_large.dds.'
                  }
                >
                  <SingleFileUpload
                    onFileUpload={(file) => setPortrait(i, { largeFile: file })}
                    accept=".dds"
                  />
                </Field>
                <Field label="Fixed name (optional)">
                  <input
                    type="text"
                    value={p.customName || ''}
                    onChange={(e) =>
                      setPortrait(i, { customName: e.target.value })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Gender">
                  <Select
                    value={String(p.gender)}
                    onChange={(gender) => setPortrait(i, { gender })}
                    options={[
                      { value: '0', text: 'Male' },
                      { value: '1', text: 'Female' },
                    ]}
                  />
                </Field>
              </div>
            ))}
          </div>
          <Field label="Add a portrait (.dds)">
            <SingleFileUpload
              onFileUpload={(file) =>
                setForm((prev) => ({
                  ...prev,
                  portraits: [
                    ...prev.portraits,
                    {
                      id: Math.random().toString(36).slice(2, 10),
                      file,
                      largeFile: null,
                      gender: '0',
                      customName: '',
                    },
                  ],
                }))
              }
              accept=".dds"
            />
          </Field>
        </Section>

        <Section
          title="Squad names"
          help="New squads get a random name from this list, after the unit's display name."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Field label="Names">
              <StringList
                values={form.squadNames}
                onChange={set('squadNames')}
                placeholder="e.g. ALPHA ONE"
                addLabel="Add name"
              />
            </Field>
            <Field
              label="New day lines"
              help="Shown at the start of each campaign day."
            >
              <StringList
                values={form.dayTexts}
                onChange={set('dayTexts')}
                placeholder="e.g. Ready!"
                addLabel="Add line"
              />
            </Field>
          </div>
        </Section>

        <XmlPreview equipmentForm={form} draft={draft} />
      </form>
    </div>
  );
};

export default SquadCreator;
