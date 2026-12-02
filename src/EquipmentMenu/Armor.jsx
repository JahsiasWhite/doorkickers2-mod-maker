import React from 'react';
import armor from '../modTypes/armor.js';
import useItemForm from '../hooks/useItemForm.js';
import FormToolbar from '../components/FormToolbar.jsx';

import Classes from '../constants/Classes.js';
import ModifiableParams from '../constants/ModifiableParams.js';
import MobilityModifiers from '../constants/MobilityModifiers.js';
import EquipmentModifier from '../constants/EquipmentModifier.js';
import AttackTypeModifier from '../constants/AttackTypeModifier.js';

import SingleInput from '../components/SingleInput.jsx';
import XmlPreview from '../components/XmlPreview.jsx';
import Checklist from '../components/Checklist.jsx';
import ClassesChecklist from '../components/ClassesChecklist.jsx';
import ProtectionArc from '../constants/ProtectionArc.js';
import ProtectionArcChecklist from '../components/ProtectionArcChecklist.jsx';
import BackButton from '../components/BackButton.jsx';
import SingleFileUpload from '../components/SingleFileUpload.jsx';

const Armor = () => {
  const [equipmentForm, setEquipmentForm, draft] = useItemForm(armor);

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Equipment Types'} />

      <h2 className="text-lg font-semibold mb-4 text-white">
        Create New Armor
      </h2>

      <FormToolbar type="armor" draft={draft} />
      <form key={draft.version} className="space-y-4">
        <SingleInput
          title={'Name'}
          value={equipmentForm.name}
          onChange={(e) =>
            setEquipmentForm({ ...equipmentForm, name: e.target.value })
          }
        />
        <SingleInput
          title={'Tool Tip'}
          value={equipmentForm.tooltip}
          onChange={(e) =>
            setEquipmentForm({ ...equipmentForm, tooltip: e.target.value })
          }
        />
        <SingleInput
          title={'Description'}
          value={equipmentForm.description}
          onChange={(e) =>
            setEquipmentForm({ ...equipmentForm, description: e.target.value })
          }
        />

        <div className="columns-2">
          {/* Bind to Classes */}
          <ClassesChecklist
            title={'Bind to Classes'}
            dataArray={Classes}
            type={equipmentForm.bindTo}
            typeStr={'bindTo'}
            setEquipmentForm={setEquipmentForm}
          />

          {/* Mobility Modifiers */}
          <Checklist
            title={'Mobility Modifiers'}
            dataArray={MobilityModifiers}
            type={equipmentForm.mobilityModifiers}
            typeStr={'mobilityModifiers'}
            setEquipmentForm={setEquipmentForm}
          />

          {/* Concealment Modifier */}
          <SingleInput
            title={'Concealment Modifier'}
            value={equipmentForm.concealmentModifier}
            onChange={(e) =>
              setEquipmentForm({
                ...equipmentForm,
                concealmentModifier: e.target.value,
              })
            }
          />

          {/* Modifiable Parameters */}
          <Checklist
            title={'Modifiable Parameters'}
            dataArray={ModifiableParams}
            type={equipmentForm.modifiableParams}
            typeStr={'modifiableParams'}
            setEquipmentForm={setEquipmentForm}
          />

          {/* Equipment Modifier */}
          <Checklist
            title={'Equipment Modifier'}
            dataArray={EquipmentModifier}
            type={equipmentForm.equipmentModifier}
            typeStr={'equipmentModifier'}
            setEquipmentForm={setEquipmentForm}
          />

          {/* Attack Type Modifier */}
          <Checklist
            title={'Attack Type Modifier'}
            dataArray={AttackTypeModifier}
            type={equipmentForm.attackTypeModifier}
            typeStr={'attackTypeModifier'}
            setEquipmentForm={setEquipmentForm}
          />

          {/* Protection Arc */}
          <ProtectionArcChecklist
            dataArray={ProtectionArc}
            type={equipmentForm.protectionArc}
            equipmentForm={equipmentForm}
            setEquipmentForm={setEquipmentForm}
          />
        </div>

        {/* DDS File Upload */}
        <div>
          <label
            style={{ paddingLeft: '.5rem' }}
            className="block text-sm font-medium mb-1 text-gray-300"
          >
            Image Icon
          </label>
          <SingleFileUpload
            onFileUpload={(file, filePath) =>
              setEquipmentForm({
                ...equipmentForm,
                ddsFile: file,
              })
            }
            accept=".dds"
          />
        </div>

        {/* XML Preview */}
        <XmlPreview equipmentForm={equipmentForm} draft={draft} />
      </form>
    </div>
  );
};

export default Armor;
