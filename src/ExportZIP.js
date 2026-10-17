import React, { useState } from 'react';
import JSZip from 'jszip';
import SingleInput from './components/SingleInput.js';
import SingleFileUpload from './components/SingleFileUpload.js';
import { validateXml } from './xml/xmlUtils.js';
import { getModType } from './modTypes/index.js';
import { generateModXml } from './modTypes/modInfo.js';

const AUTHOR_KEY = 'dk2mm:author';

const loadAuthor = () => {
  try {
    return localStorage.getItem(AUTHOR_KEY) || '';
  } catch {
    return '';
  }
};

const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const ExportZip = ({ equipmentForm }) => {
  const modType = getModType(equipmentForm.type);
  const [modDetails, setModDetails] = useState({
    title: equipmentForm.name || '',
    description: equipmentForm.description || '',
    author: loadAuthor(),
    image: null,
  });

  const handleExportZip = async () => {
    if (!modDetails.title || !modDetails.author) {
      alert('Please enter a mod title and author name');
      return;
    }

    if (modType.requiresName && !equipmentForm.name?.trim()) {
      alert('Please give your item a name before exporting');
      return;
    }

    const xml = modType.generate(equipmentForm);
    const xmlError = validateXml(xml);
    if (xmlError) {
      alert(
        `The generated XML is not valid, so the game would not load this mod:\n\n${xmlError}`,
      );
      return;
    }

    try {
      localStorage.setItem(AUTHOR_KEY, modDetails.author);
    } catch {}

    const zip = new JSZip();
    zip.file('mod.xml', generateModXml(modDetails));

    if (modDetails.image) {
      const ext = modDetails.image.name.split('.').pop().toLowerCase();
      zip.file(`mod_image.${ext}`, await modDetails.image.arrayBuffer());
    }

    zip.file(modType.outputPath(equipmentForm), xml);
    for (const { path, file } of modType.assets(equipmentForm)) {
      zip.file(path, await file.arrayBuffer());
    }

    downloadBlob(
      await zip.generateAsync({ type: 'blob' }),
      `${modDetails.title}_mod.zip`,
    );
  };

  const setDetail = (key) => (e) =>
    setModDetails({ ...modDetails, [key]: e.target.value });

  return (
    <div className="space-y-4 text-gray-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SingleInput
          title={'Mod Title'}
          value={modDetails.title}
          onChange={setDetail('title')}
        />
        <SingleInput
          title={'Mod Author'}
          value={modDetails.author}
          onChange={setDetail('author')}
        />
        <SingleInput
          title={'Mod Description'}
          value={modDetails.description}
          onChange={setDetail('description')}
        />

        <div>
          <label htmlFor="image" className="block text-sm font-medium">
            Mod Image
          </label>
          <SingleFileUpload
            onFileUpload={(file) => setModDetails({ ...modDetails, image: file })}
            accept="image/*"
          />
        </div>
      </div>

      <div>
        <button
          type="button"
          className="w-full bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition duration-300"
          onClick={handleExportZip}
        >
          Download Mod ZIP
        </button>
      </div>
    </div>
  );
};

export default ExportZip;
