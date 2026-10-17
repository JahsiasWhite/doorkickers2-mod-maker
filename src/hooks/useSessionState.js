import { useEffect, useState } from 'react';

// useState that survives a page refresh (for remembering which menu is open)
const useSessionState = (key, initial) => {
  const storageKey = 'dk2mm:nav:' + key;
  const [value, setValue] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved !== null ? JSON.parse(saved) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
    } catch {}
  }, [storageKey, value]);

  return [value, setValue];
};

export default useSessionState;
