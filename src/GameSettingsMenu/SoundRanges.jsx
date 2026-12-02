import React from 'react';
import { soundRanges } from '../modTypes/gameSettings.js';
import useItemForm from '../hooks/useItemForm.js';
import FormToolbar from '../components/FormToolbar.jsx';

import SoundRangeMeters from '../constants/SoundRangeMeters.js';

import XmlPreview from '../components/XmlPreview.jsx';
import Checklist from '../components/Checklist.jsx';
import BackButton from '../components/BackButton.jsx';

const SoundRanges = () => {
  const [equipmentForm, setEquipmentForm, draft] = useItemForm(soundRanges);

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Game Settings'} />

      <h2 className="text-lg font-semibold mb-4 text-white">
        Edit Sound Ranges
      </h2>

      <FormToolbar type="soundRanges" draft={draft} />
      <form key={draft.version} className="space-y-4">
        <div className="columns-2">
          {/* Mobility Modifiers */}
          <Checklist
            dataArray={SoundRangeMeters}
            type={equipmentForm.soundRanges}
            typeStr={'soundRanges'}
            setEquipmentForm={setEquipmentForm}
          />
        </div>

        {/* XML Preview */}
        <XmlPreview equipmentForm={equipmentForm} draft={draft} />
      </form>
    </div>
  );
};

export default SoundRanges;
