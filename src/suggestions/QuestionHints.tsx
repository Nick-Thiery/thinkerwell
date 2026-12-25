import { useEffect, useRef } from 'react';
import { Button, Icon } from '../components/ds';
import type { ChoiceCheck } from '../content';
import { useLessonPlayer } from '../lesson/LessonPlayerContext';
import { useReadPart } from '../pages/lesson/read/useReadPart';
import './SuggestionCard.css';
import { useSuggestionWords } from './useSuggestionWords';

/**
 * "Give me a hint" (PERSONALIZATION_SPEC.md, section 0, part 8): a quick
 * check's own hints (check.hints), written ahead of time and checked by
 * people, one step per tap. The first helps the learner think, the second
 * narrows it down and offers the reading part to look at again. None gives
 * the answer away, and none is ever needed. Under the question until it is
 * right; only where Settings turned Suggestions on, and only for a question
 * that has hints (Exploring Our World's).
 *
 * How many steps were opened is kept with the lesson (progress.hintsOpened),
 * so they are still there after a look at the reading, and a right answer
 * with a hint isn't taken for one without (./observations.ts).
 */
export function QuestionHints({ check, index, answeredRight }: { check: ChoiceCheck; index: number; answeredRight: boolean }) {
  const { t, contentLang } = useSuggestionWords();
  const { lesson, progress, settings, update } = useLessonPlayer();
  const [, setPart] = useReadPart(lesson.read.sections.length);
  const lastStep = useRef<HTMLLIElement>(null);
  const justOpened = useRef(false);
  const hints = check.hints ?? [];
  const opened = Math.min(progress.hintsOpened?.[index] ?? 0, hints.length);

  // The step just opened takes the focus: a screen reader reads it, and the last step's button isn't lost from under the keyboard.
  useEffect(() => {
    if (!justOpened.current) return;
    justOpened.current = false;
    lastStep.current?.focus();
  }, [opened]);

  if (settings.suggestions !== true || hints.length === 0 || answeredRight) return null;

  const more = opened < hints.length;
  const part = check.hintPart;
  return (
    <div className="tw-hints">
      {opened > 0 ? (
        <ol className="tw-hints-steps">
          {hints.slice(0, opened).map((hint, step) => (
            <li key={step} ref={step === opened - 1 ? lastStep : undefined} tabIndex={-1} className="tw-hints-step">
              <Icon name="Lightbulb" size={20} className="tw-suggestion-icon" />
              <div>
                <p className="tw-hints-label">{t('suggestions.hint.step', { n: step + 1, total: hints.length })}</p>
                <p className="tw-hints-text" {...contentLang}>
                  {hint}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {more ? (
        <Button
          variant="ghost"
          icon="Lightbulb"
          onClick={() => {
            justOpened.current = true;
            update((p) => ({ ...p, hintsOpened: { ...p.hintsOpened, [index]: opened + 1 } }), { immediate: true });
          }}
        >
          {t(opened === 0 ? 'suggestions.hint.first' : 'suggestions.hint.next')}
        </Button>
      ) : part ? (
        <Button variant="ghost" icon="BookOpen" onClick={() => setPart(part)}>
          {t('suggestions.hint.part', { n: part })}
        </Button>
      ) : null}
    </div>
  );
}
