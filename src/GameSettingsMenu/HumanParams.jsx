import React from 'react';
import { humanParams } from '../modTypes/gameSettings.js';
import useItemForm from '../hooks/useItemForm.js';
import FormToolbar from '../components/FormToolbar.jsx';

import HumanParameters from '../constants/HumanParameters.js';

import XmlPreview from '../components/XmlPreview.jsx';
import Checklist from '../components/Checklist.jsx';
import BackButton from '../components/BackButton.jsx';

const HumanParams = () => {
  const [equipmentForm, setEquipmentForm, draft] = useItemForm(humanParams);

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Game Settings'} />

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
        <XmlPreview equipmentForm={equipmentForm} draft={draft} />
      </form>
    </div>
  );
};

export default HumanParams;
