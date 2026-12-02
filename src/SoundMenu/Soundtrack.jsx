/**
 * Music has 4 main categories: "music_main_menu", "music_ingame", "music_win", "music_fail"
 * Files must be in .ogg format
 * music_main_menu can have more than one entry, the selection will be randomized
 * For music_ingame, if only one Path is added, the other default 8 will still run. There is a max of 9 songs
 *
 */

import React from 'react';
import useItemForm from '../hooks/useItemForm.js';
import FormToolbar from '../components/FormToolbar.jsx';
import { soundtrack } from '../modTypes/media.js';

import XmlPreview from '../components/XmlPreview.jsx';
import BackButton from '../components/BackButton.jsx';
import SingleFileUpload from '../components/SingleFileUpload.jsx';

// How many upload slots each list gets
const SLOTS = { soundtracks: 9, winSounds: 2, loseSounds: 2 };

const slotClass =
  'w-full mb-2 bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-gray-100';

// One upload slot: shows the current file and lets you replace or clear it
const MusicSlot = ({ entry, onUpload, onClear }) => (
  <div className={slotClass}>
    <SingleFileUpload onFileUpload={onUpload} accept=".ogg" />
    {entry?.filePath && (
      <div className="flex items-center justify-between gap-2 px-2 text-sm">
        <span className="text-green-400 truncate">{entry.filePath}</span>
        <button
          type="button"
          onClick={onClear}
          className="text-red-400 hover:text-red-300"
        >
          Remove
        </button>
      </div>
    )}
  </div>
);

const Soundtrack = () => {
  const [equipmentForm, setEquipmentForm, draft] = useItemForm(soundtrack);
  const files = equipmentForm.files;

  // Lists are kept by slot, so replacing a slot's file replaces it
  const setSlot = (type, index, entry) =>
    setEquipmentForm((prev) => {
      const list = [...(prev.files[type] || [])];
      list[index] = entry;
      return { ...prev, files: { ...prev.files, [type]: list } };
    });

  const setMainMenu = (entry) =>
    setEquipmentForm((prev) => ({
      ...prev,
      files: { ...prev.files, mainMenuMusic: entry },
    }));

  const list = (type, title) => (
    <div style={{ paddingTop: '10px' }}>
      <label className="block text-sm font-medium text-gray-300">{title}</label>
      {Array.from(
        { length: Math.max(SLOTS[type], files[type]?.length || 0) },
        (_, index) => (
          <MusicSlot
            key={index}
            entry={files[type]?.[index]}
            onUpload={(file) =>
              setSlot(type, index, { file, filePath: file.name })
            }
            onClear={() => setSlot(type, index, null)}
          />
        ),
      )}
    </div>
  );

  return (
    <div className="p-8 bg-gray-900">
      <BackButton text={'Audio'} />

      <h2 className="text-lg font-semibold mb-4 text-white">Edit Music</h2>
      <FormToolbar type="soundtrack" draft={draft} />
      <form key={draft.version} className="space-y-4">
        <div className="mb-4 p-3 bg-green-800 text-white">
          Only .ogg files are accepted
        </div>

        <div className="columns-2">
          <div>
            <label className="block text-sm font-medium text-gray-300">
              Main Menu Music
            </label>
            <MusicSlot
              entry={files.mainMenuMusic}
              onUpload={(file) => setMainMenu({ file, filePath: file.name })}
              onClear={() => setMainMenu({ file: '', filePath: '' })}
            />
          </div>
          {list('soundtracks', 'Game Music')}
          {list('winSounds', 'Win Sounds')}
          {list('loseSounds', 'Lose Sounds')}
        </div>

        {/* XML Preview */}
        <XmlPreview equipmentForm={equipmentForm} draft={draft} />
      </form>
    </div>
  );
};

export default Soundtrack;
