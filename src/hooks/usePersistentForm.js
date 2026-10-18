import { useCallback, useEffect, useRef, useState } from 'react';

const PREFIX = 'dk2mm:draft:';

// Uploaded files can't be stored in localStorage, so they're dropped when saving
const withoutFiles = (key, value) =>
  value instanceof Blob ? undefined : value;

const loadDraft = (storageKey, initial) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === 'object') {
      const form = { ...initial, ...saved, type: initial.type };
      // only call it restored if it holds something besides the defaults
      const changed =
        JSON.stringify(form, withoutFiles) !==
        JSON.stringify(initial, withoutFiles);
      return { form, restored: changed };
    }
  } catch {}
  return { form: initial, restored: false };
};

/**
 * useState for a mod form that autosaves to localStorage, so a refresh or an
 * accidental "Back" doesn't throw away the user's work.
 *
 * Returns [form, setForm, draft] where draft has:
 *   restored - true if the form was filled from a saved draft
 *   reset()  - clears the draft and goes back to the initial values
 *   load(values) - replaces the form with imported values
 *   version  - changes on reset/load; use as a `key` to remount uncontrolled inputs
 */
const usePersistentForm = (key, initial) => {
  const storageKey = PREFIX + key;
  const initialRef = useRef(initial);
  const [{ form: startForm, restored }] = useState(() =>
    loadDraft(storageKey, initial),
  );
  const [form, setForm] = useState(startForm);
  const [version, setVersion] = useState(0);
  const latest = useRef(form);
  latest.current = form;
  const pending = useRef(false);
  // Only the user's changes are saved, not the form we start (or reset) with,
  // so an untouched form never comes back as a "restored draft"
  const skipSave = useRef(true);

  const save = useCallback(() => {
    if (!pending.current) return;
    pending.current = false;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(latest.current, withoutFiles),
      );
    } catch {}
  }, [storageKey]);

  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return undefined;
    }
    pending.current = true;
    const timer = setTimeout(save, 300);
    return () => clearTimeout(timer);
  }, [form, save]);

  // Leaving the page before the timer fires still keeps the last edits
  useEffect(() => save, [save]);

  const reset = useCallback(() => {
    pending.current = false;
    if (latest.current !== initialRef.current) skipSave.current = true;
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setForm(initialRef.current);
    setVersion((v) => v + 1);
  }, [storageKey]);

  const load = useCallback((values) => {
    setForm({
      ...initialRef.current,
      ...values,
      type: initialRef.current.type,
    });
    setVersion((v) => v + 1);
  }, []);

  return [form, setForm, { restored, reset, load, version }];
};

export default usePersistentForm;
