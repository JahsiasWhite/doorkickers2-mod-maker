import { useState } from 'react';
import { useParams } from 'react-router-dom';
import usePersistentForm from './usePersistentForm.js';
import { useProject } from '../project/ProjectContext.jsx';

/**
 * Form state for an editor page.
 *
 * At /<section>/<item> it's a new, unsaved draft (autosaved to localStorage).
 * At /<section>/<item>/<itemId> it edits that item in the open mod project,
 * and every change is saved to the project (uploaded files included).
 *
 * Returns [form, setForm, draft] where draft has:
 *   itemId    - the project item being edited, or null for a new draft
 *   keepsFiles- whether uploaded files survive a refresh
 *   restored, reset(), load(values), version - see usePersistentForm
 */
const useItemForm = (modType) => {
  const { itemId } = useParams();
  const { project, updateItem } = useProject();
  const [draftForm, setDraftForm, draft] = usePersistentForm(
    modType.type,
    modType.initial,
  );
  const [itemVersion, setItemVersion] = useState(0);

  const item = itemId && project?.items.find((i) => i.id === itemId);
  if (!item) {
    return [
      draftForm,
      setDraftForm,
      { ...draft, itemId: null, keepsFiles: false },
    ];
  }

  const setForm = (updater) => updateItem(itemId, updater);
  const replace = (values) => {
    setForm({ ...modType.initial, ...values, type: modType.type });
    setItemVersion((v) => v + 1);
  };

  return [
    item.form,
    setForm,
    {
      itemId,
      keepsFiles: true,
      restored: false,
      version: `${itemId}-${itemVersion}`,
      reset: () => replace({}),
      load: replace,
    },
  ];
};

export default useItemForm;
