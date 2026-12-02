import React, { useRef, useState } from 'react';
import { useGameFolder } from './GameFolderContext.jsx';
import { findModsInFolder, findModsInZip, versionLabel } from './modCheck.js';
import { smallButtonClass } from '../components/editor/EditorParts.jsx';

const panelClass = 'p-4 rounded-lg bg-gray-800 border border-gray-700';

const ModResult = ({ mod }) => {
  const outdated = mod.replaced.filter((r) => r.status === 'outdated');
  const unknown = mod.replaced.filter((r) => r.status === 'unknown');
  const made = versionLabel(mod.gameVersion);

  return (
    <li className="px-4 py-3 space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span
          className={`inline-block w-2 h-2 rounded-full ${
            mod.problems ? 'bg-yellow-400' : 'bg-green-400'
          }`}
        />
        <span className="text-white">{mod.title || mod.name}</span>
        <span className="text-xs text-gray-400 font-mono">
          {mod.folder ? `${mod.folder}/` : ''}
          {mod.name}
          {made && ` · made for ${made}`}
        </span>
      </div>

      {mod.problems === 0 && unknown.length === 0 && (
        <p className="text-sm text-gray-400 pl-5">
          {mod.replaced.length
            ? `Replaces ${mod.replaced.length} game file${mod.replaced.length === 1 ? '' : 's'}, all up to date.`
            : 'No problems found.'}
        </p>
      )}

      {outdated.map((r) => (
        <p key={r.path} className="text-sm text-yellow-200 pl-5">
          <span className="font-mono">{r.path}</span> is a copy of the game's{' '}
          {r.basedOn} file, which later updates changed. The mod replaces the
          whole file, so anything the game added to it since is missing.
        </p>
      ))}

      {mod.music.map((m) => (
        <p key={m.id} className="text-sm text-yellow-200 pl-5">
          <span className="font-mono">{m.id}</span>: the game now has{' '}
          {m.gameTracks} tracks and the mod lists {m.modTracks}, so some of the
          game's own tracks may still play.
        </p>
      ))}

      {unknown.length > 0 && (
        <p className="text-sm text-gray-400 pl-5">
          Replaces{' '}
          {unknown.map((r, i) => (
            <React.Fragment key={r.path}>
              {i > 0 && ', '}
              <span className="font-mono">{r.path}</span>
            </React.Fragment>
          ))}
          . Connect the whole DoorKickers2 folder to check whether the game
          changed {unknown.length === 1 ? 'it' : 'them'}.
        </p>
      )}
    </li>
  );
};

/**
 * Checks mods for files that a game update has made outdated.
 */
const ModCheck = () => {
  const game = useGameFolder();
  const zipInput = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const run = async (findMods) => {
    setError('');
    setBusy('Looking for mods...');
    try {
      const mods = await findMods();
      if (mods.length === 0) {
        setResult(null);
        setError('No mods found there (a mod folder has a mod.xml in it).');
        return;
      }
      setBusy(`Checking ${mods.length} mod${mods.length === 1 ? '' : 's'}...`);
      const checked = await game.checkMods(mods, (message) =>
        setBusy(message || 'Checking...'),
      );
      setResult({
        ...checked,
        mods: checked.mods
          .map((m, i) => ({ ...m, folder: mods[i].folder }))
          // problems first, then mods that replace game files
          .sort(
            (a, b) =>
              b.problems - a.problems ||
              b.replaced.length - a.replaced.length,
          ),
      });
    } catch (err) {
      console.error(err);
      setError(`Couldn't check the mods: ${err.message}`);
    } finally {
      setBusy('');
    }
  };

  const pickFolder = async () => {
    let handle;
    try {
      handle = await window.showDirectoryPicker({ id: 'dk2-check', mode: 'read' });
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
      return;
    }
    run(() => findModsInFolder(handle));
  };

  const pickZip = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) run(() => findModsInZip(file, file.name));
  };

  const problems = result?.mods.filter((m) => m.problems).length || 0;

  return (
    <div className={`${panelClass} space-y-3`}>
      <div>
        <h2 className="text-lg font-semibold text-white">
          Check mods after a game update
        </h2>
        <p className="text-sm text-gray-400 mt-1">
          Finds mods that replace a game file with a copy from an older version
          of the game. Workshop mods you subscribe to are in{' '}
          <span className="font-mono">steamapps/workshop/content/1239080</span>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {game.hasGameRoot && (
          <button
            type="button"
            onClick={() => run(game.findGameMods)}
            disabled={Boolean(busy)}
            className={`${smallButtonClass} bg-blue-600 hover:bg-blue-700 disabled:opacity-50`}
          >
            Check mods in my game folder
          </button>
        )}
        <button
          type="button"
          onClick={pickFolder}
          disabled={Boolean(busy)}
          className={`${smallButtonClass} disabled:opacity-50`}
        >
          Check a mod folder...
        </button>
        <button
          type="button"
          onClick={() => zipInput.current?.click()}
          disabled={Boolean(busy)}
          className={`${smallButtonClass} disabled:opacity-50`}
        >
          Check a mod .zip...
        </button>
        <input
          ref={zipInput}
          type="file"
          accept=".zip"
          className="hidden"
          onChange={pickZip}
        />
      </div>

      {busy && <p className="text-sm text-gray-300">{busy}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}

      {result && !busy && (
        <div className="space-y-2">
          <p className="text-sm text-gray-300">
            {problems
              ? `${problems} of ${result.mods.length} mod${result.mods.length === 1 ? '' : 's'} may be broken by updates`
              : `No problems found in ${result.mods.length} mod${result.mods.length === 1 ? '' : 's'}`}
            {result.gameVersion && ` (game is at ${result.gameVersion})`}.
          </p>
          <ul className="rounded-lg border border-gray-700 divide-y divide-gray-700 max-h-[32rem] overflow-y-auto">
            {result.mods.map((mod) => (
              <ModResult key={`${mod.folder}/${mod.name}`} mod={mod} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ModCheck;
