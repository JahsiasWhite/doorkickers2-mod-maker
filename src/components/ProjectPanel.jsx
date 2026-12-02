import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProject } from '../project/ProjectContext.jsx';
import { isSingleton } from '../project/projectModel.js';
import { getModType } from '../modTypes/index.js';
import { editorPath } from '../routes.js';

const buttonClass =
  'px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200';

// Bottom of every editor: add the item to the open mod, or manage it once added
const ProjectPanel = ({ form, draft }) => {
  const { project, addItem, removeItem, duplicateItem } = useProject();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const modType = getModType(form.type);
  const modTitle = project?.details.title?.trim() || 'your mod';

  if (!project) return null;

  if (draft.itemId) {
    return (
      <div className="p-4 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 space-y-3">
        <p>
          Saved in <span className="font-semibold text-white">{modTitle}</span>.
          Changes save automatically.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/mod"
            className={`${buttonClass} bg-green-600 hover:bg-green-700 text-white`}
          >
            View mod and export
          </Link>
          {modType.requiresName && (
            <button
              type="button"
              className={`${buttonClass} bg-gray-700 hover:bg-gray-600`}
              onClick={() =>
                navigate(editorPath(form.type, duplicateItem(draft.itemId)))
              }
            >
              Duplicate
            </button>
          )}
          <button
            type="button"
            className={`${buttonClass} bg-gray-700 hover:bg-red-700`}
            onClick={() => {
              if (window.confirm('Remove this item from the mod?')) {
                removeItem(draft.itemId);
                navigate('/mod');
              }
            }}
          >
            Remove from mod
          </button>
        </div>
      </div>
    );
  }

  const existing =
    isSingleton(form.type) &&
    project.items.find((item) => item.type === form.type);

  if (existing) {
    return (
      <div className="p-4 rounded-lg bg-gray-800 border border-gray-700 text-gray-300">
        {modTitle} already has {modType.label}. A mod can only have one.{' '}
        <Link
          to={editorPath(form.type, existing.id)}
          className="text-blue-400 hover:text-blue-300"
        >
          Edit it instead
        </Link>
      </div>
    );
  }

  const handleAdd = () => {
    if (modType.requiresName && !form.name?.trim()) {
      setError('Give it a name first.');
      return;
    }
    const id = addItem(form.type, form);
    draft.reset();
    navigate(editorPath(form.type, id), { replace: true });
  };

  return (
    <div className="p-4 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 space-y-2">
      <button
        type="button"
        onClick={handleAdd}
        className={`${buttonClass} w-full bg-green-600 hover:bg-green-700 text-white`}
      >
        Add to {modTitle}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <p className="text-xs text-gray-400">
        Add as many items as you like, then export them all as one mod from the{' '}
        <Link to="/mod" className="text-blue-400 hover:text-blue-300">
          mod page
        </Link>
        .
      </p>
    </div>
  );
};

export default ProjectPanel;
