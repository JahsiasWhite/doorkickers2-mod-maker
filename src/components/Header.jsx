import React from 'react';
import { Link } from 'react-router-dom';
import { useProject } from '../project/ProjectContext.jsx';
import { useGameFolder } from '../gameFolder/GameFolderContext.jsx';

// Top bar on every page, with a shortcut to the mod being built
const Header = () => {
  const { project, storageError } = useProject();
  const count = project?.items.length || 0;
  const game = useGameFolder();
  const gameLabel =
    {
      ready: 'Game connected',
      reconnect: 'Reconnect game',
      loading: 'Reading game...',
    }[game.status] || 'Connect game';

  return (
    <header className="bg-gray-950 border-b border-gray-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
        <Link to="/" className="font-semibold text-white hover:text-blue-400">
          Doorkickers 2 Mod Maker
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          {game.supported && (
            <Link
              to="/game"
              className="text-sm px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-100 whitespace-nowrap"
            >
              <span
                className={`inline-block w-2 h-2 rounded-full mr-2 ${
                  game.status === 'ready' ? 'bg-green-400' : 'bg-gray-500'
                }`}
              />
              {gameLabel}
            </Link>
          )}
          {project && (
            <Link
              to="/mod"
              className="text-sm px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-100 truncate"
            >
              {project.details.title?.trim() || 'Your mod'}
              <span className="ml-2 px-2 py-0.5 rounded-full bg-blue-600 text-white text-xs">
                {count} item{count === 1 ? '' : 's'}
              </span>
            </Link>
          )}
        </div>
      </div>
      {storageError && (
        <p className="px-4 sm:px-8 py-2 bg-yellow-900 text-yellow-100 text-sm text-center">
          Your latest changes aren't saved: {storageError}. Export your mod from{' '}
          <Link to="/mod" className="underline">
            Your mod
          </Link>{' '}
          before closing the page.
        </p>
      )}
    </header>
  );
};

export default Header;
