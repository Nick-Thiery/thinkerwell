import { useId, useState } from 'react';
import { Button, Icon } from '../components/ds';
import { useLearnerSession } from '../session';
import { getStore } from '../storage/store';
import type { Learner } from '../storage/types';
import { withAnswer } from './answers';
import { useSuggestionWords } from './useSuggestionWords';

/**
 * The offer of the optional starting check on the learner Home: only for a
 * learner who hasn't finished a lesson, taken the check or skipped it.
 * "Skip for now" is remembered on the learner (Learner.suggestions, key
 * "start") and the offer doesn't come back; the check stays at
 * /start-check. Only where Settings turned Suggestions on.
 */
export default function StartCheckOffer({ learner, lessonsDone }: { learner: Learner; lessonsDone: number }) {
  const { t } = useSuggestionWords();
  const { reloadLearners } = useLearnerSession();
  const titleId = useId();
  const [skipped, setSkipped] = useState(false);
  if (skipped || lessonsDone > 0 || learner.startingCheck || learner.suggestions?.start) return null;

  const skip = () => {
    setSkipped(true);
    void getStore()
      .then((store) => store.updateLearner(learner.id, { suggestions: withAnswer(learner, 'start', 'no-thanks', lessonsDone, new Date()) }))
      .then(reloadLearners)
      .catch(() => undefined);
  };

  return (
    <aside className="tw-suggestion" aria-labelledby={titleId}>
      <Icon name="Target" size={22} className="tw-suggestion-icon" />
      <div className="tw-suggestion-body">
        <h2 id={titleId} className="tw-suggestion-message">
          {t('suggestions.start.offerTitle')}
        </h2>
        <p className="tw-suggestion-lesson">{t('suggestions.start.offerBody')}</p>
        <div className="tw-suggestion-actions">
          <Button variant="secondary" href="/start-check">
            {t('suggestions.start.offerStart')}
          </Button>
          <Button variant="ghost" onClick={skip}>
            {t('suggestions.start.offerSkip')}
          </Button>
        </div>
      </div>
    </aside>
  );
}
