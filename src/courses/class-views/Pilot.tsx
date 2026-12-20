import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, postWithKey } from '../../classes/client';
import {
  MAX_ATTENDED,
  MAX_CHANGE_NOTE,
  MAX_PILOT_GOAL,
  MAX_SESSION_LESSONS,
  MAX_SESSION_NOTE,
  PILOT_STATUSES,
  type ClassSession,
  type PilotChange,
  type PilotPlan,
  type PilotReport,
  type PilotStatus,
} from '../../classes/protocol';
import { Button } from '../../components/ds';
import type { I18nContextValue } from '../../i18n';
import { ProblemNote, Typed } from './ClassView';
import { ConfirmAction } from './ConfirmAction';
import type { FlatCourses } from './courses';
import { useApi } from './useApi';

/**
 * Pilots (December 2026; docs/notes/online-classes.md, "Pilots"): what
 * Thinkerwell agreed with an organisation, its numbers so far, the sessions
 * teachers logged and what Thinkerwell changed for them. Thinkerwell edits
 * the plan and the changes on the admin dashboard; the organisation reads
 * them on its page; a teacher logs sessions on theirs. Counts and notes
 * only: nothing here is about one learner.
 */

/** Today on this device, "YYYY-MM-DD" (a teacher logs a session by their own calendar). */
export function localToday(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function dayName(value: string, i18n: I18nContextValue): string {
  return i18n.formatDate(`${value}T00:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function datesText(plan: PilotPlan, i18n: I18nContextValue): string {
  const { t } = i18n;
  if (plan.startsOn && plan.endsOn) return t('classViews.pilot.dates', { start: dayName(plan.startsOn, i18n), end: dayName(plan.endsOn, i18n) });
  if (plan.startsOn) return t('classViews.pilot.startsOn', { start: dayName(plan.startsOn, i18n) });
  return t('classViews.pilot.noDates');
}

export function StatusTag({ status, i18n }: { status: PilotStatus; i18n: I18nContextValue }) {
  return <span className={`tw-cv-status is-${status}`}>{i18n.t(`classViews.pilot.status.${status}`)}</span>;
}

/** "3 of 18", or just "3" with no target. */
function ofTarget(done: number, target: number | null, i18n: I18nContextValue): string {
  return target === null ? i18n.formatNumber(done) : i18n.t('classViews.pilot.ofTarget', { done: i18n.formatNumber(done), target: i18n.formatNumber(target) });
}

function Progress({ report, i18n }: { report: PilotReport; i18n: I18nContextValue }) {
  const { t } = i18n;
  const { plan, progress } = report;
  const rows: Array<{ key: string; label: string; done: number; target: number | null }> = [
    { key: 'sessions', label: t('classViews.pilot.sessions'), done: progress.sessions, target: plan.targetSessions },
    { key: 'learners', label: t('classViews.pilot.activeLearners'), done: progress.activeLearners, target: plan.targetLearners },
    { key: 'lessons', label: t('classViews.pilot.lessonsFinished'), done: progress.lessonsFinished, target: plan.targetLessons },
  ];
  return (
    <ul className="tw-cv-progress" role="list">
      {rows.map((row) => (
        <li key={row.key}>
          <span className="tw-cv-progress-label">{row.label}</span>
          <span className="tw-cv-tile-value">{ofTarget(row.done, row.target, i18n)}</span>
          {row.target ? (
            <span className="tw-cv-hbar" aria-hidden="true">
              <span style={{ inlineSize: `${Math.min(100, (row.done / row.target) * 100)}%` }} />
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The plan and its numbers so far, for the organisation's page and the admin dashboard. */
export function PilotSummary({ report, title, i18n }: { report: PilotReport; title: string; i18n: I18nContextValue }) {
  const { t } = i18n;
  const titleId = useId();
  const { plan } = report;
  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h2">
        {title}
      </h2>
      <p className="tw-cv-pilot-line">
        <StatusTag status={plan.status} i18n={i18n} />
        <span>{datesText(plan, i18n)}</span>
      </p>
      {plan.goal ? (
        <p className="tw-cv-goal">
          <Typed>{plan.goal}</Typed>
        </p>
      ) : (
        <p className="small">{t('classViews.pilot.noGoal')}</p>
      )}
      <Progress report={report} i18n={i18n} />
      <p className="small">{t('classViews.pilot.countedNote', { learners: report.progress.learners, classes: report.progress.classes })}</p>
    </section>
  );
}

function LessonName({ lessonId, courses, i18n }: { lessonId: string; courses: FlatCourses; i18n: I18nContextValue }) {
  const lesson = courses.lessons.get(lessonId);
  if (!lesson) return <>{lessonId}</>;
  const course = courses.courses.find((c) => c.id === lesson.courseId);
  return (
    <>
      {i18n.tx('classViews.admin.lessonName', {
        course: <span {...i18n.contentLang}>{course?.title ?? lesson.courseId}</span>,
        number: i18n.formatNumber(lesson.number),
        title: <span {...i18n.contentLang}>{lesson.title}</span>,
      })}
    </>
  );
}

/** Logged sessions, newest first. `onRemove` for a teacher or the organisation; the admin dashboard only reads. */
export function SessionList({
  sessions,
  courses,
  showClass,
  onRemove,
  i18n,
}: {
  sessions: ClassSession[];
  courses: FlatCourses;
  showClass: boolean;
  onRemove?: (session: ClassSession) => Promise<unknown>;
  i18n: I18nContextValue;
}) {
  const { t } = i18n;
  if (sessions.length === 0) return <p className="tw-cv-empty">{t('classViews.sessions.none')}</p>;
  return (
    <ul className="tw-cv-sessions" role="list">
      {sessions.map((session) => (
        <li key={session.id} className="tw-cv-session">
          <h3 className="h3">{dayName(session.heldOn, i18n)}</h3>
          {showClass ? (
            <p className="small">
              <Typed>{session.className}</Typed>
            </p>
          ) : null}
          <p>{session.attended === null ? t('classViews.sessions.attendedUnknown') : t('classViews.sessions.attended', { count: session.attended })}</p>
          {session.lessonIds.length ? (
            <ul className="tw-cv-session-lessons" role="list" aria-label={t('classViews.sessions.lessonsLabel')}>
              {session.lessonIds.map((id) => (
                <li key={id}>
                  <LessonName lessonId={id} courses={courses} i18n={i18n} />
                </li>
              ))}
            </ul>
          ) : null}
          {session.wentWell ? (
            <p>
              <strong>{t('classViews.sessions.wentWell')}</strong> <Typed>{session.wentWell}</Typed>
            </p>
          ) : null}
          {session.problems ? (
            <p>
              <strong>{t('classViews.sessions.problems')}</strong> <Typed>{session.problems}</Typed>
            </p>
          ) : null}
          {onRemove ? (
            <ConfirmAction
              variant="ghost"
              i18n={i18n}
              label={t('classViews.sessions.remove')}
              question={t('classViews.sessions.removeQuestion', { date: dayName(session.heldOn, i18n) })}
              confirm={t('classViews.sessions.remove')}
              onConfirm={() => onRemove(session)}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** What Thinkerwell changed for the organisation. `onRemove` on the admin dashboard only. */
export function ChangeList({ changes, onRemove, i18n }: { changes: PilotChange[]; onRemove?: (change: PilotChange) => Promise<unknown>; i18n: I18nContextValue }) {
  const { t } = i18n;
  if (changes.length === 0) return <p className="tw-cv-empty">{t('classViews.changes.none')}</p>;
  return (
    <ul className="tw-cv-changes" role="list">
      {changes.map((change) => (
        <li key={change.id}>
          <span className="tw-cv-change-date">{dayName(change.happenedOn, i18n)}</span>
          <span>
            <Typed>{change.note}</Typed>
          </span>
          {onRemove ? (
            <ConfirmAction
              variant="ghost"
              i18n={i18n}
              label={t('classViews.changes.remove')}
              question={t('classViews.changes.removeQuestion')}
              confirm={t('classViews.changes.remove')}
              onConfirm={() => onRemove(change)}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: ReactNode }) {
  return (
    <div className="tw-cv-filter tw-cv-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {help ? (
        <p className="small" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

function problemText(error: unknown, i18n: I18nContextValue): string {
  return i18n.t(`classViews.problem.${error instanceof ApiError ? error.problem : 'failed'}`);
}

/** A teacher logs a session: the date, how many came, the lessons, what worked and what got in the way. */
export function SessionForm({ classKey, courses, onSaved, i18n }: { classKey: string; courses: FlatCourses; onSaved: () => void; i18n: I18nContextValue }) {
  const { t } = i18n;
  const base = useId();
  const [heldOn, setHeldOn] = useState(localToday);
  // The latest date a session may have: tomorrow on this device (a teacher a time zone ahead of the server).
  const [latest] = useState(() => localToday(new Date(Date.now() + 86_400_000)));
  const [attended, setAttended] = useState('');
  const [courseId, setCourseId] = useState(courses.courses[0]?.id ?? '');
  const [lessonId, setLessonId] = useState('');
  const [lessonIds, setLessonIds] = useState<string[]>([]);
  const [wentWell, setWentWell] = useState('');
  const [problems, setProblems] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const course = courses.courses.find((c) => c.id === courseId);
  const courseLessons = course ? course.sections.flatMap((section) => section.lessonIds) : [];

  async function save(event: FormEvent) {
    event.preventDefault();
    const count = attended.trim() === '' ? null : Number(attended);
    if (!heldOn || heldOn > latest || (count !== null && (!Number.isInteger(count) || count < 0 || count > MAX_ATTENDED))) {
      setMessage({ ok: false, text: t('classViews.sessions.invalid') });
      return;
    }
    setBusy(true);
    try {
      await postWithKey('class.addSession', classKey, { heldOn, attended: count, lessonIds, wentWell, problems });
      setMessage({ ok: true, text: t('classViews.sessions.saved', { date: dayName(heldOn, i18n) }) });
      setAttended('');
      setLessonIds([]);
      setWentWell('');
      setProblems('');
      onSaved();
    } catch (error) {
      setMessage({ ok: false, text: error instanceof ApiError && error.problem === 'failed' ? t('classViews.sessions.invalid') : problemText(error, i18n) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="tw-cv-pilot-form" onSubmit={(event) => void save(event)} noValidate>
      <p className="small">{t('classViews.sessions.formHelp')}</p>
      <div className="tw-cv-fields">
        <Field id={`${base}-date`} label={t('classViews.sessions.date')}>
          <input id={`${base}-date`} className="tw-cv-input" type="date" value={heldOn} max={latest} onChange={(e) => setHeldOn(e.target.value)} required />
        </Field>
        <Field id={`${base}-came`} label={t('classViews.sessions.cameLabel')} help={t('classViews.sessions.cameHelp')}>
          <input
            id={`${base}-came`}
            className="tw-cv-input"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_ATTENDED}
            value={attended}
            onChange={(e) => setAttended(e.target.value)}
            aria-describedby={`${base}-came-help`}
          />
        </Field>
      </div>
      <fieldset className="tw-cv-fieldset">
        <legend>{t('classViews.sessions.lessonsLabel')}</legend>
        <div className="tw-cv-fields">
          <Field id={`${base}-course`} label={t('classViews.admin.course')}>
            <select
              id={`${base}-course`}
              className="tw-cv-input"
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setLessonId('');
              }}
            >
              {courses.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </Field>
          <Field id={`${base}-lesson`} label={t('classViews.admin.lesson')}>
            <select id={`${base}-lesson`} className="tw-cv-input" value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
              <option value="">{t('classViews.sessions.chooseLesson')}</option>
              {courseLessons.map((id) => {
                const lesson = courses.lessons.get(id);
                return lesson ? (
                  <option key={id} value={id}>
                    {t('classViews.sessions.lessonOption', { number: i18n.formatNumber(lesson.number), title: lesson.title })}
                  </option>
                ) : null;
              })}
            </select>
          </Field>
        </div>
        <div>
          <Button
            variant="secondary"
            icon="Plus"
            disabled={!lessonId || lessonIds.includes(lessonId) || lessonIds.length >= MAX_SESSION_LESSONS}
            onClick={() => {
              setLessonIds((ids) => [...ids, lessonId]);
              setLessonId('');
            }}
          >
            {t('classViews.sessions.addLesson')}
          </Button>
        </div>
        {lessonIds.length ? (
          <ul className="tw-cv-chosen" role="list">
            {lessonIds.map((id) => (
              <li key={id}>
                <span>
                  <LessonName lessonId={id} courses={courses} i18n={i18n} />
                </span>
                <Button
                  variant="ghost"
                  onClick={() => setLessonIds((ids) => ids.filter((other) => other !== id))}
                  aria-label={t('classViews.sessions.removeLessonLabel', { title: courses.lessons.get(id)?.title ?? id })}
                >
                  {t('classViews.sessions.removeLesson')}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </fieldset>
      <Field id={`${base}-well`} label={t('classViews.sessions.wentWellLabel')}>
        <textarea id={`${base}-well`} className="tw-cv-input" rows={3} maxLength={MAX_SESSION_NOTE} value={wentWell} onChange={(e) => setWentWell(e.target.value)} />
      </Field>
      <Field id={`${base}-problems`} label={t('classViews.sessions.problemsLabel')}>
        <textarea id={`${base}-problems`} className="tw-cv-input" rows={3} maxLength={MAX_SESSION_NOTE} value={problems} onChange={(e) => setProblems(e.target.value)} />
      </Field>
      {message ? (
        <p className={message.ok ? 'tw-cv-saved' : 'tw-cv-form-problem'} role="status">
          {message.text}
        </p>
      ) : null}
      <div>
        <Button variant="primary" type="submit" icon="Check" disabled={busy}>
          {busy ? t('classViews.sessions.saving') : t('classViews.sessions.save')}
        </Button>
      </div>
    </form>
  );
}

/** Thinkerwell edits an organisation's pilot plan. */
export function PilotEditor({ orgId, plan, adminKey, onSaved, i18n }: { orgId: string; plan: PilotPlan; adminKey: string; onSaved: () => void; i18n: I18nContextValue }) {
  const { t } = i18n;
  const base = useId();
  const [status, setStatus] = useState<PilotStatus>(plan.status);
  const [startsOn, setStartsOn] = useState(plan.startsOn ?? '');
  const [endsOn, setEndsOn] = useState(plan.endsOn ?? '');
  const [goal, setGoal] = useState(plan.goal);
  const asText = (value: number | null) => (value === null ? '' : String(value));
  const [targetSessions, setTargetSessions] = useState(asText(plan.targetSessions));
  const [targetLearners, setTargetLearners] = useState(asText(plan.targetLearners));
  const [targetLessons, setTargetLessons] = useState(asText(plan.targetLessons));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const asNumber = (value: string) => (value.trim() === '' ? null : Number(value));

  async function save(event: FormEvent) {
    event.preventDefault();
    const numbers = [asNumber(targetSessions), asNumber(targetLearners), asNumber(targetLessons)];
    if ((startsOn && endsOn && endsOn < startsOn) || numbers.some((n) => n !== null && (!Number.isInteger(n) || n < 0))) {
      setMessage({ ok: false, text: t('classViews.pilot.invalid') });
      return;
    }
    setBusy(true);
    try {
      await postWithKey('admin.setPilot', adminKey, {
        orgId,
        status,
        startsOn: startsOn || null,
        endsOn: endsOn || null,
        goal,
        targetSessions: numbers[0],
        targetLearners: numbers[1],
        targetLessons: numbers[2],
      });
      setMessage({ ok: true, text: t('classViews.pilot.saved') });
      onSaved();
    } catch (error) {
      setMessage({ ok: false, text: error instanceof ApiError && error.problem === 'failed' ? t('classViews.pilot.invalid') : problemText(error, i18n) });
    } finally {
      setBusy(false);
    }
  }

  const target = (id: string, label: string, value: string, set: (v: string) => void) => (
    <Field id={`${base}-${id}`} label={label}>
      <input id={`${base}-${id}`} className="tw-cv-input" type="number" inputMode="numeric" min={0} value={value} onChange={(e) => set(e.target.value)} />
    </Field>
  );

  return (
    <form className="tw-cv-pilot-form" onSubmit={(event) => void save(event)} noValidate>
      <p className="small">{t('classViews.pilot.editHelp')}</p>
      <div className="tw-cv-fields">
        <Field id={`${base}-status`} label={t('classViews.pilot.statusLabel')}>
          <select id={`${base}-status`} className="tw-cv-input" value={status} onChange={(e) => setStatus(e.target.value as PilotStatus)}>
            {PILOT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`classViews.pilot.status.${value}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${base}-start`} label={t('classViews.pilot.startLabel')}>
          <input id={`${base}-start`} className="tw-cv-input" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
        </Field>
        <Field id={`${base}-end`} label={t('classViews.pilot.endLabel')}>
          <input id={`${base}-end`} className="tw-cv-input" type="date" value={endsOn} min={startsOn || undefined} onChange={(e) => setEndsOn(e.target.value)} />
        </Field>
      </div>
      <Field id={`${base}-goal`} label={t('classViews.pilot.goalLabel')} help={t('classViews.pilot.goalHelp')}>
        <textarea id={`${base}-goal`} className="tw-cv-input" rows={3} maxLength={MAX_PILOT_GOAL} value={goal} onChange={(e) => setGoal(e.target.value)} aria-describedby={`${base}-goal-help`} />
      </Field>
      <div className="tw-cv-fields">
        {target('sessions', t('classViews.pilot.targetSessions'), targetSessions, setTargetSessions)}
        {target('learners', t('classViews.pilot.targetLearners'), targetLearners, setTargetLearners)}
        {target('lessons', t('classViews.pilot.targetLessons'), targetLessons, setTargetLessons)}
      </div>
      {message ? (
        <p className={message.ok ? 'tw-cv-saved' : 'tw-cv-form-problem'} role="status">
          {message.text}
        </p>
      ) : null}
      <div>
        <Button variant="primary" type="submit" icon="Check" disabled={busy}>
          {t('classViews.pilot.save')}
        </Button>
      </div>
    </form>
  );
}

/** Thinkerwell writes down something it changed for the organisation. */
export function ChangeForm({ orgId, adminKey, onAdded, i18n }: { orgId: string; adminKey: string; onAdded: () => void; i18n: I18nContextValue }) {
  const { t } = i18n;
  const base = useId();
  const [happenedOn, setHappenedOn] = useState(localToday);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!happenedOn || !note.trim()) {
      setProblem(t('classViews.changes.invalid'));
      return;
    }
    try {
      await postWithKey('admin.addChange', adminKey, { orgId, happenedOn, note });
      setNote('');
      setProblem(null);
      onAdded();
    } catch (error) {
      setProblem(error instanceof ApiError && error.problem === 'failed' ? t('classViews.changes.invalid') : problemText(error, i18n));
    }
  }

  return (
    <form className="tw-cv-pilot-form" onSubmit={(event) => void add(event)} noValidate>
      <div className="tw-cv-fields">
        <Field id={`${base}-date`} label={t('classViews.changes.date')}>
          <input id={`${base}-date`} className="tw-cv-input" type="date" value={happenedOn} onChange={(e) => setHappenedOn(e.target.value)} />
        </Field>
      </div>
      <Field id={`${base}-note`} label={t('classViews.changes.noteLabel')} help={t('classViews.changes.noteHelp')}>
        <textarea id={`${base}-note`} className="tw-cv-input" rows={2} maxLength={MAX_CHANGE_NOTE} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={`${base}-note-help`} />
      </Field>
      {problem ? (
        <p className="tw-cv-form-problem" role="status">
          {problem}
        </p>
      ) : null}
      <div>
        <Button variant="secondary" type="submit" icon="Plus">
          {t('classViews.changes.add')}
        </Button>
      </div>
    </form>
  );
}

/** The pilot report: one printable page for the organisation or Thinkerwell. */
export function PilotReportPage({
  action,
  linkKey,
  orgId,
  courses,
  backLabel,
  onBack,
  i18n,
}: {
  action: 'program.pilot' | 'admin.pilot';
  linkKey: string;
  /** Admin only. */
  orgId?: string;
  courses: FlatCourses;
  backLabel: ReactNode;
  onBack: () => void;
  i18n: I18nContextValue;
}) {
  const { t, tx, formatNumber, formatDate } = i18n;
  const [state, reload] = useApi<PilotReport>(action, linkKey, orgId ? { id: orgId } : {});
  const toolbar = (
    <div className="tw-cv-actions tw-no-print">
      <Button variant="ghost" icon="ArrowLeft" onClick={onBack}>
        {backLabel}
      </Button>
      {state.status === 'ready' ? (
        <Button variant="secondary" icon="Printer" onClick={() => window.print()}>
          {t('classViews.report.print')}
        </Button>
      ) : null}
    </div>
  );
  if (state.status !== 'ready') {
    return (
      <div className="tw-cv-page">
        {toolbar}
        {state.status === 'error' ? <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} /> : <p>{t('classViews.common.loading')}</p>}
      </div>
    );
  }
  const r = state.data;
  return (
    <div className="tw-cv-page">
      {toolbar}
      <article className="tw-cv-snapshot tw-cv-report" aria-labelledby="tw-cv-report-title">
        <header className="tw-cv-snapshot-head">
          <span className="eyebrow">{t('classViews.report.eyebrow')}</span>
          <h1 id="tw-cv-report-title" className="h1">
            {tx('classViews.report.title', { name: <Typed>{r.orgName}</Typed> })}
          </h1>
          <p className="tw-cv-pilot-line">
            <StatusTag status={r.plan.status} i18n={i18n} />
            <span>{datesText(r.plan, i18n)}</span>
          </p>
          {r.plan.goal ? (
            <p>
              <strong>{t('classViews.report.goal')}</strong> <Typed>{r.plan.goal}</Typed>
            </p>
          ) : null}
        </header>

        <dl className="tw-cv-snapshot-numbers">
          <div>
            <dt>{t('classViews.pilot.sessions')}</dt>
            <dd className="tw-cv-snapshot-number">{ofTarget(r.progress.sessions, r.plan.targetSessions, i18n)}</dd>
          </div>
          <div>
            <dt>{t('classViews.pilot.activeLearners')}</dt>
            <dd className="tw-cv-snapshot-number">{ofTarget(r.progress.activeLearners, r.plan.targetLearners, i18n)}</dd>
          </div>
          <div>
            <dt>{t('classViews.pilot.lessonsFinished')}</dt>
            <dd className="tw-cv-snapshot-number">{ofTarget(r.progress.lessonsFinished, r.plan.targetLessons, i18n)}</dd>
          </div>
        </dl>
        <p className="small">{t('classViews.pilot.countedNote', { learners: r.progress.learners, classes: r.progress.classes })}</p>

        <section className="tw-cv-snapshot-part" aria-labelledby="tw-cv-report-courses">
          <h2 id="tw-cv-report-courses" className="h3">
            {t('classViews.snapshot.coursesTitle')}
          </h2>
          {r.courses.length === 0 ? (
            <p>{t('classViews.snapshot.none')}</p>
          ) : (
            <table className="tw-cv-table">
              <thead>
                <tr>
                  <th scope="col">{t('classViews.admin.course')}</th>
                  <th scope="col">{t('classViews.snapshot.learners')}</th>
                  <th scope="col">{t('classViews.snapshot.finished')}</th>
                </tr>
              </thead>
              <tbody>
                {r.courses.map((row) => (
                  <tr key={row.courseId}>
                    <th scope="row" {...i18n.contentLang}>
                      {courses.courses.find((c) => c.id === row.courseId)?.title ?? row.courseId}
                    </th>
                    <td>{formatNumber(row.learners)}</td>
                    <td>{formatNumber(row.lessonsFinished)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="tw-cv-snapshot-part" aria-labelledby="tw-cv-report-sessions">
          <h2 id="tw-cv-report-sessions" className="h3">
            {t('classViews.sessions.title')}
          </h2>
          {r.sessions.length === 0 ? (
            <p>{t('classViews.sessions.none')}</p>
          ) : (
            <ul className="tw-cv-report-sessions" role="list">
              {r.sessions.map((s) => (
                <li key={s.id}>
                  <h3 className="h3">
                    {dayName(s.heldOn, i18n)} · <Typed>{s.className}</Typed>
                  </h3>
                  <p>{s.attended === null ? t('classViews.sessions.attendedUnknown') : t('classViews.sessions.attended', { count: s.attended })}</p>
                  {s.lessonIds.length ? (
                    <ul className="tw-cv-session-lessons" role="list" aria-label={t('classViews.sessions.lessonsLabel')}>
                      {s.lessonIds.map((id) => (
                        <li key={id}>
                          <LessonName lessonId={id} courses={courses} i18n={i18n} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {s.wentWell ? (
                    <p>
                      <strong>{t('classViews.sessions.wentWell')}</strong> <Typed>{s.wentWell}</Typed>
                    </p>
                  ) : null}
                  {s.problems ? (
                    <p>
                      <strong>{t('classViews.sessions.problems')}</strong> <Typed>{s.problems}</Typed>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="tw-cv-snapshot-part" aria-labelledby="tw-cv-report-changes">
          <h2 id="tw-cv-report-changes" className="h3">
            {t('classViews.changes.title')}
          </h2>
          <ChangeList changes={r.changes} i18n={i18n} />
        </section>

        <footer className="tw-cv-snapshot-foot small">
          <p>{t('classViews.report.privacy')}</p>
          <p>{t('classViews.snapshot.made', { date: formatDate(r.generatedAt, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
        </footer>
      </article>
    </div>
  );
}
