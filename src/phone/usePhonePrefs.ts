// The phone's page choices as state that is kept on this phone whenever it changes (see phonePrefs.ts).
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { loadPrefs, savePrefs, type PagePrefs } from './phonePrefs';

export function usePhonePrefs(): [PagePrefs, Dispatch<SetStateAction<PagePrefs>>] {
  const [prefs, setPrefs] = useState(() => loadPrefs());
  useEffect(() => savePrefs(prefs), [prefs]);
  return [prefs, setPrefs];
}
