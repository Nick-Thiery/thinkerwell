import { useId } from 'react';
import { anyUse, type SuggestionUse } from './suggestionUse';
import { useSuggestionWords } from './useSuggestionWords';

/**
 * The class page's counts of how the Suggestions are used on this device
 * (./suggestionUse.ts): for everyone together, so a teacher or an
 * organisation can see whether learners use them. Counts only; no learner,
 * score or ranking.
 */
export function SuggestionsSummary({ use }: { use: SuggestionUse }) {
  const { t } = useSuggestionWords();
  const titleId = useId();
  return (
    <section className="tw-suggestion-use" aria-labelledby={titleId}>
      <h2 id={titleId} className="h3">
        {t('suggestions.summary.title')}
      </h2>
      <p>{t('suggestions.summary.intro')}</p>
      {anyUse(use) ? (
        <ul>
          <li>{t('suggestions.summary.startingChecks', { count: use.startingChecks })}</li>
          <li>{t('suggestions.summary.taken', { count: use.taken })}</li>
          <li>{t('suggestions.summary.declined', { count: use.declined })}</li>
          <li>{t('suggestions.summary.hints', { count: use.hintsOpened })}</li>
          <li>{t('suggestions.summary.words', { count: use.wordsPractised })}</li>
        </ul>
      ) : (
        <p>{t('suggestions.summary.nothing')}</p>
      )}
    </section>
  );
}
