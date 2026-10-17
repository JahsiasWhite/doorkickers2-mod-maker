import React from 'react';
import firearm, { defaultModelSlot } from '../modTypes/firearm.js';
import useItemForm from '../hooks/useItemForm.js';
import FormToolbar from '../components/FormToolbar.js';

import Classes from '../constants/Classes.js';
import Ammo from '../constants/Ammo.js';
import Scopes from '../constants/Scopes.js';
import gameData from '../constants/gameData.json';
import {
  FIREARM_PARAM_HELP,
  FIREARM_STAT_HELP,
  MOBILITY_HELP,
} from '../constants/fieldHelp.js';

import XmlPreview from '../components/XmlPreview.js';
import Checklist from '../components/Checklist.js';
import FileUpload from '../components/FileUpload.js';
import ClassesChecklist from '../components/ClassesChecklist.js';
import BackButton from '../components/BackButton.js';
import SingleFileUpload from '../components/SingleFileUpload.js';
import AttackTypesEditor from '../components/editor/AttackTypesEditor.js';
import MuzzleSoundEditor from '../components/editor/MuzzleSoundEditor.js';
import {
  ComboInput,
  Field,
  Section,
  Select,
  StatList,
  inputClass,
} from '../components/editor/EditorParts.js';

const STAT_KEYS = Object.keys(FIREARM_STAT_HELP);
const AI_PARAM_KEYS = [
  'ai_rangeMin',
  'ai_rangeOptimal',
  'ai_rangeMax',
  'ai_stopWhenShooting',
  'hasLaser',
  'ignoresCover',
  'suppressedSwitch',
];
const MODEL_SLOTS = ['prop_front_rifle', 'prop_back_rifle', 'prop_sidearm'];

const TEXT_HELP =
  "Plain text is saved to the mod's own text file. An @key (like @firearm_mp5a_name) uses the game's existing text.";

const Firearm = () => {
  const [form, setForm, draft] = useItemForm(firearm);

  const set = (key) => (value) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const setFromEvent = (key) => (e) => set(key)(e.target.value);

  // Single <Params> attributes, stored in form.params like the other lists
  const paramValue = (label) =>
    form.params?.find((p) => p.label === label)?.value ?? '';
  const setParam = (label) => (value) =>
    setForm((prev) => {
      const rest = (prev.params || []).filter((p) => p.label !== label);
      return {
        ...prev,
        params: value === '' ? rest : [...rest, { label, value }],
      };
    });

  const baseline = form.baseline;
  const stats = gameData.firearmStats;

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Equipment Types'} />

      <h2 className="text-lg font-semibold mb-4 text-white">
        {draft.itemId
          ? `Edit firearm: ${form.name || 'unnamed'}`
          : 'Create a firearm'}
      </h2>
      {baseline?.name && (
        <p className="mb-4 text-sm text-gray-400">
          Imported from <span className="text-white">{baseline.name}</span>.
          Changed stats show the original value.
        </p>
      )}

      <FormToolbar type="firearm" draft={draft} />
      <form key={draft.version} className="space-y-6">
        <Section title="Basics">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field
              label="Name (ID)"
              help="Unique ID the game uses to bind ammo, scopes and classes. Must not match another item."
            >
              <input
                type="text"
                value={form.name}
                onChange={setFromEvent('name')}
                className={inputClass}
              />
            </Field>
            <Field label="Display name" help={TEXT_HELP}>
              <input
                type="text"
                value={form.tooltip}
                onChange={setFromEvent('tooltip')}
                className={inputClass}
              />
            </Field>
            <Field
              label="Description"
              help="Shown in the loadout screen. Line breaks are kept."
            >
              <textarea
                rows={3}
                value={form.description}
                onChange={setFromEvent('description')}
                className={inputClass}
              />
            </Field>
            <Field
              label="Unlock cost"
              help="Leave empty for unlocked from the start."
            >
              <input
                type="text"
                value={form.unlockCost}
                onChange={setFromEvent('unlockCost')}
                className={inputClass}
              />
            </Field>
            <Field label="Inventory slot">
              <Select
                value={form.inventoryBinding}
                onChange={set('inventoryBinding')}
                options={gameData.inventoryBindings}
              />
            </Field>
            <Field
              label="Category"
              help="Used by doctrines and some actions (only shotguns can breach doors)."
            >
              <ComboInput
                value={form.category}
                onChange={set('category')}
                options={gameData.categories}
              />
            </Field>
            <Field
              label="Animation set"
              help="How troopers hold it. Empty = same as the category."
            >
              <ComboInput
                value={form.animationSet}
                onChange={set('animationSet')}
                options={gameData.animationSets}
                placeholder={form.category}
              />
            </Field>
          </div>
        </Section>

        <Section
          title="Who can use it"
          help="The first ammo and the first scope you tick are the defaults."
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <ClassesChecklist
              title={'Classes'}
              dataArray={Classes}
              type={form.bindToClasses}
              typeStr={'bindToClasses'}
              setEquipmentForm={setForm}
            />
            <Checklist
              title={'Ammo'}
              dataArray={Ammo}
              type={form.bindToAmmo}
              typeStr={'bindToAmmo'}
              setEquipmentForm={setForm}
            />
            <Checklist
              title={'Scopes'}
              dataArray={Scopes}
              type={form.bindToScopes}
              typeStr={'bindToScopes'}
              setEquipmentForm={setForm}
            />
          </div>
        </Section>

        <Section
          title="Handling"
          help="Times are in milliseconds. Tick a stat to set it; unticked stats use the game's defaults."
        >
          <StatList
            pairs={form.modifiableParams}
            onChange={set('modifiableParams')}
            keys={STAT_KEYS}
            help={FIREARM_STAT_HELP}
            stats={stats.modifiableParams}
            baseline={baseline?.modifiableParams}
          />
          <StatList
            pairs={form.mobilityModifiers}
            onChange={set('mobilityModifiers')}
            keys={Object.keys(MOBILITY_HELP)}
            help={MOBILITY_HELP}
            stats={stats.mobilityModifiers}
            baseline={baseline?.mobilityModifiers}
          />
          <Field
            label="Concealment modifier"
            help="Added to concealment for disguised units. Negative is easier to spot."
          >
            <input
              type="text"
              value={form.concealmentModifier}
              onChange={setFromEvent('concealmentModifier')}
              className={`${inputClass} md:w-40`}
            />
          </Field>
        </Section>

        <Section title="Info panel and AI">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field
              label="Caliber"
              help={`${FIREARM_PARAM_HELP.caliberInfoText} ${TEXT_HELP}`}
            >
              <ComboInput
                value={paramValue('caliberInfoText')}
                onChange={setParam('caliberInfoText')}
                options={gameData.calibers}
              />
            </Field>
            <Field
              label="Fire modes text"
              help={FIREARM_PARAM_HELP.operationInfoText}
            >
              <ComboInput
                value={paramValue('operationInfoText')}
                onChange={setParam('operationInfoText')}
                options={gameData.operations}
              />
            </Field>
            <Field
              label="Ejected casing"
              help={FIREARM_PARAM_HELP.ejectingShellEntity}
            >
              <ComboInput
                value={paramValue('ejectingShellEntity')}
                onChange={setParam('ejectingShellEntity')}
                options={gameData.shellEntities}
              />
            </Field>
            <Field
              label="Dropped magazine"
              help={FIREARM_PARAM_HELP.magazineEntity}
            >
              <ComboInput
                value={paramValue('magazineEntity')}
                onChange={setParam('magazineEntity')}
                options={gameData.magazineEntities}
              />
            </Field>
          </div>
          <StatList
            pairs={form.params?.filter((p) => AI_PARAM_KEYS.includes(p.label))}
            onChange={(pairs) =>
              setForm((prev) => ({
                ...prev,
                params: [
                  ...(prev.params || []).filter(
                    (p) => !AI_PARAM_KEYS.includes(p.label),
                  ),
                  ...pairs,
                ],
              }))
            }
            keys={AI_PARAM_KEYS}
            help={FIREARM_PARAM_HELP}
            stats={stats.params}
            baseline={baseline?.params}
          />
        </Section>

        <AttackTypesEditor form={form} setForm={setForm} />

        <MuzzleSoundEditor form={form} setForm={setForm} />

        <Section
          title="Model and icon"
          help="The game ships a Blender .khm exporter in its tools folder (tools/blender_3.1_khm_plugin.zip)."
        >
          <FileUpload equipmentForm={form} setEquipmentForm={setForm} />
          {form.renderObject3D?.model && !form.model3D && (
            <p className="text-sm text-gray-400">
              Using the game model {form.renderObject3D.model}. Upload a .khm to
              replace it.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Model (.khm)">
              <SingleFileUpload
                onFileUpload={(file) => set('model3D')(file)}
                accept=".khm"
              />
            </Field>
            <Field label="Model texture (.dds)">
              <SingleFileUpload
                onFileUpload={(file) => set('model3DTexture')(file)}
                accept=".dds"
              />
            </Field>
            <Field
              label="Attach to"
              help="Where the uploaded model sits on the trooper."
            >
              <Select
                value={
                  form.modelAttachSlot ||
                  defaultModelSlot(form.inventoryBinding)
                }
                onChange={set('modelAttachSlot')}
                options={MODEL_SLOTS}
              />
            </Field>
          </div>
        </Section>

        <XmlPreview equipmentForm={form} draft={draft} />
      </form>
    </div>
  );
};

export default Firearm;
