import { useMemo } from 'react';
import words from 'virtual:thinkerwell/messages/aboutPage';
import { useI18n, withWords } from '../../i18n';

/** About's words load with this page, not with the app (src/i18n/lazyGroups.ts). */
export function useAboutWords() {
  const parent = useI18n();
  return useMemo(() => withWords(parent, words), [parent]);
}
