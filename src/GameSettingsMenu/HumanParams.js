import React from 'react';
import { humanParams } from '../modTypes/gameSettings.js';
import usePersistentForm from '../hooks/usePersistentForm.js';
import FormToolbar from '../components/FormToolbar.js';

import HumanParameters from '../constants/HumanParameters.js';

import XmlPreview from '../components/XmlPreview.js';
import Checklist from '../components/Checklist.js';
import BackButton from '../components/BackButton.js';

const HumanParams = () => {
  const [equipmentForm, setEquipmentForm, draft] = usePersistentForm(
    humanParams.type,
    humanParams.initial,
  );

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
        <XmlPreview equipmentForm={equipmentForm} />
      </form>
    </div>
  );
};

export default HumanParams;
