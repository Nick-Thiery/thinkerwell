import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button, DefinitionCard, Icon } from '../components/ds';
import type { LessonContent } from '../content/courseContent';
import { DEFAULT_COURSE_ID, previewCourseOfLesson } from '../content/courses';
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
 * Settings turned Suggestions on. Words come from every course: another
 * course's lessons are loaded (src/courses/preview.tsx) only when this
 * learner opened words in it, as the journal does, and a course that can't
 * be loaded just leaves its words out this time. Nothing leaves the device,
 * and nothing is scored.
 */
type Lesson = ReturnType<LessonContent['getLessons']>[number];

interface Found {
  lesson: Lesson;
  courseId: string;
}

export interface MyWordsCardProps {
  learner: Learner;
  /** A course's name, in the language on screen where it has one (the Home's own helper). */
  courseName: (courseId: string) => { node: ReactNode; text: string };
}

export default function MyWordsCard({ learner, courseName }: MyWordsCardProps) {
  const { t, tx, contentLang, locale, definition: meaningLocale } = useSuggestionWords();
  const ourWorld = useContent();
  const { reloadLearners } = useLearnerSession();
  const titleId = useId();
  const [state, setState] = useState<{ queue: WordToReview[]; lessons: ReadonlyMap<string, Found> } | null>(null);
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(false);
  const [closed, setClosed] = useState(false);
  const [reviews, setReviews] = useState<Record<string, WordReview>>(learner.words ?? {});

  useEffect(() => {
    let live = true;
    void (async () => {
      const progress: LessonProgress[] = await (await getStore()).listProgress(learner.id);
      const lessons = new Map<string, Found>(ourWorld.getLessons().map((lesson) => [lesson.id, { lesson, courseId: DEFAULT_COURSE_ID }]));
      // The other courses this learner opened words in, loaded only then.
      const courseIds = new Set<string>();
      for (const record of progress) {
        if (!record.wordsOpened?.length || lessons.has(record.lessonId)) continue;
        const course = previewCourseOfLesson(record.lessonId);
        if (course) courseIds.add(course.id);
      }
      await Promise.all(
        [...courseIds].map(async (id) => {
          try {
            const { loadPreviewCourse } = await import('../courses/preview');
            for (const lesson of (await loadPreviewCourse(id)).contentIn(locale).getLessons()) lessons.set(lesson.id, { lesson, courseId: id });
          } catch (error) {
            if (import.meta.env.DEV) console.error(error);
          }
        }),
      );
      const known = (lessonId: string, index: number) => !!lessons.get(lessonId)?.lesson.read.glossary[index];
      if (live) setState({ queue: dueWords(progress, learner.words, new Date(), known), lessons });
    })().catch(() => live && setState({ queue: [], lessons: new Map() }));
    return () => {
      live = false;
    };
    // The queue is set once per visit: reviewing a word changes learner.words, which shouldn't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learner.id, ourWorld, locale]);

  const queue = state?.queue;
  if (!queue || queue.length === 0 || closed) return null;
  const done = at >= queue.length;
  const word = done ? null : queue[at]!;
  const found = word ? state?.lessons.get(word.lessonId) : undefined;
  const entry = word ? found?.lesson.read.glossary[word.index] : undefined;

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
            {found ? (
              <p className="tw-suggestion-lesson">
                {tx('suggestions.words.from', {
                  lesson: tx('suggestions.look.lessonName', {
                    course: courseName(found.courseId).node,
                    number: found.lesson.number,
                    title: <span {...contentLang}>{found.lesson.title}</span>,
                  }),
                })}
              </p>
            ) : null}
            {shown ? (
              <>
                <DefinitionCard
                  word={<span {...contentLang}>{entry.word}</span>}
                  definition={entry.definition}
                  example={entry.example}
                  meaning={glossaryMeaning(entry, meaningLocale)}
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
