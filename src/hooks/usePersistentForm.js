import { useCallback, useEffect, useRef, useState } from 'react';

const PREFIX = 'dk2mm:draft:';

// Uploaded files can't be stored in localStorage, so they're dropped when saving
const withoutFiles = (key, value) => (value instanceof Blob ? undefined : value);

const loadDraft = (storageKey, initial) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === 'object') {
      return { form: { ...initial, ...saved, type: initial.type }, restored: true };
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

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(form, withoutFiles));
      } catch {}
    }, 300);
    return () => clearTimeout(timer);
  }, [storageKey, form]);

  const reset = useCallback(() => {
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
