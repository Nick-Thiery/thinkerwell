import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { ApiError, postWithKey } from '../../classes/client';
import type { ClassDetail, LearnerWork, ViewLearner } from '../../classes/protocol';
import { SHARE_KINDS, type SharedData, type ShareKind } from '../../classes/sharing';
import { Button, Icon } from '../../components/ds';
import type { LessonContent } from '../../content/courseContent';
import { DEFAULT_COURSE_ID } from '../../content/courses';
import { useContent } from '../../content/useContent';
import type { I18nContextValue } from '../../i18n';
import { ProblemNote, Typed } from './ClassView';
import type { FlatCourses } from './courses';
import { useApi } from './useApi';

/** Where a class view reads and changes sharing: the teacher's own class, or one of an organisation's. */
export interface SharingAccess {
  linkKey: string;
  /** Set for an organisation, whose key covers several classes. */
  classId?: string;
}

/**
 * "What this class shares" (December 2026, Nick's brief): progress is always
 * on; scores, answers and writing each have a switch, for this class only,
 * on the teacher's page and the organisation's. Turning one on asks first,
 * because it is learners' work, and each learner is still asked on their own
 * Home; turning one off asks too, because it deletes what the server has.
 */
export function SharingPanel({ detail, access, onChanged, i18n }: { detail: ClassDetail; access: SharingAccess; onChanged: () => void; i18n: I18nContextValue }) {
  const { t } = i18n;
  const titleId = useId();
  const [asking, setAsking] = useState<ShareKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const change = async (kind: ShareKind, on: boolean) => {
    setBusy(true);
    try {
      if (access.classId) await postWithKey('program.setSharing', access.linkKey, { classId: access.classId, kind, on });
      else await postWithKey('class.setSharing', access.linkKey, { kind, on });
      setAsking(null);
      setProblem(null);
      onChanged();
    } catch (error) {
      setProblem(t(`classViews.problem.${error instanceof ApiError ? error.problem : 'failed'}`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h2">
        {t('classViews.sharing.title')}
      </h2>
      <p>{t('classViews.sharing.intro')}</p>
      <ul className="tw-cv-switches" role="list">
        <li>
          <div className="tw-cv-switch-text">
            <strong>{t('classViews.sharing.progress')}</strong>
            <span className="small">{t('classViews.sharing.progressHelp')}</span>
          </div>
          <span className="small tw-cv-switch-state">{t('classViews.sharing.alwaysOn')}</span>
        </li>
        {SHARE_KINDS.map((kind) => {
          const on = detail.sharing.includes(kind);
          const name = t(`classViews.sharing.${kind}`);
          return (
            <li key={kind}>
              <div className="tw-cv-switch-text">
                <strong id={`${titleId}-${kind}`}>{name}</strong>
                <span className="small" id={`${titleId}-${kind}-help`}>
                  {t(`classViews.sharing.${kind}Help`)}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby={`${titleId}-${kind}`}
                aria-describedby={`${titleId}-${kind}-help`}
                className="tw-cv-switch"
                disabled={busy}
                onClick={() => (setAsking(kind), setProblem(null))}
              >
                <span className="tw-cv-switch-track" aria-hidden="true">
                  <span className="tw-cv-switch-knob" />
                </span>
                <span aria-hidden="true">{on ? t('classViews.sharing.on') : t('classViews.sharing.off')}</span>
              </button>
              {asking === kind ? (
                <div className="tw-cv-confirm" role="group" aria-labelledby={`${titleId}-${kind}`}>
                  <p>{on ? t('classViews.sharing.turnOffQuestion', { kind: name }) : t('classViews.sharing.turnOnQuestion', { kind: name })}</p>
                  <div className="tw-cv-actions">
                    <Button variant="secondary" disabled={busy} onClick={() => void change(kind, !on)}>
                      {on ? t('classViews.sharing.turnOff') : t('classViews.sharing.turnOn')}
                    </Button>
                    <Button variant="ghost" onClick={() => setAsking(null)}>
                      {t('classViews.common.notNow')}
                    </Button>
                  </div>
                  {problem ? (
                    <p className="small" role="alert">
                      {problem}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="small tw-cv-note">{t('classViews.sharing.recordings')}</p>
    </section>
  );
}

/** Each course's lessons and section checks, for the questions and prompts: loaded only when someone opens a learner's work. */
function useContents(courseIds: readonly string[], locale: string): ReadonlyMap<string, LessonContent> | null {
  const ourWorld = useContent();
  const key = courseIds.filter((id) => id !== DEFAULT_COURSE_ID).join(',');
  const [loaded, setLoaded] = useState<{ key: string; contents: Array<[string, LessonContent]> } | null>(null);
  useEffect(() => {
    if (!key) return undefined;
    let current = true;
    void Promise.all(
      key.split(',').map(async (id): Promise<Array<[string, LessonContent]>> => {
        try {
          const { loadPreviewCourse } = await import('../preview');
          return [[id, (await loadPreviewCourse(id)).contentIn(locale)]];
        } catch {
          // Without the course's text the learner's words are still shown, under the lesson's title.
          return [];
        }
      }),
    ).then((contents) => current && setLoaded({ key: `${key}|${locale}`, contents: contents.flat() }));
    return () => {
      current = false;
    };
  }, [key, locale]);
  return useMemo(() => {
    if (key && loaded?.key !== `${key}|${locale}`) return null;
    return new Map<string, LessonContent>([[DEFAULT_COURSE_ID, ourWorld], ...(key ? (loaded?.contents ?? []) : [])]);
  }, [key, loaded, locale, ourWorld]);
}

/** One learner's scores, answers and writing, as far as the class has them on and they said yes. Opened one learner at a time; never compared. */
export function LearnerWorkSection({ detail, learner, access, courses, i18n }: { detail: ClassDetail; learner: ViewLearner; access: SharingAccess; courses: FlatCourses; i18n: I18nContextValue }) {
  const { t, tx, formatList } = i18n;
  const [open, setOpen] = useState(false);
  const regionId = useId();
  if (detail.sharing.length === 0) return null;
  const waiting = detail.sharing.filter((kind) => !learner.agreed.includes(kind));
  const agreed = detail.sharing.filter((kind) => learner.agreed.includes(kind));
  const name = learner.name ? <Typed>{learner.name}</Typed> : null;
  return (
    <div className="tw-cv-work">
      {waiting.length > 0 ? (
        <p className="small">{tx('classViews.work.waiting', { name, kinds: formatList(waiting.map((kind) => t(`classViews.sharing.${kind}`))) })}</p>
      ) : null}
      {agreed.length > 0 ? (
        <Button variant="secondary" icon="ChevronDown" aria-expanded={open} aria-controls={open ? regionId : undefined} onClick={() => setOpen((is) => !is)}>
          {open ? t('classViews.work.hide') : t('classViews.work.open')}
        </Button>
      ) : null}
      {open && agreed.length > 0 ? (
        <div id={regionId}>
          <WorkList learner={learner} access={access} courses={courses} i18n={i18n} />
        </div>
      ) : null}
    </div>
  );
}

type Item<K extends SharedData['kind'], S extends SharedData['scope']> = Extract<SharedData, { kind: K; scope: S }>;

function WorkList({ learner, access, courses, i18n }: { learner: ViewLearner; access: SharingAccess; courses: FlatCourses; i18n: I18nContextValue }) {
  const { t, locale, contentLang } = i18n;
  const [state, reload] = useApi<LearnerWork>(
    access.classId ? 'program.work' : 'class.work',
    access.linkKey,
    access.classId ? { classId: access.classId, id: learner.id } : { id: learner.id },
  );
  const shared = useMemo(() => (state.status === 'ready' ? state.data.shared : []), [state]);
  const courseIds = useMemo(() => {
    const ids = shared.map((item) => (item.scope === 'lesson' ? courses.lessons.get(item.id)?.courseId : courses.sections.get(item.id)?.courseId));
    return [...new Set(ids.filter((id): id is string => Boolean(id)))].sort();
  }, [shared, courses]);
  const contents = useContents(courseIds, locale);
  if (state.status === 'error') return <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} />;
  if (state.status === 'loading' || !contents) return <p>{t('classViews.common.loading')}</p>;
  if (shared.length === 0) return <p>{t('classViews.work.empty')}</p>;

  const find = <K extends SharedData['kind'], S extends SharedData['scope']>(kind: K, scope: S, id: string) =>
    shared.find((item): item is Item<K, S> => item.kind === kind && item.scope === scope && item.id === id);
  const has = (scope: 'lesson' | 'section', id: string) => shared.some((item) => item.scope === scope && item.id === id);

  // In course order: each section's lessons, then its section check.
  const parts: ReactNode[] = [];
  for (const course of courses.courses) {
    const content = contents.get(course.id);
    for (const section of course.sections) {
      for (const lessonId of section.lessonIds) {
        if (!has('lesson', lessonId)) continue;
        const flat = courses.lessons.get(lessonId)!;
        const lesson = content?.getLesson(lessonId);
        const score = find('scores', 'lesson', lessonId);
        const answers = find('answers', 'lesson', lessonId);
        const writing = find('writing', 'lesson', lessonId);
        const checks = lesson?.read.checks ?? [];
        parts.push(
          <section key={lessonId} className="tw-cv-work-item">
            {/* A lesson's number alone doesn't say which: most courses have a Lesson 1. */}
            <p className="small tw-cv-work-course" {...contentLang}>
              {course.title}
            </p>
            <h2 className="h4" {...contentLang}>
              {flat.number}. {flat.title}
            </h2>
            {score ? <p>{t('classViews.work.quickCheck', { right: score.data.right, total: score.data.total })}</p> : null}
            {answers ? (
              <AnswerList
                i18n={i18n}
                items={Object.entries(answers.data.chosen).map(([index, selected]) => {
                  const check = checks[Number(index)];
                  return check?.type === 'choice' ? { key: index, question: check.question, option: check.options[selected] } : { key: index };
                })}
              />
            ) : null}
            {writing ? (
              <>
                {Object.entries(writing.data.thoughts).map(([index, text]) => (
                  <Words key={`t${index}`} label={t('stages.read')} prompt={checks[Number(index)]?.question} text={text} i18n={i18n} />
                ))}
                {writing.data.text ? <Words label={t('stages.write')} prompt={lesson?.write.prompt} text={writing.data.text} i18n={i18n} /> : null}
                {Object.entries(writing.data.reflections).map(([index, text]) => (
                  <Words key={`r${index}`} label={t('stages.reflect')} prompt={lesson?.reflect.prompts[Number(index)]?.text} text={text} i18n={i18n} />
                ))}
              </>
            ) : null}
          </section>,
        );
      }
      if (has('section', section.id)) {
        const score = find('scores', 'section', section.id);
        const answers = find('answers', 'section', section.id);
        const quiz = content?.getQuiz?.(section.id);
        parts.push(
          <section key={`check-${section.id}`} className="tw-cv-work-item">
            <h2 className="h4">{i18n.tx('classViews.work.sectionCheck', { section: <span {...contentLang}>{section.title}</span> })}</h2>
            {score ? <p>{t('classViews.work.checkScore', { latest: score.data.latest, total: score.data.total, best: score.data.best, bestTotal: score.data.bestTotal })}</p> : null}
            {answers ? (
              <AnswerList
                i18n={i18n}
                items={Object.entries(answers.data.chosen).map(([id, selected]) => {
                  const question = quiz?.questions.find((q) => q.id === id);
                  return question ? { key: id, question: question.question, option: question.options[selected] } : { key: id };
                })}
              />
            ) : null}
          </section>,
        );
      }
    }
  }
  return parts.length > 0 ? <div className="tw-cv-work-list">{parts}</div> : <p>{t('classViews.work.empty')}</p>;
}

function AnswerList({ items, i18n }: { items: Array<{ key: string; question?: string; option?: { text: string; correct: boolean } }>; i18n: I18nContextValue }) {
  const { t, contentLang } = i18n;
  const known = items.filter((item) => item.question && item.option);
  if (known.length === 0) return null;
  return (
    <ul className="tw-cv-answers" role="list">
      {known.map(({ key, question, option }) => (
        <li key={key}>
          <span className="small" {...contentLang}>
            {question}
          </span>
          <span className="tw-cv-answer">
            <span {...contentLang}>{option!.text}</span>
            {/* The words say it; the icon and colour only repeat it. */}
            <span className={`small tw-cv-verdict${option!.correct ? ' is-right' : ''}`}>
              <Icon name={option!.correct ? 'Check' : 'RotateCcw'} size={16} />
              {option!.correct ? t('classViews.work.right') : t('classViews.work.notQuite')}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Words({ label, prompt, text, i18n }: { label: string; prompt?: string; text: string; i18n: I18nContextValue }) {
  return (
    <figure className="tw-cv-words">
      <figcaption className="small">
        <strong>{label}</strong> {prompt ? <span {...i18n.contentLang}>{prompt}</span> : null}
      </figcaption>
      <blockquote translate="no">{text}</blockquote>
    </figure>
  );
}
