import React from 'react';
import { xpTables } from '../modTypes/gameSettings.js';
import useItemForm from '../hooks/useItemForm.js';
import FormToolbar from '../components/FormToolbar.jsx';

import XPGainTable from '../constants/XPGainTable.js';

import XmlPreview from '../components/XmlPreview.jsx';
import Checklist from '../components/Checklist.jsx';
import BackButton from '../components/BackButton.jsx';

const XPTables = () => {
  const [equipmentForm, setEquipmentForm, draft] = useItemForm(xpTables);

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Game Settings'} />

      <h2 className="text-lg font-semibold mb-4 text-white">Edit XP Tables</h2>

      <FormToolbar type="xpTables" draft={draft} />
      <form key={draft.version} className="space-y-4">
        <div className="columns-2">
          {/* Mobility Modifiers */}
          <Checklist
            dataArray={XPGainTable}
            type={equipmentForm.xpTables}
            typeStr={'xpTables'}
            setEquipmentForm={setEquipmentForm}
          />
        </div>

        {/* XML Preview */}
        <XmlPreview equipmentForm={equipmentForm} draft={draft} />
      </form>
    </div>
  );
};

export default XPTables;
