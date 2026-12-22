/**
 * The class on this device (/educators/class): every learner on this device,
 * in order of name, with the lessons they have finished in each section, the
 * lesson they are on now, when they last worked, and which section checks
 * they have tried. Linked from the Educators page.
 *
 * - No scores, and no order by progress: anyone on a shared device can open
 *   this page, and the course has no leaderboards (CLAUDE.md).
 * - No links to learners' journals: the journal always shows the learner
 *   using the device now, and this page never switches who that is.
 * - Read from the device only (./useClassWork.ts); nothing is written.
 */
import { useId, type ReactNode } from 'react';
import { allCertificatesPath, educatorsPath, setupPath } from '../../app/lessonUrls';
import { usePageTitle } from '../../app/usePageTitle';
import { Button, Icon, SectionBadge, type IconName } from '../../components/ds';
import { COURSES } from '../../content/courses';
import { courseSummaries } from '../../content/catalog';
import { useContent } from '../../content/useContent';
import { En, useI18n } from '../../i18n';
import { addedOn, learnersWithSameName, useLearnerSession } from '../../session';
import { byName, summariseLearner, type LearnerSummary, type OnNow } from './classSummary';
import './ClassPage.css';
import { useAddLearner } from './useAddLearner';
import { useClassWork } from './useClassWork';
import { useAllSkills } from '../../suggestions/allSkills';
import { teacherHints, type TeacherHint } from '../../suggestions/teacherHints';
import { TeacherHints } from '../../suggestions/TeacherHints';
import { SuggestionsSummary } from '../../suggestions/SuggestionsSummary';
import { suggestionUse } from '../../suggestions/suggestionUse';
import { useSuggestionsOn } from '../../suggestions/useSuggestionsOn';
import { useSuggestionWords } from '../../suggestions/useSuggestionWords';

/** How many lessons each other course has, from the build-time list (so no course's code loads for this page). */
const courseLessonTotals: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(courseSummaries).map(([id, summary]) => [id, summary.lessons]),
);

export function ClassPage() {
  const { t, lang, formatDate, contentLang, contentLocale } = useI18n();
  const { tx } = useSuggestionWords();
  const content = useContent();
  const title = t('pages.classView.title');
  usePageTitle(title);
  const session = useLearnerSession();
  const { status, work } = useClassWork();
  const addLearner = useAddLearner();
  // Suggestions for teachers, where Settings turned Suggestions on (src/suggestions/).
  const suggestionsOn = useSuggestionsOn();
  const skills = useAllSkills(suggestionsOn);

  // Nothing (not even a heading) until every learner's work is read, like
  // home and the course map (AppLayout moves focus to the h1 once it appears).
  if (status === 'loading') return null;

  const lessons = content.getLessons();
  const sections = content.getSections();
  const summaries = byName(
    work.map((each) => summariseLearner(each, lessons, sections, content.stagesFor, courseLessonTotals)),
    lang,
  );
  const sameName = learnersWithSameName(work.map((each) => each.learner));
  const hintsFor = (learnerId: string): TeacherHint[] | null => {
    const each = work.find((w) => w.learner.id === learnerId);
    return suggestionsOn && skills.content && each ? teacherHints(each, skills.content, 'standard') : null;
  };
  /** "Lesson 6: title" for an Our World lesson, "<course>, Lesson 3: title" for another, in the language on screen. */
  const lessonName = (lessonId: string): ReactNode | null => {
    const ours = lessons.find((l) => l.id === lessonId);
    if (ours) return tx('suggestions.hints.lesson', { number: ours.number, title: <span {...contentLang}>{ours.title}</span> });
    for (const [courseId, outline] of Object.entries(skills.outlines ?? {})) {
      const lesson = outline.lessons.find((l) => l.id === lessonId);
      if (lesson) {
        const titles = courseSummaries[courseId]?.titles ?? {};
        const course = titles[contentLocale.code];
        const title = lesson.titles[contentLocale.code];
        return tx('suggestions.hints.otherLesson', {
          course: <span {...(course ? contentLang : { lang: 'en' })}>{course ?? titles.en ?? courseId}</span>,
          number: lesson.number,
          title: <span {...(title ? contentLang : { lang: 'en' })}>{title ?? lesson.titles.en ?? ''}</span>,
        });
      }
    }
    return null;
  };

  return (
    <div className="tw-class-page">
      <div className="tw-class-toolbar">
        <Button variant="ghost" icon="ArrowLeft" href={educatorsPath()}>
          {t('pages.teacherTools.back')}
        </Button>
        {summaries.length > 0 ? (
          <Button variant="secondary" icon="Award" href={allCertificatesPath()}>
            {t('pages.classView.printAll')}
          </Button>
        ) : null}
      </div>

      <header className="tw-class-head">
        <h1 className="h1" tabIndex={-1}>
          {title}
        </h1>
        <p className="body-lg">{t('pages.classView.intro')}</p>
        <p className="tw-class-note">
          <Icon name="Lock" size={20} />
          <span>{t('pages.classView.noScores')}</span>
        </p>
      </header>

      {!session.storageAvailable ? (
        <p className="tw-class-empty">{t('pages.classView.noStorage')}</p>
      ) : summaries.length === 0 ? (
        <section className="tw-class-empty" aria-labelledby="class-empty-title">
          <h2 id="class-empty-title" className="h3">
            {t('pages.classView.empty')}
          </h2>
          <p>{t('pages.classView.emptyBody')}</p>
          <div className="tw-class-actions">
            <Button variant="secondary" icon="Plus" onClick={addLearner}>
              {t('pages.setup.learners.add')}
            </Button>
            <Button variant="ghost" icon="ListChecks" href={setupPath()}>
              {t('pages.setup.title')}
            </Button>
          </div>
        </section>
      ) : (
        <>
          {/* Counts of how Suggestions are used here, for everyone together (src/suggestions/suggestionUse.ts). */}
          {suggestionsOn ? <SuggestionsSummary use={suggestionUse(
                work.map((each) => each.learner),
                work.flatMap((each) => each.progress),
              )} /> : null}
          <ul className="tw-class-list" role="list" aria-label={t('pages.classView.listLabel')}>
            {summaries.map((summary) => (
              <li key={summary.learner.id}>
                <LearnerCard
                  summary={summary}
                  name={
                    sameName.has(summary.learner.id)
                      ? t('pages.classView.learnerAdded', { name: summary.learner.name, date: addedOn(summary.learner, formatDate) })
                      : summary.learner.name
                  }
                  hints={hintsFor(summary.learner.id)}
                  lessonName={lessonName}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function LearnerCard({
  summary,
  name,
  hints,
  lessonName,
}: {
  summary: LearnerSummary;
  name: string;
  /** Hints for the teacher, or null where Suggestions are off (src/suggestions/). */
  hints: TeacherHint[] | null;
  lessonName: (lessonId: string) => ReactNode | null;
}) {
  const { t, formatDate, contentLang, contentLocale } = useI18n();
  const { learner, sections, otherCourses, onNow, lastActive, checksTried } = summary;
  const titleId = useId();
  const lessonsId = useId();
  const checksId = useId();
  const lastActiveDate = lastActive ? new Date(lastActive) : null;
  const lastActiveText =
    lastActiveDate && !Number.isNaN(lastActiveDate.getTime())
      ? formatDate(lastActiveDate, { day: 'numeric', month: 'long', year: 'numeric' })
      : null;

  return (
    <article className="tw-class-learner" aria-labelledby={titleId}>
      <header className="tw-class-learner-head">
        <span className={`tw-avatar tw-tone-${learner.colour}`} aria-hidden="true" translate="no">
          {learner.name.charAt(0).toUpperCase()}
        </span>
        <div className="tw-class-learner-name">
          <h2 id={titleId}>{name}</h2>
          {learner.classCode ? <p className="tw-class-code">{t('pages.classView.classCode', { code: learner.classCode })}</p> : null}
        </div>
      </header>

      <dl className="tw-class-facts">
        <div>
          <dt>{t('pages.classView.onNow')}</dt>
          <dd>
            <OnNowText onNow={onNow} />
          </dd>
        </div>
        <div>
          <dt>{t('pages.classView.lastActive')}</dt>
          <dd>{lastActiveText ?? t('pages.classView.never')}</dd>
        </div>
      </dl>

      <section className="tw-class-part" aria-labelledby={lessonsId}>
        <h3 id={lessonsId}>{t('pages.classView.lessonsDone')}</h3>
        <ul className="tw-class-sections" role="list">
          {sections.map(({ section, completed, total }) => (
            <li key={section.id}>
              <SectionBadge section={section.id} showName={false} size={32} />
              <span className="tw-class-section-name" {...contentLang}>
                {section.title}
              </span>
              <span className="tw-class-section-count">{t('pages.classView.lessonsOf', { completed, total })}</span>
            </li>
          ))}
          {otherCourses.map(({ courseId, completed, total }) => {
            const titles = courseSummaries[courseId]?.titles;
            const translated = titles?.[contentLocale.code];
            return (
              <li key={courseId}>
                <Icon name={(COURSES.find((course) => course.id === courseId)?.icon ?? 'BookOpen') as IconName} size={32} />
                <span className="tw-class-section-name" {...(translated ? contentLang : {})}>
                  {translated ?? titles?.en ?? courseId}
                </span>
                <span className="tw-class-section-count">{t('pages.classView.lessonsOf', { completed, total })}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="tw-class-part" aria-labelledby={checksId}>
        <h3 id={checksId}>{t('pages.classView.checksTried')}</h3>
        {checksTried.length > 0 ? (
          <ul className="tw-class-checks" role="list">
            {checksTried.map((section) => (
              <li key={section.id}>
                <Icon name="ClipboardCheck" size={18} />
                <span {...contentLang}>{section.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="tw-class-muted">{t('pages.classView.checksNone')}</p>
        )}
      </section>

      {hints ? <TeacherHints hints={hints} lessonName={lessonName} /> : null}
    </article>
  );
}

function OnNowText({ onNow }: { onNow: OnNow }) {
  const { t, tx } = useI18n();
  switch (onNow.kind) {
    case 'not-started':
      return <>{t('pages.classView.notStarted')}</>;
    case 'finished':
      return <>{t('pages.classView.finished')}</>;
    case 'in-progress':
    case 'up-next':
      return (
        <>
          <span className="tw-class-lesson">
            {tx('pages.classView.lesson', { number: onNow.lesson.number, title: <En>{onNow.lesson.title}</En> })}
          </span>
          <span className="tw-class-muted">
            {onNow.kind === 'in-progress' ? t('pages.classView.atStep', { stage: t(`stages.${onNow.stage}`) }) : t('pages.classView.upNext')}
          </span>
        </>
      );
  }
}
