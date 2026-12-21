import { useEffect, useId, useMemo, useState } from 'react';
import { Button, DefinitionCard, Icon } from '../components/ds';
import { useContent } from '../content/useContent';
import { glossaryMeaning } from '../lesson/glossaryMeaning';
import { useLearnerSession } from '../session';
import { getStore } from '../storage/store';
import type { Learner, LessonProgress, WordReview } from '../storage/types';
import { useSuggestionWords } from './useSuggestionWords';
import { afterReview, dueWords, type WordToReview } from './words';
// Its styles (.tw-words-*) are in ./SuggestionCard.css, imported only by
// ./SuggestionCard.tsx: the site has one stylesheet (cssCodeSplit: false), and
// a second import made a CSS-only chunk that the build then dropped while the
// first-page preload and the precache still named it (a 404 offline).

/**
 * "My words" on the learner home (PERSONALIZATION_SPEC.md, section 0, part
 * 4): the glossary words this learner opened come back for a short review,
 * spaced out (./words.ts). One at a time: the word, "Show meaning" (the
 * definition, an example and the meaning in their own language where a
 * native speaker wrote one), then "I knew it" or "Not yet". Only where
 * Settings turned Suggestions on; Exploring Our World's words for now.
 * Nothing leaves the device, and nothing is scored.
 */
export default function MyWordsCard({ learner }: { learner: Learner }) {
  const { t, tx, contentLang, definition: locale } = useSuggestionWords();
  const content = useContent();
  const { reloadLearners } = useLearnerSession();
  const titleId = useId();
  const [queue, setQueue] = useState<WordToReview[] | null>(null);
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(false);
  const [closed, setClosed] = useState(false);
  const [reviews, setReviews] = useState<Record<string, WordReview>>(learner.words ?? {});

  const glossaryOf = useMemo(() => {
    const lessons = new Map(content.getLessons().map((l) => [l.id, l]));
    return (lessonId: string, index: number) => lessons.get(lessonId)?.read.glossary[index];
  }, [content]);

  useEffect(() => {
    let live = true;
    void getStore()
      .then((store) => store.listProgress(learner.id))
      .then((progress: LessonProgress[]) => live && setQueue(dueWords(progress, learner.words, new Date(), (id, i) => !!glossaryOf(id, i))))
      .catch(() => live && setQueue([]));
    return () => {
      live = false;
    };
    // The queue is set once per visit: reviewing a word changes learner.words, which shouldn't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learner.id, glossaryOf]);

  if (!queue || queue.length === 0 || closed) return null;
  const done = at >= queue.length;
  const word = done ? null : queue[at]!;
  const entry = word ? glossaryOf(word.lessonId, word.index) : undefined;
  const lesson = word ? content.getLessons().find((l) => l.id === word.lessonId) : undefined;

  const answer = (knew: boolean) => {
    if (!word) return;
    const next = { ...reviews, [word.key]: afterReview(reviews[word.key], knew, new Date()) };
    setReviews(next);
    setShown(false);
    setAt((n) => n + 1);
    void getStore()
      .then((store) => store.updateLearner(learner.id, { words: next }))
      .then(reloadLearners)
      .catch(() => undefined);
  };

  return (
    <section className="tw-suggestion tw-words" aria-labelledby={titleId}>
      <Icon name="BookOpen" size={22} className="tw-suggestion-icon" />
      <div className="tw-suggestion-body">
        <h2 id={titleId} className="tw-suggestion-message">
          {t('suggestions.words.title')}
        </h2>
        {done || !entry ? (
          <>
            <p className="tw-suggestion-lesson" role="status">
              {t('suggestions.words.done')}
            </p>
            <div className="tw-suggestion-actions">
              <Button variant="ghost" onClick={() => setClosed(true)}>
                {t('suggestions.words.close')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="tw-suggestion-lesson">{t('suggestions.words.prompt', { n: at + 1, total: queue.length })}</p>
            <p className="tw-words-word" {...contentLang}>
              {entry.word}
            </p>
            {lesson ? (
              <p className="tw-suggestion-lesson">
                {tx('suggestions.words.from', { number: lesson.number, title: <span {...contentLang}>{lesson.title}</span> })}
              </p>
            ) : null}
            {shown ? (
              <>
                <DefinitionCard
                  word={<span {...contentLang}>{entry.word}</span>}
                  definition={entry.definition}
                  example={entry.example}
                  meaning={glossaryMeaning(entry, locale)}
                  onClose={false}
                />
                <div className="tw-suggestion-actions" role="group" aria-label={t('suggestions.words.howWell')}>
                  <Button variant="secondary" onClick={() => answer(true)}>
                    {t('suggestions.words.knew')}
                  </Button>
                  <Button variant="secondary" onClick={() => answer(false)}>
                    {t('suggestions.words.notYet')}
                  </Button>
                </div>
              </>
            ) : (
              <div className="tw-suggestion-actions">
                <Button variant="secondary" onClick={() => setShown(true)}>
                  {t('suggestions.words.show')}
                </Button>
                <Button variant="ghost" onClick={() => setClosed(true)}>
                  {t('suggestions.words.later')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
