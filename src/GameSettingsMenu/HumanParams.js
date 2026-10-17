import React from 'react';
import usePersistentForm from '../hooks/usePersistentForm.js';
import FormToolbar from '../components/FormToolbar.js';

import HumanParameters from '../constants/HumanParameters.js';

import GenerateXML from '../GenerateXML.js';
import Checklist from '../components/Checklist.js';
import BackButton from '../components/BackButton.js';

const HumanParams = ({ setEquipmentType }) => {
  const [equipmentForm, setEquipmentForm, draft] = usePersistentForm('humanParams', {
    type: 'humanParams',
    humanParams: [],
  });

  return (
    <div className="p-8 bg-gray-900">
      <BackButton setEquipmentType={setEquipmentType} text={'Game Settings'} />

      <h2 className="text-lg font-semibold mb-4 text-white">
        Edit Human Params
      </h2>

      <FormToolbar type="humanParams" draft={draft} />
      <form key={draft.version} className="space-y-4">
        <div className="columns-2">
          {/* Mobility Modifiers */}
          <Checklist
            dataArray={HumanParameters}
            type={equipmentForm.humanParams}
            typeStr={'humanParams'}
            setEquipmentForm={setEquipmentForm}
          />
        </div>

        {/* XML Preview */}
        <GenerateXML equipmentForm={equipmentForm} />
      </form>
    </div>
  );
};

export default HumanParams;
