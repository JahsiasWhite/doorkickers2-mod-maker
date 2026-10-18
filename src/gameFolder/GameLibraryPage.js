import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGameFolder } from './GameFolderContext.js';
import { copyForMod } from './gameLibrary.js';
import { useProject } from '../project/ProjectContext.js';
import { isSingleton } from '../project/projectModel.js';
import { getModType } from '../modTypes/index.js';
import { editorPath } from '../routes.js';
import {
  inputClass,
  smallButtonClass,
} from '../components/editor/EditorParts.js';

const TYPE_ORDER = [
  'firearm',
  'ammo',
  'scope',
  'armor',
  'squad',
  'humanParams',
  'soundRanges',
  'xpTables',
];
const MAX_ROWS = 200;

const panelClass = 'p-4 rounded-lg bg-gray-800 border border-gray-700';

/**
 * Adds a game item to the open mod as an editable copy and opens its editor.
 * Game settings replace the mod's existing copy instead of adding a second.
 */
export const useCopyFromGame = () => {
  const { project, addItem, updateItem } = useProject();
  const navigate = useNavigate();
  return async (entry) => {
    const form = copyForMod(entry.type, await entry.build());
    const existing =
      isSingleton(entry.type) &&
      project?.items.find((i) => i.type === entry.type);
    let id;
    if (existing) {
      updateItem(existing.id, form);
      id = existing.id;
    } else {
      id = addItem(entry.type, form);
    }
    navigate(editorPath(entry.type, id));
  };
};

const ConnectPanel = () => {
  const game = useGameFolder();

  if (game.status === 'unsupported') {
    return (
      <div className={`${panelClass} space-y-2`}>
        <p className="text-white font-medium">
          Your browser can't open folders.
        </p>
        <p className="text-gray-400 text-sm">
          Connecting your game folder works in Chrome and Edge. You can still
          import single files with the Import button in each editor, and
          download your mod as a zip.
        </p>
      </div>
    );
  }

  if (game.status === 'reconnect') {
    return (
      <div className={`${panelClass} space-y-3`}>
        <p className="text-gray-300">
          Your game folder{' '}
          <span className="text-white font-medium">{game.folderName}</span> is
          remembered. The browser needs a click to let the site read it again.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={game.reconnect}
            className={`${smallButtonClass} bg-blue-600 hover:bg-blue-700`}
          >
            Allow access
          </button>
          <button
            type="button"
            onClick={game.disconnect}
            className={smallButtonClass}
          >
            Forget it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${panelClass} space-y-3`}>
      <p className="text-gray-300">
        Pick your <span className="text-white font-medium">DoorKickers2</span>{' '}
        folder, for example{' '}
        <code className="text-gray-200">
          D:\Steam\steamapps\common\DoorKickers2
        </code>
        . (In Steam: right-click the game, Manage, Browse local files.)
      </p>
      <ul className="text-sm text-gray-400 list-disc pl-5 space-y-1">
        <li>
          Then copy any weapon, ammo, scope, armor, squad or game setting into
          your mod with one click.
        </li>
        <li>Files are read on your computer. Nothing is uploaded.</li>
        <li>The site only asks to write when you install a mod.</li>
      </ul>
      <button
        type="button"
        onClick={game.connect}
        disabled={game.status === 'loading'}
        className="px-4 py-2 rounded-lg font-medium bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
      >
        {game.status === 'loading'
          ? 'Reading game files...'
          : 'Connect game folder'}
      </button>
      {game.error && <p className="text-sm text-red-400">{game.error}</p>}
    </div>
  );
};

const Library = () => {
  const game = useGameFolder();
  const copyFromGame = useCopyFromGame();
  const [type, setType] = useState('firearm');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');

  const { entries, counts } = game.library;
  const types = TYPE_ORDER.filter((t) => counts[t]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter(
      (e) =>
        e.type === type &&
        (!q ||
          e.name.toLowerCase().includes(q) ||
          e.display.toLowerCase().includes(q)),
    );
  }, [entries, type, search]);

  const copy = async (entry) => {
    setBusy(entry.key);
    try {
      await copyFromGame(entry);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-4">
      <div
        className={`${panelClass} flex flex-wrap items-center justify-between gap-2`}
      >
        <p className="text-gray-300">
          Connected to{' '}
          <span className="text-white font-medium">{game.folderName}</span>:{' '}
          {entries.length} items from {game.library.stats.files} game files.
        </p>
        <button
          type="button"
          onClick={game.disconnect}
          className={smallButtonClass}
        >
          Disconnect
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {types.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={type === t}
            onClick={() => setType(t)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              type === t
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            {getModType(t).label} ({counts[t]})
          </button>
        ))}
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={`Search ${getModType(type).pluralLabel || 'items'} by name`}
        aria-label="Search game items"
        className={inputClass}
      />

      <ul className={`${panelClass} divide-y divide-gray-700 p-0`}>
        {matches.slice(0, MAX_ROWS).map((entry) => (
          <li
            key={entry.key}
            className="flex flex-wrap items-center gap-3 px-4 py-2"
          >
            <div className="flex-1 min-w-[12rem]">
              <div className="text-white">{entry.display || entry.name}</div>
              <div className="text-xs text-gray-400 font-mono">
                {entry.name} · {entry.file}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copy(entry)}
              disabled={Boolean(busy)}
              className={`${smallButtonClass} bg-green-700 hover:bg-green-600`}
            >
              {busy === entry.key ? 'Copying...' : 'Copy into my mod'}
            </button>
          </li>
        ))}
        {matches.length === 0 && (
          <li className="px-4 py-3 text-gray-400">Nothing matches.</li>
        )}
        {matches.length > MAX_ROWS && (
          <li className="px-4 py-3 text-gray-400">
            Showing {MAX_ROWS} of {matches.length}. Search to narrow it down.
          </li>
        )}
      </ul>
    </div>
  );
};

const GameLibraryPage = () => {
  const game = useGameFolder();
  return (
    <div className="p-8 bg-gray-900 text-gray-100 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Your game files</h1>
        <p className="text-gray-400 mt-1">
          Start from the game's own items. Copies go into{' '}
          <Link to="/mod" className="text-blue-400 hover:text-blue-300">
            your mod
          </Link>{' '}
          with " Custom" added to their name, so the game's originals stay as
          they are.
        </p>
      </div>
      {game.status === 'ready' ? <Library /> : <ConnectPanel />}
    </div>
  );
};

export default GameLibraryPage;
