import React from 'react';
import ProjectPanel from './ProjectPanel.jsx';
import { generatedFiles } from '../modTypes/index.js';
import { validateXml } from '../xml/xmlUtils.js';

// Live preview of every file the item creates, plus the add-to-mod panel
const XmlPreview = ({ equipmentForm, draft }) => {
  const files = generatedFiles(equipmentForm);

  return (
    <>
      <div className="space-y-4">
        {files.map(({ path, content }, i) => {
          const xmlError = path.endsWith('.xml') ? validateXml(content) : null;
          return (
            <div key={path}>
              <label className="block text-sm font-medium mb-1 text-gray-300">
                {i === 0 ? 'Preview' : 'Also creates'}{' '}
                <span className="font-mono text-gray-400">{path}</span>
              </label>
              {xmlError && (
                <p className="mb-2 p-2 rounded bg-red-900 text-red-100 text-sm">
                  This XML is not valid and the game will not load it:{' '}
                  {xmlError}
                </p>
              )}
              <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-sm">
                {content}
              </pre>
            </div>
          );
        })}
      </div>

      <ProjectPanel form={equipmentForm} draft={draft} />
    </>
  );
};

export default XmlPreview;
