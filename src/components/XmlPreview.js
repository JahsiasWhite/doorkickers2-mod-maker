import React from 'react';
import ProjectPanel from './ProjectPanel.js';
import { getModType } from '../modTypes/index.js';
import { validateXml } from '../xml/xmlUtils.js';

// Live XML preview plus the add-to-mod panel, shown at the bottom of every editor
const XmlPreview = ({ equipmentForm, draft }) => {
  const xml = getModType(equipmentForm.type).generate(equipmentForm);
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

      <ProjectPanel form={equipmentForm} draft={draft} />
    </>
  );
};

export default XmlPreview;
