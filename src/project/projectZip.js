import JSZip from 'jszip';
import { findImportCandidates, readImportFile } from '../modImport.js';
import { buildProjectFiles, IMPORTABLE_TYPES, newId } from './projectModel.js';
import { getModType } from '../modTypes/index.js';
import { attr } from '../xml/read.js';

// Builds the mod zip for a project
export const projectToZip = async (project) => {
  const zip = new JSZip();
  for (const { path, content } of buildProjectFiles(project)) {
    zip.file(
      path,
      typeof content === 'string' ? content : await content.arrayBuffer(),
    );
  }
  return zip.generateAsync({ type: 'blob' });
};

/**
 * Reads every item out of a mod .zip (or .xml) so it can become a project.
 * Returns { details, items } in project format.
 */
export const readModFile = async (file) => {
  const upload = await readImportFile(file);

  const items = [];
  for (const type of IMPORTABLE_TYPES) {
    for (const candidate of findImportCandidates(type, upload)) {
      items.push({
        id: newId(),
        type,
        form: {
          ...getModType(type).initial,
          ...(await candidate.build()),
          type,
        },
      });
    }
  }

  const modInfo = upload.docs
    .map((doc) => doc.documentElement)
    .find((root) => root?.tagName === 'Mod');
  const details = modInfo
    ? {
        title: attr(modInfo, 'title'),
        author: attr(modInfo, 'author'),
        description: attr(modInfo, 'description'),
      }
    : {};

  return { details, items };
};
