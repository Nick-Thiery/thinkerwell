import type { ReactNode } from 'react';
import type { TeacherHint } from './teacherHints';
import { useSuggestionWords } from './useSuggestionWords';

/**
 * A learner's hints on the device's class page, folded away under "Show
 * suggestions" (anyone on a shared device can open the page, so they are
 * closed by default, and print only when open). Plain words, no numbers.
 */
export function TeacherHints({ hints, lessonName }: { hints: TeacherHint[]; lessonName: (lessonId: string) => ReactNode | null }) {
  const { t, tx } = useSuggestionWords();
  return (
    <details className="tw-class-hints">
      <summary>{t('suggestions.hints.show')}</summary>
      {hints.length === 0 ? (
        <p className="tw-class-muted">{t('suggestions.hints.none')}</p>
      ) : (
        <ul role="list">
          {hints.map((hint) => {
            const lesson = hint.kind === 'skill' && hint.lessonId ? lessonName(hint.lessonId) : null;
            return (
              <li key={hint.kind}>
                <strong>
                  {hint.kind === 'skill' ? t(`suggestions.hints.skill.${hint.skill}`) : t(`suggestions.hints.${hint.kind}`)}
                </strong>{' '}
                <span>
                  {hint.kind === 'skill'
                    ? lesson
                      ? tx('suggestions.hints.whySkill', { lesson })
                      : t('suggestions.hints.whySkillNoLesson')
                    : t(hint.kind === 'simpler' ? 'suggestions.hints.whySimpler' : 'suggestions.hints.whyStandard')}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
