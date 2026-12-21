import { useMemo } from 'react';
import words from 'virtual:thinkerwell/messages/suggestions';
import { useI18n, withWords, type I18nContextValue } from '../i18n';

/**
 * The app's words with the Suggestions' own (the lazily loaded `suggestions`
 * group, src/i18n/lazyGroups.ts), so they load with the pages that show
 * them, never on a first visit.
 */
export function useSuggestionWords(): I18nContextValue {
  const parent = useI18n();
  return useMemo(() => withWords(parent, words), [parent]);
}
