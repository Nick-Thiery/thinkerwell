import { useId, type ReactNode } from 'react';
import type { UsageStats } from '../../classes/protocol';
import type { I18nContextValue } from '../../i18n';
import { isReadingLevel } from '../../content/readingLevels';
import { findLocale } from '../../i18n/locales';
import { ProblemNote } from './ClassView';
import type { FlatCourses } from './courses';
import { useApi } from './useApi';

/**
 * How online classes are used, as charts and tables: totals, the last twelve
 * weeks, courses, steps reached, languages, reading levels, lessons finished
 * per learner, who came back, and where learners stop. Counts only. Used by
 * the admin dashboard (every organisation, or one) and, since December 2026,
 * by an organisation's own page for its own learners.
 */
export function UsageCharts({ stats, courses, scope, i18n }: { stats: UsageStats; courses: FlatCourses; scope: 'all' | 'org'; i18n: I18nContextValue }) {
  const { t } = i18n;
  return (
    <>
      <Totals stats={stats} scope={scope} i18n={i18n} />
      <Weeks stats={stats} i18n={i18n} />
      <div className="tw-cv-admin-grid">
        <CourseTable stats={stats} courses={courses} i18n={i18n} />
        <Stages stats={stats} i18n={i18n} />
        <Bars
          title={t('classViews.admin.languagesTitle')}
          rows={stats.languages.map((row) => ({
            key: row.language,
            label: <span lang={row.language}>{findLocale(row.language)?.endonym ?? row.language}</span>,
            value: row.learners,
          }))}
          i18n={i18n}
        />
        <Bars
          title={t('classViews.admin.levelsTitle')}
          rows={stats.readingLevels.map((row) => ({ key: row.level, label: t(`classViews.levels.${isReadingLevel(row.level) ? row.level : 'standard'}`), value: row.learners }))}
          i18n={i18n}
        />
        <Bars
          title={t('classViews.admin.bandsTitle')}
          rows={stats.finishedBands.map((row) => ({ key: row.band, label: t('classViews.admin.band', { band: row.band }), value: row.learners }))}
          i18n={i18n}
        />
        <Retention stats={stats} i18n={i18n} />
      </div>
      <DropOff stats={stats} courses={courses} i18n={i18n} />
    </>
  );
}

export function percent(part: number, whole: number, i18n: I18nContextValue): string {
  return whole > 0 ? i18n.formatNumber(part / whole, { style: 'percent', maximumFractionDigits: 0 }) : '–';
}

function Totals({ stats, scope, i18n }: { stats: UsageStats; scope: 'all' | 'org'; i18n: I18nContextValue }) {
  const { t, formatNumber } = i18n;
  const s = stats.totals;
  const tiles: Array<[string, string]> = [
    [t('classViews.admin.totals.learners'), formatNumber(s.learners)],
    [t('classViews.admin.totals.active7'), formatNumber(s.active7)],
    [t('classViews.admin.totals.active30'), formatNumber(s.active30)],
    ...(scope === 'all' ? ([[t('classViews.admin.totals.orgs'), formatNumber(s.orgs)]] as Array<[string, string]>) : []),
    [t('classViews.admin.totals.classes'), formatNumber(s.classes)],
    [t('classViews.admin.totals.started'), formatNumber(s.lessonsStarted)],
    [t('classViews.admin.totals.finished'), formatNumber(s.lessonsFinished)],
    [t('classViews.admin.totals.rate'), percent(s.lessonsFinished, s.lessonsStarted, i18n)],
    [t('classViews.admin.totals.perLearner'), s.learners ? formatNumber(s.lessonsFinished / s.learners, { maximumFractionDigits: 1 }) : '–'],
    [t('classViews.admin.totals.stages'), formatNumber(s.stagesDone)],
    [t('classViews.admin.totals.checks'), formatNumber(s.checksTried)],
  ];
  return (
    <ul className="tw-cv-tiles" role="list" aria-label={t('classViews.admin.totalsTitle')}>
      {tiles.map(([label, value]) => (
        <li key={label} className="tw-cv-tile">
          <span className="tw-cv-tile-value">{value}</span>
          <span className="small">{label}</span>
        </li>
      ))}
    </ul>
  );
}

function Weeks({ stats, i18n }: { stats: UsageStats; i18n: I18nContextValue }) {
  const { t, formatDate, formatNumber } = i18n;
  const titleId = useId();
  const max = Math.max(1, ...stats.weeks.map((w) => Math.max(w.activeLearners, w.newLearners, w.lessonsFinished)));
  const series = [
    { key: 'active', label: t('classViews.admin.weeks.active'), get: (w: UsageStats['weeks'][number]) => w.activeLearners },
    { key: 'new', label: t('classViews.admin.weeks.newLearners'), get: (w: UsageStats['weeks'][number]) => w.newLearners },
    { key: 'finished', label: t('classViews.admin.weeks.finished'), get: (w: UsageStats['weeks'][number]) => w.lessonsFinished },
  ] as const;
  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h2">
        {t('classViews.admin.weeksTitle')}
      </h2>
      <ul className="tw-cv-legend" role="list" aria-hidden="true">
        {series.map((s) => (
          <li key={s.key}>
            <span className={`tw-cv-swatch is-${s.key}`} />
            {s.label}
          </li>
        ))}
      </ul>
      <div className="tw-cv-weeks" aria-hidden="true">
        {stats.weeks.map((week) => (
          <div key={week.week} className="tw-cv-week">
            <div className="tw-cv-week-bars">
              {series.map((s) => (
                <span key={s.key} className={`is-${s.key}`} style={{ blockSize: `${(s.get(week) / max) * 100}%` }} />
              ))}
            </div>
            <span className="tw-cv-week-label">{formatDate(`${week.week}T00:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
          </div>
        ))}
      </div>
      <details className="tw-cv-details">
        <summary>{t('classViews.admin.weeksTable')}</summary>
        <div
          className="tw-cv-table-box"
          role="group"
          aria-labelledby={titleId}
          // A scrolling table must be reachable by keyboard.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          <table className="tw-cv-table">
            <thead>
              <tr>
                <th scope="col">{t('classViews.admin.weeks.week')}</th>
                {series.map((s) => (
                  <th key={s.key} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.weeks.map((week) => (
                <tr key={week.week}>
                  <th scope="row">{formatDate(`${week.week}T00:00:00Z`, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</th>
                  {series.map((s) => (
                    <td key={s.key}>{formatNumber(s.get(week))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function CourseTable({ stats, courses, i18n }: { stats: UsageStats; courses: FlatCourses; i18n: I18nContextValue }) {
  const { t, formatNumber } = i18n;
  const titleId = useId();
  return (
    <section className="tw-cv-section tw-cv-wide" aria-labelledby={titleId}>
      <h2 id={titleId} className="h3">
        {t('classViews.admin.coursesTitle')}
      </h2>
      {stats.courses.length === 0 ? (
        <p className="small">{t('classViews.admin.nothingYet')}</p>
      ) : (
        <div
          className="tw-cv-table-box"
          role="group"
          aria-labelledby={titleId}
          // A scrolling table must be reachable by keyboard.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          <table className="tw-cv-table">
            <thead>
              <tr>
                <th scope="col">{t('classViews.admin.course')}</th>
                <th scope="col">{t('classViews.admin.totals.learners')}</th>
                <th scope="col">{t('classViews.admin.totals.started')}</th>
                <th scope="col">{t('classViews.admin.totals.finished')}</th>
                <th scope="col">{t('classViews.admin.totals.rate')}</th>
              </tr>
            </thead>
            <tbody>
              {stats.courses.map((row) => (
                <tr key={row.courseId}>
                  <th scope="row" {...i18n.contentLang}>
                    {courses.courses.find((c) => c.id === row.courseId)?.title ?? row.courseId}
                  </th>
                  <td>{formatNumber(row.learners)}</td>
                  <td>{formatNumber(row.lessonsStarted)}</td>
                  <td>{formatNumber(row.lessonsFinished)}</td>
                  <td>{percent(row.lessonsFinished, row.lessonsStarted, i18n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Bars({ title, help, rows, i18n }: { title: string; help?: string; rows: Array<{ key: string; label: ReactNode; value: number }>; i18n: I18nContextValue }) {
  const titleId = useId();
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h3">
        {title}
      </h2>
      {help ? <p className="small">{help}</p> : null}
      {rows.length === 0 ? (
        <p className="small">{i18n.t('classViews.admin.nothingYet')}</p>
      ) : (
        <ul className="tw-cv-hbars" role="list">
          {rows.map((row) => (
            <li key={row.key}>
              <span className="tw-cv-hbar-label">{row.label}</span>
              <span className="tw-cv-hbar" aria-hidden="true">
                <span style={{ inlineSize: `${(row.value / max) * 100}%` }} />
              </span>
              <span className="tw-cv-hbar-value">{i18n.formatNumber(row.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Stages({ stats, i18n }: { stats: UsageStats; i18n: I18nContextValue }) {
  const { t } = i18n;
  return (
    <Bars
      title={t('classViews.admin.stagesTitle')}
      help={t('classViews.admin.stagesHelp')}
      rows={[
        { key: 'opened', label: t('classViews.admin.opened'), value: stats.totals.lessonsStarted },
        ...stats.stages.map((row) => ({ key: row.stage, label: t(`stages.${row.stage}`), value: row.lessons })),
      ]}
      i18n={i18n}
    />
  );
}

function Retention({ stats, i18n }: { stats: UsageStats; i18n: I18nContextValue }) {
  const { t } = i18n;
  const titleId = useId();
  const { cohort, returned } = stats.retention;
  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h3">
        {t('classViews.admin.retentionTitle')}
      </h2>
      {cohort === 0 ? (
        <p className="small">{t('classViews.admin.retentionEmpty')}</p>
      ) : (
        <>
          <p className="tw-cv-tile-value">{percent(returned, cohort, i18n)}</p>
          <p className="small">{t('classViews.admin.retention', { returned, count: cohort })}</p>
        </>
      )}
    </section>
  );
}

function DropOff({ stats, courses, i18n }: { stats: UsageStats; courses: FlatCourses; i18n: I18nContextValue }) {
  const { t, formatNumber } = i18n;
  const titleId = useId();
  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h2">
        {t('classViews.admin.dropTitle')}
      </h2>
      <p className="small">{t('classViews.admin.dropHelp')}</p>
      {stats.dropOff.length === 0 ? (
        <p className="small">{t('classViews.admin.dropEmpty')}</p>
      ) : (
        <div
          className="tw-cv-table-box"
          role="group"
          aria-labelledby={titleId}
          // A scrolling table must be reachable by keyboard.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
        >
          <table className="tw-cv-table">
            <thead>
              <tr>
                <th scope="col">{t('classViews.admin.lesson')}</th>
                <th scope="col">{t('classViews.admin.totals.started')}</th>
                <th scope="col">{t('classViews.admin.totals.finished')}</th>
                <th scope="col">{t('classViews.admin.notFinished')}</th>
              </tr>
            </thead>
            <tbody>
              {stats.dropOff.map((row) => {
                const lesson = courses.lessons.get(row.lessonId);
                const course = courses.courses.find((c) => c.id === row.courseId);
                return (
                  <tr key={row.lessonId}>
                    <th scope="row">
                      {lesson
                        ? i18n.tx('classViews.admin.lessonName', {
                            course: <span {...i18n.contentLang}>{course?.title ?? row.courseId}</span>,
                            number: i18n.formatNumber(lesson.number),
                            title: <span {...i18n.contentLang}>{lesson.title}</span>,
                          })
                        : row.lessonId}
                    </th>
                    <td>{formatNumber(row.started)}</td>
                    <td>{formatNumber(row.finished)}</td>
                    <td>{percent(row.started - row.finished, row.started, i18n)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** How an organisation's own learners use Thinkerwell: the admin dashboard's charts, for its classes only. */
export function UsageSection({ action, linkKey, orgId, courses, title, i18n }: { action: 'program.usage' | 'admin.usage'; linkKey: string; orgId?: string; courses: FlatCourses; title: string; i18n: I18nContextValue }) {
  const { t } = i18n;
  const [state, reload] = useApi<UsageStats>(action, linkKey, orgId ? { id: orgId } : {});
  return (
    <section className="tw-cv-section tw-cv-admin" aria-labelledby="tw-cv-usage">
      <h2 id="tw-cv-usage" className="h2">
        {title}
      </h2>
      <p>{t('classViews.usage.intro')}</p>
      {state.status === 'ready' ? (
        <UsageCharts stats={state.data} courses={courses} scope="org" i18n={i18n} />
      ) : state.status === 'error' ? (
        <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} />
      ) : (
        <p>{t('classViews.common.loading')}</p>
      )}
    </section>
  );
}
