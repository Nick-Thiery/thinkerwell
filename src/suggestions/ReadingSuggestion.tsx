import { useEffect, useState } from 'react';
import { useSuggestionWords } from './useSuggestionWords';
import { useLessonPlayer } from '../lesson/LessonPlayerContext';
import { useLearnerSession } from '../session/LearnerSessionContext';
import { getStore } from '../storage/store';
import type { LessonProgress } from '../storage/types';
import { isWaiting, withAnswer, type SuggestionKey } from './answers';
import { readingResultsFrom } from './observations';
import { readingSuggestion } from './suggest';
import { SuggestionCard } from './SuggestionCard';
import { missedWords } from './words';

/**
 * The reading-level suggestion (PERSONALIZATION_SPEC.md 3.1), at the start
 * of Read. Only for a chosen learner, and only where an educator turned on
 * "Show suggestions to learners" in Settings. Worked out from the learner's
 * saved lessons on this device; nothing is stored but their answer.
 */
export function ReadingSuggestion() {
  const { t } = useSuggestionWords();
  // What the learner chose, not what this lesson can show: someone who chose Advanced is never asked to change level.
  const { chosenReadingLevel, setReadingLevel, settings, lesson } = useLessonPlayer();
  const { activeLearner, reloadLearners } = useLearnerSession();
  const [progress, setProgress] = useState<LessonProgress[] | null>(null);
  const [answered, setAnswered] = useState(false);
  const on = settings.suggestions === true && !!activeLearner;
  const learnerId = activeLearner?.id;

  useEffect(() => {
    if (!on || !learnerId) return;
    let live = true;
    void getStore()
      .then((store) => store.listProgress(learnerId))
      .then((records) => live && setProgress(records))
      .catch(() => live && setProgress([]));
    return () => {
      live = false;
    };
  }, [on, learnerId, lesson.id]);

  if (!on || !activeLearner || !progress || answered) return null;
  const suggestion = readingSuggestion(readingResultsFrom(progress), chosenReadingLevel, missedWords(activeLearner.words));
  if (!suggestion || (suggestion.kind !== 'try-simpler' && suggestion.kind !== 'try-standard')) return null;
  const toSimpler = suggestion.kind === 'try-simpler';
  const key: SuggestionKey = toSimpler ? 'reading:simpler' : 'reading:standard';
  const lessonsDone = progress.filter((p) => p.completedAt).length;
  if (isWaiting(activeLearner, key, lessonsDone)) return null;

  const answer = (response: 'took' | 'no-thanks') => {
    setAnswered(true);
    if (response === 'took') setReadingLevel(toSimpler ? 'simpler' : 'standard');
    const suggestions = withAnswer(activeLearner, key, response, lessonsDone, new Date());
    void getStore()
      .then((store) => store.updateLearner(activeLearner.id, { suggestions }))
      .then(reloadLearners)
      .catch(() => undefined);
  };

  return (
    <SuggestionCard
      message={t(toSimpler ? 'suggestions.reading.trySimpler' : 'suggestions.reading.tryStandard')}
      take={t(toSimpler ? 'suggestions.reading.useSimpler' : 'suggestions.reading.useStandard')}
      decline={t(toSimpler ? 'suggestions.reading.keepStandard' : 'suggestions.reading.keepSimpler')}
      whyLabel={t('suggestions.why')}
      why={t(
        !toSimpler ? 'suggestions.reading.whyEasy' : suggestion.reason.kind === 'reading-tricky' && suggestion.reason.words ? 'suggestions.reading.whyWords' : 'suggestions.reading.whyTricky',
      )}
      onTake={() => answer('took')}
      onDecline={() => answer('no-thanks')}
    />
  );
}
