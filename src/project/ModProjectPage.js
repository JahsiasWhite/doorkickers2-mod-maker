import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProject } from './ProjectContext.js';
import { exportFileName, itemName, validateProject } from './projectModel.js';
import { projectToZip, readModFile } from './projectZip.js';
import { getModType } from '../modTypes/index.js';
import SECTIONS, { editorPath } from '../routes.js';
import SingleInput from '../components/SingleInput.js';
import SingleFileUpload from '../components/SingleFileUpload.js';
import { useGameFolder } from '../gameFolder/GameFolderContext.js';

/**
 * One-click install: writes the mod straight into the game's mods folder
 * (or one the user chose), replacing an earlier install of it.
 */
const InstallButton = ({ project, disabled }) => {
  const game = useGameFolder();
  const [state, setState] = useState({ busy: false, message: '', error: '' });

  if (!game.supported) return null;
  const target = game.installTarget();

  const install = async () => {
    setState({ busy: true, message: '', error: '' });
    try {
      const folder = await game.install(project);
      setState({
        busy: false,
        error: '',
        message: `Installed to ${folder}. Enable it in the game's Mods menu, or press Ctrl+Shift+R in game to reload.`,
      });
    } catch (err) {
      console.error(err);
      setState({ busy: false, message: '', error: err.message });
    }
  };

  if (!target) {
    return (
      <p className="text-sm text-gray-300">
        <Link to="/game" className="text-blue-400 hover:text-blue-300">
          Connect your game folder
        </Link>{' '}
        to install with one click, or{' '}
        <button
          type="button"
          onClick={() => game.chooseModsFolder()}
          className="text-blue-400 hover:text-blue-300"
        >
          choose a mods folder
        </button>
        .
      </p>
    );
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={disabled || state.busy}
        onClick={install}
        className="w-full px-4 py-2 rounded-lg font-medium bg-green-600 hover:bg-green-700 text-white disabled:bg-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed"
      >
        {state.busy ? 'Installing...' : 'Install into game'}
      </button>
      <p className="text-xs text-gray-400">
        Installs to <span className="font-mono text-gray-300">{target}</span>.{' '}
        {game.modsFolderName ? (
          <button
            type="button"
            onClick={game.useGameModsFolder}
            className="text-blue-400 hover:text-blue-300"
          >
            Use the game folder's mods instead
          </button>
        ) : (
          <>
            Game updates can clear this folder; to keep mods safe, choose{' '}
            <span className="font-mono">
              %LOCALAPPDATA%\KillHouseGames\DoorKickers2\mods
            </span>{' '}
            <button
              type="button"
              onClick={() => game.chooseModsFolder()}
              className="text-blue-400 hover:text-blue-300"
            >
              as the mods folder
            </button>
            .
          </>
        )}
      </p>
      {state.message && (
        <p className="text-sm text-green-400">{state.message}</p>
      )}
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
    </div>
  );
};

const buttonClass =
  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-200';

const panelClass = 'p-4 rounded-lg bg-gray-800 border border-gray-700';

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

// Every editor that can add an item to a mod, grouped by section
const ADDABLE = SECTIONS.filter(
  (s) => s.type || s.items?.some((i) => i.type),
).map((section) => ({
  title: section.title.replace(/^(Create New|Edit) /, ''),
  items: section.type
    ? [{ type: section.type, title: section.title.replace(/^Create New /, '') }]
    : section.items.filter((i) => i.type),
}));

const ProjectSwitcher = () => {
  const {
    project,
    projects,
    switchProject,
    createProject,
    deleteProject,
    importProject,
  } = useProject();
  const fileInput = useRef(null);
  const [message, setMessage] = useState('');

  const handleImport = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = await readModFile(file);
      if (imported.items.length === 0) {
        setMessage(
          `No items the mod maker can edit were found in ${file.name}.`,
        );
        return;
      }
      if (!imported.details.title) {
        imported.details.title = file.name.replace(/\.(zip|xml)$/i, '');
      }
      importProject(imported);
      setMessage(
        `Imported ${imported.items.length} item${imported.items.length === 1 ? '' : 's'} from ${file.name} as a new mod.`,
      );
    } catch (err) {
      console.error(err);
      setMessage(`Couldn't import ${file.name}: ${err.message}`);
    }
  };

  return (
    <div className={`${panelClass} space-y-2`}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-gray-300" htmlFor="project-select">
          Mod
        </label>
        <select
          id="project-select"
          value={project.id}
          onChange={(e) => switchProject(e.target.value)}
          className="bg-gray-700 border border-gray-600 rounded-lg px-2 py-1.5 text-gray-100 text-sm"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.details.title?.trim() || 'Untitled mod'} ({p.items.length})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => createProject()}
          className={`${buttonClass} bg-gray-700 hover:bg-gray-600 text-gray-100`}
        >
          New mod
        </button>
        <button
          type="button"
          onClick={() => fileInput.current.click()}
          className={`${buttonClass} bg-gray-700 hover:bg-gray-600 text-gray-100`}
        >
          Import a mod (.zip)
        </button>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                `Delete "${project.details.title || 'Untitled mod'}" and all its items?`,
              )
            ) {
              deleteProject(project.id);
            }
          }}
          className={`${buttonClass} bg-gray-700 hover:bg-red-700 text-gray-100`}
        >
          Delete mod
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".zip,.xml"
          className="hidden"
          onChange={handleImport}
        />
      </div>
      {message && <p className="text-sm text-green-400">{message}</p>}
    </div>
  );
};

const ItemList = ({ problemsByItem }) => {
  const { project, removeItem, duplicateItem } = useProject();
  const navigate = useNavigate();

  if (project.items.length === 0) {
    return (
      <p className="text-gray-400">
        No items yet. Pick something to add below.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-gray-700">
      {project.items.map((item) => {
        const modType = getModType(item.type);
        const problems = problemsByItem[item.id] || [];
        return (
          <li key={item.id} className="py-3 flex flex-wrap items-center gap-3">
            <span className="text-xs uppercase tracking-wide text-gray-400 w-32">
              {modType.label}
            </span>
            <Link
              to={editorPath(item.type, item.id)}
              className="flex-1 min-w-0 text-white hover:text-blue-400 font-medium truncate"
            >
              {itemName(item)}
            </Link>
            {problems.length > 0 && (
              <span className="text-xs text-red-400">
                {problems.length} problem{problems.length === 1 ? '' : 's'}
              </span>
            )}
            <div className="flex gap-2">
              <Link
                to={editorPath(item.type, item.id)}
                className={`${buttonClass} bg-gray-700 hover:bg-gray-600 text-gray-100`}
              >
                Edit
              </Link>
              {modType.requiresName && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(editorPath(item.type, duplicateItem(item.id)))
                  }
                  className={`${buttonClass} bg-gray-700 hover:bg-gray-600 text-gray-100`}
                >
                  Duplicate
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(`Remove "${itemName(item)}" from the mod?`)
                  ) {
                    removeItem(item.id);
                  }
                }}
                className={`${buttonClass} bg-gray-700 hover:bg-red-700 text-gray-100`}
              >
                Remove
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

const ModProjectPage = () => {
  const { project, loading, storageError, setDetails } = useProject();
  const [exporting, setExporting] = useState(false);

  if (loading || !project) {
    return <div className="p-8 text-gray-300">Loading your mod...</div>;
  }

  const { errors, warnings } = validateProject(project);
  const problemsByItem = {};
  errors.forEach((p) => {
    if (!p.itemId) return;
    problemsByItem[p.itemId] = [...(problemsByItem[p.itemId] || []), p];
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      downloadBlob(await projectToZip(project), exportFileName(project));
    } finally {
      setExporting(false);
    }
  };

  const { details } = project;

  return (
    <div className="p-8 bg-gray-900 text-gray-100 max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Your mod</h1>

      {storageError && (
        <p className="p-3 rounded bg-yellow-900 text-yellow-100 text-sm">
          Your browser blocked saving ({storageError}), so this mod will be lost
          when you close the page. Export it before leaving.
        </p>
      )}

      <ProjectSwitcher />

      <section className={`${panelClass} space-y-4`}>
        <h2 className="text-lg font-semibold">Details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SingleInput
            title="Mod Title"
            value={details.title}
            onChange={(e) => setDetails({ title: e.target.value })}
          />
          <SingleInput
            title="Mod Author"
            value={details.author}
            onChange={(e) => setDetails({ author: e.target.value })}
          />
          <SingleInput
            title="Mod Description"
            value={details.description}
            onChange={(e) => setDetails({ description: e.target.value })}
          />
          <div className="text-gray-300">
            <label className="block text-sm font-medium">
              Mod Image{details.image ? `: ${details.image.name}` : ''}
            </label>
            <SingleFileUpload
              onFileUpload={(file) => setDetails({ image: file })}
              accept="image/*"
            />
          </div>
        </div>
      </section>

      <section className={`${panelClass} space-y-3`}>
        <h2 className="text-lg font-semibold">
          Items ({project.items.length})
        </h2>
        <ItemList problemsByItem={problemsByItem} />
      </section>

      <section className={`${panelClass} space-y-3`}>
        <h2 className="text-lg font-semibold">Add to this mod</h2>
        {ADDABLE.map((group) => (
          <div key={group.title} className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-gray-400 w-32">{group.title}</span>
            {group.items.map((item) => (
              <Link
                key={item.type}
                to={editorPath(item.type)}
                className={`${buttonClass} bg-gray-700 hover:bg-blue-600 text-gray-100`}
              >
                {item.title}
              </Link>
            ))}
          </div>
        ))}
      </section>

      <section className={`${panelClass} space-y-3`}>
        <h2 className="text-lg font-semibold">Export</h2>
        {errors.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-red-400 space-y-1">
            {errors.map((p, i) => (
              <li key={i}>{p.message}</li>
            ))}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-yellow-400 space-y-1">
            {warnings.map((p, i) => (
              <li key={i}>{p.message}</li>
            ))}
          </ul>
        )}
        <InstallButton project={project} disabled={errors.length > 0} />
        <button
          type="button"
          disabled={errors.length > 0 || exporting}
          onClick={handleExport}
          className="w-full px-4 py-2 rounded-lg font-medium bg-gray-700 hover:bg-gray-600 text-white disabled:bg-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed"
        >
          {exporting
            ? 'Building zip...'
            : `Download ${exportFileName(project)}`}
        </button>
        <p className="text-xs text-gray-400">
          Or unzip the download into the game's mods folder.{' '}
          <Link to="/how-to" className="text-blue-400 hover:text-blue-300">
            How to install mods
          </Link>
        </p>
      </section>
    </div>
  );
};

export default ModProjectPage;
