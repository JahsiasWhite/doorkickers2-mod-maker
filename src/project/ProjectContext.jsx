import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as model from './projectModel.js';
import {
  deleteStoredProject,
  loadCurrentProjectId,
  loadProjects,
  saveCurrentProjectId,
  saveProject,
} from './storage.js';

const AUTHOR_KEY = 'dk2mm:author';
const SAVE_DELAY_MS = 400;

const ProjectContext = createContext(null);

const rememberedAuthor = () => {
  try {
    return localStorage.getItem(AUTHOR_KEY) || '';
  } catch {
    return '';
  }
};

// A message people can act on, especially when uploads fill the browser's storage
const storageMessage = (err) => {
  if (err?.name === 'QuotaExceededError') {
    return 'Browser storage is full. Export your mods as zips, then remove large uploads (music, models) or delete mods you no longer need';
  }
  return err?.message || 'Could not save to browser storage';
};

const newProject = (details) =>
  model.createProject({ author: rememberedAuthor(), ...details });

/**
 * Holds every mod project and which one is open. Changes are saved to
 * IndexedDB shortly after they happen.
 */
export const ProjectProvider = ({ children }) => {
  const [projects, setProjects] = useState({});
  const [currentId, setCurrentId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState(null);
  const dirty = useRef(new Set());
  const pendingSaves = useRef(0);
  const latest = useRef(projects);
  latest.current = projects;

  useEffect(() => {
    let cancelled = false;
    loadProjects()
      .catch((err) => {
        setStorageError(storageMessage(err));
        return [];
      })
      .then((stored) => {
        if (cancelled) return;
        const byId = Object.fromEntries(stored.map((p) => [p.id, p]));
        let id = loadCurrentProjectId();
        if (!byId[id]) {
          id = stored.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id;
        }
        if (!id) {
          const first = newProject();
          byId[first.id] = first;
          dirty.current.add(first.id);
          id = first.id;
        }
        setProjects(byId);
        setCurrentId(id);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const flush = useCallback(() => {
    dirty.current.forEach((id) => {
      const project = latest.current[id];
      if (project) {
        pendingSaves.current += 1;
        saveProject(project)
          .then(() => setStorageError(null))
          .catch((err) => setStorageError(storageMessage(err)))
          .finally(() => {
            pendingSaves.current -= 1;
          });
      }
    });
    dirty.current.clear();
  }, []);

  // Save shortly after changes, and right away if the page is closed
  useEffect(() => {
    if (loading || dirty.current.size === 0) return;
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [projects, loading, flush]);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [flush]);

  // The browser doesn't wait for a save started while the tab closes, so if
  // one is still due, start it and ask the person to stay a moment
  useEffect(() => {
    const warn = (event) => {
      if (dirty.current.size === 0 && pendingSaves.current === 0) return;
      flush();
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [flush]);

  useEffect(() => {
    if (currentId) saveCurrentProjectId(currentId);
  }, [currentId]);

  const change = useCallback((id, fn) => {
    setProjects((prev) => {
      if (!prev[id]) return prev;
      dirty.current.add(id);
      return { ...prev, [id]: { ...fn(prev[id]), updatedAt: Date.now() } };
    });
  }, []);

  const changeCurrent = useCallback(
    (fn) => change(currentId, fn),
    [change, currentId],
  );

  const value = useMemo(() => {
    const project = projects[currentId] || null;

    const putProject = (created) => {
      dirty.current.add(created.id);
      setProjects((prev) => ({ ...prev, [created.id]: created }));
      setCurrentId(created.id);
      return created.id;
    };

    return {
      loading,
      storageError,
      project,
      projects: Object.values(projects).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      ),

      addItem: (type, form) => {
        const id = model.newId();
        changeCurrent((p) => model.addItem(p, type, form, id));
        return id;
      },
      updateItem: (itemId, updater) =>
        changeCurrent((p) => model.updateItem(p, itemId, updater)),
      removeItem: (itemId) => changeCurrent((p) => model.removeItem(p, itemId)),
      duplicateItem: (itemId) => {
        const id = model.newId();
        changeCurrent((p) => model.duplicateItem(p, itemId, id));
        return id;
      },
      setDetails: (patch) => {
        if (patch.author !== undefined) {
          try {
            localStorage.setItem(AUTHOR_KEY, patch.author);
          } catch {}
        }
        changeCurrent((p) => ({ ...p, details: { ...p.details, ...patch } }));
      },

      createProject: (details) => putProject(newProject(details)),
      // Adds a project read from a mod file: { details, items }
      importProject: ({ details, items }) =>
        putProject({ ...newProject(details), items }),
      switchProject: (id) => setCurrentId(id),
      deleteProject: (id) => {
        deleteStoredProject(id).catch((err) =>
          setStorageError(storageMessage(err)),
        );
        dirty.current.delete(id);
        let rest = Object.values(projects).filter((p) => p.id !== id);
        if (rest.length === 0) {
          rest = [newProject()];
          dirty.current.add(rest[0].id);
        }
        setProjects(Object.fromEntries(rest.map((p) => [p.id, p])));
        if (id === currentId) setCurrentId(rest[0].id);
      },
    };
  }, [projects, currentId, loading, storageError, changeCurrent]);

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context)
    throw new Error('useProject must be used inside ProjectProvider');
  return context;
};
