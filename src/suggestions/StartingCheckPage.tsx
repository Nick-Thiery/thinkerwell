import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionBar, Button, EvidenceCard, ProgressBar, QuestionCard } from '../components/ds';
import { lessonPath } from '../app/lessonUrls';
import { usePageTitle } from '../app/usePageTitle';
import type { StartingCheckQuestion } from '../content';
import { useCatalog } from '../content/useCatalog';
import { checkSeed, seededShuffle } from '../lesson';
import { useLearnerSession } from '../session';
import { getStore } from '../storage/store';
import type { StartingCheckAttempt, StartingCheckRecord } from '../storage/types';
import { startingCheckIn, startingReadingLevel } from './startingCheck';
import { useSuggestionWords } from './useSuggestionWords';

type Step = { kind: 'intro' } | { kind: 'question'; index: number } | { kind: 'done'; attempt: StartingCheckAttempt; suggestSimpler: boolean };

/**
 * The optional starting check (/start-check; docs/content/PERSONALIZATION_SPEC.md,
 * section 0, part 7): 8 short questions on made-up examples, about 8
 * minutes, to find a good place to start. No timer, nothing marked right or
 * wrong, every question can be left out, and "Stop" leaves at any time
 * with nothing saved. At the end the learner sees a suggestion, never a
 * score. A chosen learner's answers are kept on this device
 * (Learner.startingCheck) for the Suggestions; a guest's are forgotten.
 */
export function StartingCheckPage() {
  const { t, contentLang, contentLocale } = useSuggestionWords();
  const { activeLearner, reloadLearners, setLearnerReadingLevel } = useLearnerSession();
  const catalog = useCatalog();
  usePageTitle(t('suggestions.start.title'));
  const { questions, english } = useMemo(() => startingCheckIn(contentLocale.code), [contentLocale.code]);
  const textLang = english ? { lang: 'en' } : contentLang;
  const [step, setStep] = useState<Step>({ kind: 'intro' });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [visit] = useState(() => `visit-${Math.random().toString(36).slice(2)}`);
  const [levelChosen, setLevelChosen] = useState<'simpler' | 'standard' | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstLesson = catalog.getLessons()[0];

  // Each question is its own screen in one route: focus its heading, so keyboard and screen-reader users hear it changed.
  useEffect(() => {
    if (step.kind !== 'intro') headingRef.current?.focus();
  }, [step]);

  const finish = () => {
    const attempt: StartingCheckAttempt = { answers, finishedAt: new Date().toISOString() };
    // Decided once, here: taking the suggestion changes the learner's level, and the answer to it must stay on screen.
    const suggestSimpler = !!activeLearner && startingReadingLevel(attempt) === 'simpler' && (activeLearner.readingLevel ?? 'standard') === 'standard';
    setStep({ kind: 'done', attempt, suggestSimpler });
    if (!activeLearner) return;
    const before = activeLearner.startingCheck;
    const record: StartingCheckRecord = before
      ? { first: before.first, latest: attempt, attempts: before.attempts + 1 }
      : { first: attempt, latest: attempt, attempts: 1 };
    void getStore()
      .then((store) => store.updateLearner(activeLearner.id, { startingCheck: record }))
      .then(reloadLearners)
      .catch(() => undefined);
  };

  if (step.kind === 'intro') {
    return (
      <div className="tw-start-check">
        <h1 ref={headingRef} tabIndex={-1}>
          {t('suggestions.start.title')}
        </h1>
        <p className="tw-start-check-lead">{t('suggestions.start.intro')}</p>
        {activeLearner ? null : <p className="tw-start-check-note">{t('suggestions.start.guestNote')}</p>}
        <div className="tw-start-check-actions">
          <Button variant="primary" onClick={() => setStep({ kind: 'question', index: 0 })}>
            {t('suggestions.start.begin')}
          </Button>
          <Button variant="ghost" href="/">
            {t('suggestions.start.notNow')}
          </Button>
        </div>
      </div>
    );
  }

  if (step.kind === 'done') {
    const { suggestSimpler } = step;
    return (
      <div className="tw-start-check">
        <h1 ref={headingRef} tabIndex={-1}>
          {t('suggestions.start.doneTitle')}
        </h1>
        <p className="tw-start-check-lead">{t(activeLearner ? 'suggestions.start.doneBody' : 'suggestions.start.doneGuest')}</p>
        {suggestSimpler && activeLearner ? (
          <section className="tw-suggestion" aria-label={t('suggestions.start.readingLabel')}>
            <div className="tw-suggestion-body">
              {levelChosen ? (
                <p className="tw-suggestion-message" role="status">
                  {t(levelChosen === 'simpler' ? 'suggestions.start.simplerChosen' : 'suggestions.start.standardKept')}
                </p>
              ) : (
                <>
                  <p className="tw-suggestion-message">{t('suggestions.start.simpler')}</p>
                  <div className="tw-suggestion-actions">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setLevelChosen('simpler');
                        void setLearnerReadingLevel(activeLearner.id, 'simpler');
                      }}
                    >
                      {t('suggestions.reading.useSimpler')}
                    </Button>
                    <Button variant="ghost" onClick={() => setLevelChosen('standard')}>
                      {t('suggestions.reading.keepStandard')}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </section>
        ) : (
          <p>{t('suggestions.start.anyLevel')}</p>
        )}
        <div className="tw-start-check-actions">
          {firstLesson ? (
            <Button variant="primary" href={lessonPath(firstLesson.id)}>
              {t('suggestions.start.firstLesson')}
            </Button>
          ) : null}
          <Button variant="ghost" href="/">
            {t('suggestions.start.home')}
          </Button>
        </div>
      </div>
    );
  }

  const question = questions[step.index]!;
  const total = questions.length;
  const isLast = step.index === total - 1;
  const answered = Object.keys(answers).length;
  return (
    <div className="tw-quiz-page tw-start-check-quiz">
      <div className="tw-quiz-bar">
        <ProgressBar value={answered} max={total} label={t('suggestions.start.questionOf', { n: step.index + 1, total })} />
        <Button variant="ghost" icon="LogOut" href="/">
          {t('suggestions.start.stop')}
        </Button>
      </div>
      <div className="tw-quiz-question-col">
        <div className="tw-quiz-question-main">
          <h1 ref={headingRef} className="tw-visually-hidden" tabIndex={-1}>
            {t('suggestions.start.questionOf', { n: step.index + 1, total })}
          </h1>
          <StartQuestion
            key={question.id}
            question={question}
            seed={checkSeed(activeLearner?.id ?? visit, 'start', step.index)}
            selected={answers[question.id]}
            textLang={textLang}
            eyebrow={t('suggestions.start.questionOf', { n: step.index + 1, total })}
            onSelect={(option) => setAnswers((current) => ({ ...current, [question.id]: option }))}
          />
        </div>
        <ActionBar
          back={step.index > 0 ? t('suggestions.start.back') : undefined}
          onBack={() => setStep({ kind: 'question', index: step.index - 1 })}
          next={isLast ? t('suggestions.start.finish') : t('suggestions.start.next')}
          helper={answers[question.id] === undefined ? t('suggestions.start.skipHelper') : undefined}
          onNext={() => (isLast ? finish() : setStep({ kind: 'question', index: step.index + 1 }))}
        />
      </div>
    </div>
  );
}

interface StartQuestionProps {
  question: StartingCheckQuestion;
  seed: string;
  /** The chosen option, in the content file's order. */
  selected: number | undefined;
  textLang: { lang?: string };
  eyebrow: string;
  onSelect: (option: number) => void;
}

/** One question: its made-up example, then the options in an order kept per learner. No right or wrong is shown. */
function StartQuestion({ question, seed, selected, textLang, eyebrow, onSelect }: StartQuestionProps) {
  const order = useMemo(() => seededShuffle(question.options, seed), [question.options, seed]);
  const shown = selected === undefined ? undefined : order.findIndex((entry) => entry.index === selected);
  const stimulus = question.stimulus;
  return (
    <div {...textLang}>
      {stimulus.type === 'items' ? (
        <EvidenceCard title={stimulus.title} items={stimulus.items} className="tw-quiz-stimulus" />
      ) : (
        <EvidenceCard title={stimulus.title} text={stimulus.body} className="tw-quiz-stimulus" />
      )}
      <QuestionCard
        id={question.id}
        headingLevel={2}
        eyebrow={eyebrow}
        prompt={question.question}
        options={order.map((entry) => entry.item.text)}
        selected={shown !== undefined && shown >= 0 ? shown : undefined}
        onSelect={(index) => {
          const entry = order[index];
          if (entry) onSelect(entry.index);
        }}
      />
    </div>
  );
}
