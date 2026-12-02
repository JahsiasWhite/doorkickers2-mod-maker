import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  forgetHandle,
  gamePath,
  isSupported,
  loadHandle,
  permission,
  readFile,
  resolveGameFolder,
  saveHandle,
  tryDir,
  writeModFolder,
} from './fileSystem.js';
import { loadGameLibrary } from './gameLibrary.js';
import { checkMods, findModsInFolder } from './modCheck.js';
import { zipEntries } from '../project/projectZip.js';
import { exportFileName } from '../project/projectModel.js';

const GameFolderContext = createContext(null);

/**
 * The user's Door Kickers 2 folder, if they connected it.
 *
 * status: 'unsupported' (browser can't), 'none' (not connected yet),
 *   'reconnect' (remembered, needs a click to allow access again),
 *   'loading', 'ready', or 'error'
 */
export const GameFolderProvider = ({ children }) => {
  const supported = isSupported();
  const [status, setStatus] = useState(supported ? 'none' : 'unsupported');
  const [folderName, setFolderName] = useState('');
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState('');
  const [modsFolderName, setModsFolderName] = useState('');
  // { picked, root, data } and an optional separate mods folder
  const handles = useRef({ game: null, mods: null });

  const open = useCallback(async (picked) => {
    setStatus('loading');
    setError('');
    try {
      const resolved = await resolveGameFolder(picked);
      if (!resolved) {
        setStatus('error');
        setError(
          `"${picked.name}" doesn't look like the Door Kickers 2 folder. Pick the DoorKickers2 folder (the one with data inside).`,
        );
        return false;
      }
      handles.current.game = { picked, ...resolved };
      setFolderName(picked.name);
      setLibrary(await loadGameLibrary(resolved.data));
      setStatus('ready');
      return true;
    } catch (err) {
      console.error(err);
      setStatus('error');
      setError(`Couldn't read the game folder: ${err.message}`);
      return false;
    }
  }, []);

  // Restore remembered folders; reading them again needs permission
  useEffect(() => {
    if (!supported) return;
    (async () => {
      const mods = await loadHandle('mods');
      if (mods) {
        handles.current.mods = mods;
        setModsFolderName(mods.name);
      }
      const game = await loadHandle('game');
      if (!game) return;
      handles.current.game = { picked: game };
      setFolderName(game.name);
      if ((await permission(game, 'read')) === 'granted') open(game);
      else setStatus('reconnect');
    })();
  }, [supported, open]);

  const value = useMemo(() => {
    // Use an already-picked folder handle (the picker, or tests)
    const connectHandle = async (handle) => {
      if (await open(handle)) await saveHandle('game', handle).catch(() => {});
    };

    return {
      supported,
      status,
      folderName,
      library,
      error,
      modsFolderName,
      hasGameRoot: Boolean(handles.current.game?.root),

      // A file from the game, by the path its XML uses ("data/models/x.khm")
      readGameFile: async (path) => {
        const data = handles.current.game?.data;
        if (!data) throw new Error('Connect the game folder first.');
        return readFile(data, gamePath(path));
      },

      // Looks for mods a game update may have broken (see modCheck.js)
      checkMods: (mods, onProgress) => {
        const game = handles.current.game;
        if (!game?.data) throw new Error('Connect the game folder first.');
        return checkMods(mods, { data: game.data, root: game.root }, onProgress);
      },

      // Mods in the game's own mods and mods_upload folders
      findGameMods: async () => {
        const root = handles.current.game?.root;
        if (!root) return [];
        const mods = [];
        for (const folder of ['mods', 'mods_upload']) {
          const dir = await tryDir(root, folder);
          if (dir) {
            const found = await findModsInFolder(dir, 1);
            mods.push(...found.map((m) => ({ ...m, folder })));
          }
        }
        return mods;
      },

      connect: async () => {
        try {
          const handle = await window.showDirectoryPicker({
            id: 'dk2-game',
            mode: 'read',
          });
          await connectHandle(handle);
        } catch (err) {
          if (err.name !== 'AbortError') setError(err.message);
        }
      },
      connectHandle,
      reconnect: async () => {
        const handle = handles.current.game?.picked;
        if (handle && (await permission(handle, 'read', true)) === 'granted') {
          await open(handle);
        }
      },
      disconnect: async () => {
        await forgetHandle('game').catch(() => {});
        handles.current.game = null;
        setLibrary(null);
        setFolderName('');
        setStatus(supported ? 'none' : 'unsupported');
      },

      // Where Install puts mods: a chosen folder, or the game's own mods folder
      installTarget: () =>
        handles.current.mods
          ? modsFolderName
          : handles.current.game?.root
            ? `${folderName}/mods`
            : '',
      chooseModsFolder: async (handle) => {
        try {
          const picked =
            handle ||
            (await window.showDirectoryPicker({
              id: 'dk2-mods',
              mode: 'readwrite',
            }));
          handles.current.mods = picked;
          setModsFolderName(picked.name);
          await saveHandle('mods', picked).catch(() => {});
        } catch (err) {
          if (err.name !== 'AbortError') setError(err.message);
        }
      },
      useGameModsFolder: async () => {
        handles.current.mods = null;
        setModsFolderName('');
        await forgetHandle('mods').catch(() => {});
      },

      /**
       * Writes the mod into the mods folder, replacing an older install.
       * Must be called from a click (the browser asks for write access).
       * Returns the folder written to, e.g. "DoorKickers2/mods/My_Mod".
       */
      install: async (project) => {
        let modsDir = handles.current.mods;
        let label = modsFolderName;
        if (!modsDir) {
          const root = handles.current.game?.root;
          if (!root)
            throw new Error(
              'Connect the DoorKickers2 folder or choose a mods folder first.',
            );
          if ((await permission(root, 'readwrite', true)) !== 'granted') {
            throw new Error(
              'The browser needs permission to write to the game folder.',
            );
          }
          modsDir = await root.getDirectoryHandle('mods', { create: true });
          label = `${folderName}/mods`;
        } else if (
          (await permission(modsDir, 'readwrite', true)) !== 'granted'
        ) {
          throw new Error(
            'The browser needs permission to write to the mods folder.',
          );
        }
        await writeModFolder(modsDir, zipEntries(project));
        return `${label}/${exportFileName(project).replace(/\.zip$/, '')}`;
      },
    };
  }, [supported, status, folderName, library, error, modsFolderName, open]);

  return (
    <GameFolderContext.Provider value={value}>
      {children}
    </GameFolderContext.Provider>
  );
};

export const useGameFolder = () => {
  const context = useContext(GameFolderContext);
  if (!context)
    throw new Error('useGameFolder must be used inside GameFolderProvider');
  return context;
};
