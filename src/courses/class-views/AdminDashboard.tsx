import { useId, useState, type FormEvent } from 'react';
import { ApiError, postWithKey } from '../../classes/client';
import type { AdminStats, ClassDetail, PilotReport, ProgramOverview } from '../../classes/protocol';
import { Button, TextField } from '../../components/ds';
import type { I18nContextValue } from '../../i18n';
import { ClassView, CopyLink, ProblemNote, Typed } from './ClassView';
import { ConfirmAction } from './ConfirmAction';
import { SnapshotPage, SnapshotPicker } from './ImpactSnapshot';
import { ChangeForm, ChangeList, PilotEditor, PilotReportPage, PilotSummary, SessionList, StatusTag } from './Pilot';
import { UsageCharts, UsageSection } from './UsageCharts';
import { useFlatCourses, type FlatCourses } from './courses';
import { linkFor, useApi } from './useApi';

type View =
  | { kind: 'home' }
  | { kind: 'org'; id: string; name: string }
  | { kind: 'class'; id: string; orgId: string; orgName: string }
  | { kind: 'snapshot'; month: string; orgId: string | null }
  | { kind: 'pilot'; id: string; name: string }
  | { kind: 'pilotReport'; id: string; name: string };

/**
 * The admin dashboard's body: how Thinkerwell's online classes are used,
 * across every organisation (growth, who is active, which courses and
 * languages, where learners stop), the organisations with their links, and
 * any class, with its learners numbered and never named.
 */
export function AdminDashboard({ adminKey, i18n }: { adminKey: string; i18n: I18nContextValue }) {
  const { t } = i18n;
  const [view, setView] = useState<View>({ kind: 'home' });
  const [state, reload] = useApi<AdminStats>('admin', adminKey);
  const courses = useFlatCourses();

  if (view.kind === 'org')
    return (
      <AdminOrg
        adminKey={adminKey}
        view={view}
        onBack={() => setView({ kind: 'home' })}
        onOpen={(id) => setView({ kind: 'class', id, orgId: view.id, orgName: view.name })}
        i18n={i18n}
      />
    );
  if (view.kind === 'class')
    return (
      <AdminClass
        adminKey={adminKey}
        classId={view.id}
        onBack={() => setView({ kind: 'org', id: view.orgId, name: view.orgName })}
        backLabel={view.orgName}
        courses={courses}
        i18n={i18n}
      />
    );

  if (view.kind === 'pilot')
    return (
      <AdminPilot
        adminKey={adminKey}
        org={view}
        courses={courses}
        onBack={() => setView({ kind: 'home' })}
        onReport={() => setView({ kind: 'pilotReport', id: view.id, name: view.name })}
        i18n={i18n}
      />
    );
  if (view.kind === 'pilotReport' && courses)
    return (
      <PilotReportPage
        action="admin.pilot"
        linkKey={adminKey}
        orgId={view.id}
        courses={courses}
        backLabel={i18n.tx('classViews.program.back', { name: <Typed>{view.name}</Typed> })}
        onBack={() => setView({ kind: 'pilot', id: view.id, name: view.name })}
        i18n={i18n}
      />
    );
  if (view.kind === 'snapshot' && courses)
    return (
      <SnapshotPage
        action="admin.snapshot"
        linkKey={adminKey}
        choice={view}
        courses={courses}
        backLabel={t('classViews.admin.backToDashboard')}
        onBack={() => setView({ kind: 'home' })}
        i18n={i18n}
      />
    );

  if (state.status !== 'ready' || !courses) {
    return state.status === 'error' ? <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} /> : <p>{t('classViews.common.loading')}</p>;
  }
  const stats = state.data;
  return (
    <div className="tw-cv-admin">
      <div className="tw-cv-refresh">
        <span className="small">
          {t('classViews.admin.generated', { time: i18n.formatDate(stats.generatedAt, { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }) })}
        </span>
        <Button variant="ghost" icon="RefreshCw" onClick={reload}>
          {t('classViews.common.refresh')}
        </Button>
      </div>
      <UsageCharts stats={stats} courses={courses} scope="all" i18n={i18n} />
      <Orgs
        stats={stats}
        adminKey={adminKey}
        onChanged={reload}
        onOpen={(id, name) => setView({ kind: 'org', id, name })}
        onPilot={(id, name) => setView({ kind: 'pilot', id, name })}
        i18n={i18n}
      />
      {stats.orgs.length > 0 ? <SnapshotPicker orgs={stats.orgs} onOpen={(choice) => setView({ kind: 'snapshot', ...choice })} i18n={i18n} /> : null}
    </div>
  );
}

function Orgs({
  stats,
  adminKey,
  onChanged,
  onOpen,
  onPilot,
  i18n,
}: {
  stats: AdminStats;
  adminKey: string;
  onChanged: () => void;
  onOpen: (id: string, name: string) => void;
  onPilot: (id: string, name: string) => void;
  i18n: I18nContextValue;
}) {
  const { t } = i18n;
  const titleId = useId();
  const fieldId = useId();
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [link, setLink] = useState<{ name: string; key: string } | null>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean || clean.length > 80) {
      setProblem(t('classViews.admin.orgNameInvalid'));
      return;
    }
    try {
      const made = await postWithKey<{ name: string; orgKey: string }>('admin.createOrg', adminKey, { name: clean });
      setLink({ name: made.name, key: made.orgKey });
      setName('');
      onChanged();
    } catch (error) {
      setProblem(t(`classViews.problem.${error instanceof ApiError ? error.problem : 'failed'}`));
    }
  }

  return (
    <section className="tw-cv-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="h2">
        {t('classViews.admin.orgsTitle')}
      </h2>
      {link ? (
        <CopyLink
          label={i18n.tx('classViews.admin.orgLink', { name: <Typed>{link.name}</Typed> })}
          link={linkFor('/program', link.key)}
          help={t('classViews.admin.orgLinkHelp')}
          i18n={i18n}
        />
      ) : null}
      {stats.orgs.length === 0 ? (
        <p className="tw-cv-empty">{t('classViews.admin.orgsEmpty')}</p>
      ) : (
        <ul className="tw-cv-classes" role="list">
          {stats.orgs.map((org) => (
            <li key={org.id} className={`tw-cv-class-row${org.enabled ? '' : ' is-archived'}`}>
              <div className="tw-cv-class-text">
                <span className="tw-cv-class-name">
                  <Typed>{org.name}</Typed>
                </span>
                {org.enabled ? null : <span className="small">{t('classViews.admin.switchedOff')}</span>}
                <span className="small">{org.pilotStatus ? <StatusTag status={org.pilotStatus} i18n={i18n} /> : t('classViews.pilot.noPilot')}</span>
                <span className="small">
                  {t('classViews.admin.orgStats', { classes: org.classes, learners: org.learners, active: org.activeThisWeek, finished: org.lessonsFinished })}
                </span>
              </div>
              <div className="tw-cv-actions">
                <Button variant="secondary" onClick={() => onPilot(org.id, org.name)} aria-label={t('classViews.pilot.openLabel', { name: org.name })}>
                  {t('classViews.pilot.open')}
                </Button>
                <Button variant="secondary" onClick={() => onOpen(org.id, org.name)}>
                  {t('classViews.admin.viewClasses')}
                </Button>
                <ConfirmAction
                  variant="ghost"
                  i18n={i18n}
                  label={t('classViews.admin.newOrgLink')}
                  question={i18n.tx('classViews.admin.newOrgLinkQuestion', { name: <Typed>{org.name}</Typed> })}
                  confirm={t('classViews.common.makeNewLink')}
                  onConfirm={() =>
                    postWithKey<{ orgKey: string }>('admin.newOrgLink', adminKey, { orgId: org.id }).then((result) => setLink({ name: org.name, key: result.orgKey }))
                  }
                />
                {org.enabled ? (
                  <ConfirmAction
                    variant="ghost"
                    i18n={i18n}
                    label={t('classViews.admin.switchOff')}
                    question={i18n.tx('classViews.admin.switchOffQuestion', { name: <Typed>{org.name}</Typed> })}
                    confirm={t('classViews.admin.switchOff')}
                    onConfirm={() => postWithKey('admin.setOrgEnabled', adminKey, { orgId: org.id, enabled: false }).then(onChanged)}
                  />
                ) : (
                  // Switching back on takes nothing away, so it doesn't ask.
                  <Button
                    variant="ghost"
                    onClick={() => {
                      void postWithKey('admin.setOrgEnabled', adminKey, { orgId: org.id, enabled: true }).then(onChanged, () => undefined);
                    }}
                  >
                    {t('classViews.admin.switchOn')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="small">{t('classViews.admin.switchOffHelp')}</p>
      <form className="tw-cv-form" onSubmit={(event) => void add(event)} noValidate>
        <TextField
          id={fieldId}
          label={t('classViews.admin.orgName')}
          helper={problem ?? t('classViews.admin.agreementNote')}
          invalid={Boolean(problem)}
          value={name}
          onValueChange={(value) => {
            setName(value);
            setProblem(null);
          }}
        />
        <Button variant="primary" type="submit" icon="Plus">
          {t('classViews.admin.addOrg')}
        </Button>
      </form>
    </section>
  );
}

function AdminOrg({
  adminKey,
  view,
  onBack,
  onOpen,
  i18n,
}: {
  adminKey: string;
  view: { id: string; name: string };
  onBack: () => void;
  onOpen: (id: string) => void;
  i18n: I18nContextValue;
}) {
  const { t } = i18n;
  const [state, reload] = useApi<ProgramOverview>('admin.org', adminKey, { id: view.id });
  return (
    <div className="tw-cv-admin">
      <Button variant="ghost" icon="ArrowLeft" onClick={onBack}>
        {t('classViews.admin.backToDashboard')}
      </Button>
      <h2 className="h2">
        <Typed>{view.name}</Typed>
      </h2>
      {state.status !== 'ready' ? (
        state.status === 'error' ? (
          <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} />
        ) : (
          <p>{t('classViews.common.loading')}</p>
        )
      ) : state.data.classes.length === 0 ? (
        <p className="tw-cv-empty">{t('classViews.program.noClasses')}</p>
      ) : (
        <ul className="tw-cv-classes" role="list">
          {state.data.classes.map((c) => (
            <li key={c.id} className={`tw-cv-class-row${c.archived ? ' is-archived' : ''}`}>
              <div className="tw-cv-class-text">
                <span className="tw-cv-class-name">
                  <Typed>{c.name}</Typed>
                </span>
                <span className="small">{c.archived ? t('classViews.program.closed') : i18n.tx('classViews.program.code', { code: <Typed>{c.code}</Typed> })}</span>
                <span className="small">{t('classViews.program.classStats', { learners: c.learners, active: c.activeThisWeek, finished: c.lessonsFinished })}</span>
              </div>
              <Button variant="secondary" onClick={() => onOpen(c.id)} aria-label={t('classViews.program.openLabel', { name: c.name })}>
                {t('classViews.program.open')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AdminClass({
  adminKey,
  classId,
  onBack,
  backLabel,
  courses,
  i18n,
}: {
  adminKey: string;
  classId: string;
  onBack: () => void;
  backLabel: string;
  courses: FlatCourses | null;
  i18n: I18nContextValue;
}) {
  const { t } = i18n;
  const [state, reload] = useApi<ClassDetail>('admin.class', adminKey, { id: classId });
  return (
    <div className="tw-cv-admin">
      <Button variant="ghost" icon="ArrowLeft" onClick={onBack}>
        {i18n.tx('classViews.program.back', { name: <Typed>{backLabel}</Typed> })}
      </Button>
      {state.status !== 'ready' || !courses ? (
        state.status === 'error' ? (
          <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} />
        ) : (
          <p>{t('classViews.common.loading')}</p>
        )
      ) : (
        <>
          <h2 className="h2">
            <Typed>{state.data.name}</Typed>
          </h2>
          <p className="small">{t('classViews.admin.anonymousNote')}</p>
          <ClassView detail={state.data} courses={courses} i18n={i18n} />
        </>
      )}
    </div>
  );
}

/** One organisation's pilot on the admin dashboard: its plan to edit, what we changed, its sessions and its own numbers. */
function AdminPilot({
  adminKey,
  org,
  courses,
  onBack,
  onReport,
  i18n,
}: {
  adminKey: string;
  org: { id: string; name: string };
  courses: FlatCourses | null;
  onBack: () => void;
  onReport: () => void;
  i18n: I18nContextValue;
}) {
  const { t } = i18n;
  const [state, reload] = useApi<PilotReport>('admin.pilot', adminKey, { id: org.id });
  const back = (
    <Button variant="ghost" icon="ArrowLeft" onClick={onBack}>
      {t('classViews.admin.backToDashboard')}
    </Button>
  );
  if (state.status !== 'ready' || !courses) {
    return (
      <div className="tw-cv-admin">
        {back}
        {state.status === 'error' ? <ProblemNote problem={state.problem} i18n={i18n} onRetry={reload} /> : <p>{t('classViews.common.loading')}</p>}
      </div>
    );
  }
  const report = state.data;
  return (
    <div className="tw-cv-admin">
      {back}
      <h2 className="h1">
        <Typed>{org.name}</Typed>
      </h2>
      <PilotSummary report={report} title={t('classViews.pilot.title')} i18n={i18n} />
      <div className="tw-cv-actions">
        <Button variant="secondary" icon="FileText" onClick={onReport}>
          {t('classViews.report.open')}
        </Button>
      </div>
      <section className="tw-cv-section" aria-labelledby="tw-cv-pilot-edit">
        <h2 id="tw-cv-pilot-edit" className="h2">
          {t('classViews.pilot.editTitle')}
        </h2>
        <PilotEditor key={org.id} orgId={org.id} plan={report.plan} adminKey={adminKey} onSaved={reload} i18n={i18n} />
      </section>
      <section className="tw-cv-section" aria-labelledby="tw-cv-pilot-changes">
        <h2 id="tw-cv-pilot-changes" className="h2">
          {t('classViews.changes.adminTitle')}
        </h2>
        <ChangeForm orgId={org.id} adminKey={adminKey} onAdded={reload} i18n={i18n} />
        <ChangeList
          changes={report.changes}
          onRemove={(change) => postWithKey('admin.removeChange', adminKey, { orgId: org.id, changeId: change.id }).then(reload)}
          i18n={i18n}
        />
      </section>
      <section className="tw-cv-section" aria-labelledby="tw-cv-pilot-sessions">
        <h2 id="tw-cv-pilot-sessions" className="h2">
          {t('classViews.sessions.title')}
        </h2>
        <p className="small">{t('classViews.sessions.adminNote')}</p>
        <SessionList sessions={report.sessions} courses={courses} showClass i18n={i18n} />
      </section>
      <UsageSection action="admin.usage" linkKey={adminKey} orgId={org.id} courses={courses} title={t('classViews.usage.adminTitle')} i18n={i18n} />
    </div>
  );
}
