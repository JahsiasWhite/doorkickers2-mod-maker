import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { findImportCandidates, readImportFile } from '../modImport.js';
import { getModType } from '../modTypes/index.js';
import { useGameFolder } from '../gameFolder/GameFolderContext.js';
import { copyForMod } from '../gameFolder/gameLibrary.js';
import { ComboInput } from './editor/EditorParts.js';

const buttonClass =
  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-200';

// Import / start-over controls shown at the top of every editor form
const FormToolbar = ({ type, draft }) => {
  const fileInput = useRef(null);
  const [candidates, setCandidates] = useState([]);
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState(
    draft.restored ? 'Restored your saved draft.' : '',
  );
  const [error, setError] = useState('');

  const modType = getModType(type);
  const typeName = modType.pluralLabel || type;

  // Items of this type in the connected game folder
  const game = useGameFolder();
  const [gamePick, setGamePick] = useState('');
  const gameEntries =
    game.status === 'ready'
      ? game.library.entries.filter((e) => e.type === type)
      : [];
  const gameLabel = (e) => (e.display ? `${e.name} (${e.display})` : e.name);

  const loadFromGame = async () => {
    const entry = gameEntries.find(
      (e) => gameLabel(e) === gamePick || e.name === gamePick,
    );
    if (!entry) {
      setError(`Pick one of the game's ${typeName} from the list.`);
      return;
    }
    draft.load(copyForMod(type, await entry.build()));
    setCandidates([]);
    setError('');
    setGamePick('');
    setStatus(
      modType.requiresName
        ? `Copied the game's "${entry.name}" as "${entry.name} Custom". Edit it and add it to your mod.`
        : `Loaded the game's ${modType.label.toLowerCase()}. Edit the values you want to change.`,
    );
  };

  const loadCandidate = async (candidate) => {
    draft.load(await candidate.build());
    setCandidates([]);
    setError('');
    setStatus(`Loaded "${candidate.label}". Edit it and export as a new mod.`);
  };

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;

    setStatus('');
    setError('');
    setCandidates([]);
    try {
      const upload = await readImportFile(file);
      if (upload.docs.length === 0) {
        setError(`Couldn't read any XML from ${file.name}.`);
        return;
      }
      const found = findImportCandidates(type, upload);
      if (found.length === 0) {
        setError(`No ${typeName} found in ${file.name}.`);
      } else if (found.length === 1) {
        await loadCandidate(found[0]);
      } else {
        setSelected(0);
        setCandidates(found);
      }
    } catch (err) {
      console.error(err);
      setError(`Couldn't import ${file.name}: ${err.message}`);
    }
  };

  const handleReset = () => {
    if (window.confirm('Clear this form and start over?')) {
      draft.reset();
      setCandidates([]);
      setError('');
      setStatus('');
    }
  };

  return (
    <div className="mb-6 p-3 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {modType.fromXml && (
          <button
            type="button"
            onClick={() => fileInput.current.click()}
            className={`${buttonClass} bg-blue-600 hover:bg-blue-700 text-white`}
          >
            Import from mod or game file
          </button>
        )}
        <button
          type="button"
          onClick={handleReset}
          className={`${buttonClass} bg-gray-700 hover:bg-gray-600`}
        >
          Start over
        </button>
        <span className="text-xs text-gray-400">
          {draft.keepsFiles
            ? 'Saved automatically in this browser, uploaded files included.'
            : "Your work is saved automatically in this browser. Uploaded files are kept once it's added to your mod."}
        </span>
        <input
          ref={fileInput}
          type="file"
          accept=".xml,.zip"
          className="hidden"
          onChange={handleFile}
        />
      </div>

      {modType.fromXml && gameEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">From your game:</span>
          <div className="flex-1 min-w-[14rem] max-w-md">
            <ComboInput
              value={gamePick}
              onChange={setGamePick}
              options={gameEntries.map(gameLabel)}
              placeholder={`Search ${gameEntries.length} ${typeName}`}
            />
          </div>
          <button
            type="button"
            onClick={loadFromGame}
            className={`${buttonClass} bg-green-600 hover:bg-green-700 text-white`}
          >
            Start from it
          </button>
        </div>
      )}
      {modType.fromXml && game.supported && game.status !== 'ready' && (
        <p className="text-xs text-gray-400">
          <Link to="/game" className="text-blue-400 hover:text-blue-300">
            Connect your game folder
          </Link>{' '}
          to start from any of the game's {typeName} in one click.
        </p>
      )}

      {modType.fromXml && (
        <p className="text-xs text-gray-400">
          Load a mod .zip or .xml, or a game file such as
          data/equipment/various.xml to start from an existing item.
        </p>
      )}

      {candidates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm">
            Found {candidates.length} {typeName}. Pick one:
          </label>
          <select
            value={selected}
            onChange={(e) => setSelected(Number(e.target.value))}
            className="bg-gray-700 border border-gray-600 rounded-lg px-2 py-1 text-gray-100 text-sm"
          >
            {candidates.map((c, i) => (
              <option key={i} value={i}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => loadCandidate(candidates[selected])}
            className={`${buttonClass} bg-green-600 hover:bg-green-700 text-white`}
          >
            Load
          </button>
        </div>
      )}

      {status && <p className="text-sm text-green-400">{status}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
};

export default FormToolbar;
