import { useEffect, useState } from 'react';
import { getStore } from '../storage/store';

/** Whether an educator turned on "Show suggestions to learners" on this device (settings.suggestions; off until read or when missing). */
export function useSuggestionsOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void getStore()
      .then((store) => store.getSettings())
      .then((settings) => live && setOn(settings.suggestions === true))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return on;
}
