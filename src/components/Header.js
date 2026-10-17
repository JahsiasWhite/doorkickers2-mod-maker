import React from 'react';
import { Link } from 'react-router-dom';
import { useProject } from '../project/ProjectContext.js';

// Top bar on every page, with a shortcut to the mod being built
const Header = () => {
  const { project } = useProject();
  const count = project?.items.length || 0;

  return (
    <header className="bg-gray-950 border-b border-gray-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
        <Link to="/" className="font-semibold text-white hover:text-blue-400">
          Doorkickers 2 Mod Maker
        </Link>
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
    </header>
  );
};

export default Header;
