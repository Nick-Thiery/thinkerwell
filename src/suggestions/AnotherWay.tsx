import { useLocation } from 'react-router';
import { useLessonPlayer } from '../lesson/LessonPlayerContext';
import { LessonDisclosure } from '../pages/lesson/LessonDisclosure';
import { useSuggestionWords } from './useSuggestionWords';

/**
 * "Explain it another way" (PERSONALIZATION_SPEC.md, section 0, part 6): the
 * lesson's key idea explained a second time (lesson.read.anotherWay), through
 * a comparison or an everyday example the lesson doesn't use. Under the quick
 * check, folded, once a choice question there wasn't right the first time or
 * all its hints were opened (./QuestionHints.tsx);
 * open when the learner came from "Worth another look" (?another=1). Only
 * where Settings turned Suggestions on, and only for a lesson that has one
 * (Exploring Our World's). Nothing is saved: whether it was opened is not
 * recorded.
 */
export function AnotherWay() {
  const { t, contentLang } = useSuggestionWords();
  const { lesson, progress, settings } = useLessonPlayer();
  const { search } = useLocation();
  const text = (lesson.read as { anotherWay?: string } | null)?.anotherWay;
  if (settings.suggestions !== true || !text) return null;
  const fromLookAgain = new URLSearchParams(search).get('another') === '1';
  const missed = Object.values(progress.checkAnswers).some((answer) => answer.type === 'choice' && !(answer.correct && answer.tries === 1));
  // Every hint opened is a sign too: the next thing to try is the whole idea, another way.
  const allHints = lesson.read.checks.some((check, index) => check.type === 'choice' && !!check.hints && (progress.hintsOpened?.[index] ?? 0) >= check.hints.length);
  if (!fromLookAgain && !missed && !allHints) return null;
  return (
    <LessonDisclosure className="tw-another-way" summary={t('suggestions.another.summary')} icon="Lightbulb" defaultOpen={fromLookAgain}>
      <p className="tw-another-way-lead">{t('suggestions.another.lead')}</p>
      <p className="reading tw-another-way-text" {...contentLang}>
        {text}
      </p>
    </LessonDisclosure>
  );
}
