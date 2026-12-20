// @vitest-environment node
// Pilots, sessions and an organisation's own numbers (December 2026) against the real SQL, on PGlite.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminStats, ClassSession, PilotReport, SyncLearner, UsageStats } from '../../src/classes/protocol.js';
import { Limiter, handleClasses } from './classes.js';
import { classesDb, type Runner } from './classesDb.js';

const ADMIN = 'admin-token-for-the-tests-0123456789abcdef';
const ENV = { DATABASE_URL: 'pglite://memory', CLASSES_ADMIN_TOKEN: ADMIN };
const SCHEMA = readFileSync(new URL('../../db/classes.sql', import.meta.url), 'utf8');
const BASE = 'https://thinkerwell.example/api/classes';

function pgliteRunner(pg: PGlite | Parameters<Parameters<PGlite['transaction']>[0]>[0]): Runner {
  return {
    async exec(text: string) {
      await pg.exec(text);
    },
    async query<T>(text: string, params: readonly unknown[] = []) {
      return (await pg.query(text, params as unknown[])).rows as T[];
    },
    async transaction<R>(work: (runner: Runner) => Promise<R>) {
      if ('transaction' in pg) return (await pg.transaction((tx) => work(pgliteRunner(tx)))) as R;
      return work(pgliteRunner(pg));
    },
  };
}

let pg: PGlite;
let limit: Limiter;
const clock = new Date('2026-12-20T04:00:00.000Z');

beforeEach(async () => {
  pg = new PGlite();
  await pg.exec(SCHEMA);
  limit = new Limiter();
});

function call(method: 'GET' | 'POST', query: string, body?: unknown, key?: string) {
  const headers: Record<string, string> = { 'x-forwarded-for': '203.0.113.9' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (key) headers.authorization = `Bearer ${key}`;
  return handleClasses(new Request(`${BASE}${query}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), {
    env: ENV,
    db: () => classesDb(pgliteRunner(pg)),
    limit,
    now: () => clock,
  });
}

async function ok<T>(response: Promise<Response>): Promise<T> {
  const r = await response;
  expect(r.status).toBe(200);
  return (await r.json()) as T;
}

async function org(name: string) {
  const made = await ok<{ id: string; orgKey: string }>(call('POST', '', { action: 'admin.createOrg', name }, ADMIN));
  const cls = await ok<{ id: string; code: string; teacherKey: string }>(call('POST', '', { action: 'program.createClass', name: 'Morning group' }, made.orgKey));
  return { ...made, cls };
}

function learner(code: string, id: string, over: Partial<SyncLearner> = {}): SyncLearner {
  return {
    id,
    secret: 'b'.repeat(43),
    classCode: code,
    nickname: 'Amira',
    language: 'th',
    readingLevel: 'standard',
    progress: [
      {
        lessonId: 'finding-out-about-the-past',
        courseId: 'our-world',
        stagesDone: ['read', 'write', 'speak', 'reflect'],
        currentStage: 'reflect',
        startedAt: '2026-12-08T02:00:00.000Z',
        updatedAt: '2026-12-08T03:00:00.000Z',
        completedAt: '2026-12-08T03:00:00.000Z',
      },
      {
        lessonId: 'towns-near-rivers',
        courseId: 'our-world',
        stagesDone: ['read'],
        currentStage: 'write',
        startedAt: '2026-11-25T03:10:00.000Z',
        updatedAt: '2026-11-25T03:20:00.000Z',
        completedAt: '2026-11-25T03:20:00.000Z',
      },
    ],
    checks: [],
    days: ['2026-11-25', '2026-12-08'],
    ...over,
  };
}

const PLAN = {
  status: 'running',
  startsOn: '2026-12-01',
  endsOn: '2027-01-31',
  goal: 'Four learners use Our World three times a week, mainly in English.',
  targetSessions: 18,
  targetLearners: 4,
  targetLessons: 30,
};

describe('pilots', () => {
  it('lets Thinkerwell set a pilot and log what it changed, and the organisation reads it', async () => {
    const a = await org('Friends of Thai Daughters');
    const empty = await ok<PilotReport>(call('GET', '?action=program.pilot', undefined, a.orgKey));
    expect(empty.plan).toMatchObject({ status: 'planned', startsOn: null, goal: '', updatedAt: null });

    await ok(call('POST', '', { action: 'admin.setPilot', orgId: a.id, ...PLAN }, ADMIN));
    const change = await ok<{ id: string }>(call('POST', '', { action: 'admin.addChange', orgId: a.id, happenedOn: '2026-12-10', note: '  Shorter reading in Lesson 3.  ' }, ADMIN));
    const report = await ok<PilotReport>(call('GET', '?action=program.pilot', undefined, a.orgKey));
    expect(report.orgName).toBe('Friends of Thai Daughters');
    expect(report.plan).toMatchObject({ ...PLAN, updatedAt: clock.toISOString() });
    expect(report.changes).toEqual([{ id: change.id, happenedOn: '2026-12-10', note: 'Shorter reading in Lesson 3.' }]);

    // Saving again replaces the plan; the admin list shows its status.
    await ok(call('POST', '', { action: 'admin.setPilot', orgId: a.id, ...PLAN, status: 'finished', targetLessons: null }, ADMIN));
    const again = await ok<PilotReport>(call('GET', `?action=admin.pilot&id=${a.id}`, undefined, ADMIN));
    expect(again.plan).toMatchObject({ status: 'finished', targetLessons: null });
    const stats = await ok<AdminStats>(call('GET', '?action=admin', undefined, ADMIN));
    expect(stats.orgs[0]!.pilotStatus).toBe('finished');

    await ok(call('POST', '', { action: 'admin.removeChange', orgId: a.id, changeId: change.id }, ADMIN));
    expect((await ok<PilotReport>(call('GET', '?action=program.pilot', undefined, a.orgKey))).changes).toEqual([]);
  });

  it('refuses a wrong plan, a change for no one, and anyone but Thinkerwell', async () => {
    const a = await org('Harbour Learning Centre');
    for (const wrong of [
      { ...PLAN, status: 'paused' },
      { ...PLAN, startsOn: '2026-02-30' },
      { ...PLAN, endsOn: '2026-11-01' },
      { ...PLAN, goal: 'x'.repeat(601) },
      { ...PLAN, targetSessions: -1 },
      { ...PLAN, targetLearners: 2.5 },
    ]) {
      expect((await call('POST', '', { action: 'admin.setPilot', orgId: a.id, ...wrong }, ADMIN)).status).toBe(400);
    }
    expect((await call('POST', '', { action: 'admin.setPilot', orgId: '00000000-0000-4000-8000-000000000000', ...PLAN }, ADMIN)).status).toBe(404);
    expect((await call('POST', '', { action: 'admin.addChange', orgId: '00000000-0000-4000-8000-000000000000', happenedOn: '2026-12-10', note: 'x' }, ADMIN)).status).toBe(404);
    expect((await call('POST', '', { action: 'admin.addChange', orgId: a.id, happenedOn: '2026-12-10', note: '   ' }, ADMIN)).status).toBe(400);
    // An organisation's or a teacher's key is no admin key.
    expect((await call('POST', '', { action: 'admin.setPilot', orgId: a.id, ...PLAN }, a.orgKey)).status).toBe(403);
    expect((await call('GET', '?action=program.pilot', undefined, a.cls.teacherKey)).status).toBe(403);
  });
});

describe('sessions', () => {
  const SESSION = {
    heldOn: '2026-12-15',
    attended: 4,
    lessonIds: ['finding-out-about-the-past', 'towns-near-rivers', 'towns-near-rivers'],
    wentWell: 'They liked the map.',
    problems: 'One laptop had no sound.',
  };

  it('lets a teacher log, list and delete their own sessions; the organisation and Thinkerwell see them', async () => {
    const a = await org('Harbour Learning Centre');
    const saved = await ok<ClassSession>(call('POST', '', { action: 'class.addSession', ...SESSION }, a.cls.teacherKey));
    expect(saved).toMatchObject({ className: 'Morning group', heldOn: '2026-12-15', attended: 4, lessonIds: ['finding-out-about-the-past', 'towns-near-rivers'] });
    const listed = await ok<{ sessions: ClassSession[] }>(call('GET', '?action=class.sessions', undefined, a.cls.teacherKey));
    expect(listed.sessions.map((s) => s.id)).toEqual([saved.id]);
    expect((await ok<PilotReport>(call('GET', '?action=program.pilot', undefined, a.orgKey))).sessions[0]).toEqual(saved);
    expect((await ok<PilotReport>(call('GET', `?action=admin.pilot&id=${a.id}`, undefined, ADMIN))).sessions).toHaveLength(1);

    // Another organisation's teacher can't delete it; its own can.
    const b = await org('Riverside Centre');
    expect((await call('POST', '', { action: 'class.removeSession', sessionId: saved.id }, b.cls.teacherKey)).status).toBe(404);
    expect((await call('POST', '', { action: 'program.removeSession', sessionId: saved.id }, b.orgKey)).status).toBe(404);
    await ok(call('POST', '', { action: 'class.removeSession', sessionId: saved.id }, a.cls.teacherKey));
    expect((await ok<{ sessions: ClassSession[] }>(call('GET', '?action=class.sessions', undefined, a.cls.teacherKey))).sessions).toEqual([]);

    // The organisation can delete one too.
    const second = await ok<ClassSession>(call('POST', '', { action: 'class.addSession', heldOn: '2026-12-16' }, a.cls.teacherKey));
    expect(second).toMatchObject({ attended: null, lessonIds: [], wentWell: '', problems: '' });
    await ok(call('POST', '', { action: 'program.removeSession', sessionId: second.id }, a.orgKey));
    expect((await pg.query('select * from cv_sessions')).rows).toEqual([]);
  });

  it('refuses a session in the future, too long, or with something that is no lesson', async () => {
    const a = await org('Harbour Learning Centre');
    for (const wrong of [
      { ...SESSION, heldOn: '2026-12-22' },
      { ...SESSION, heldOn: 'yesterday' },
      { ...SESSION, attended: 501 },
      { ...SESSION, lessonIds: ['Not a lesson!'] },
      { ...SESSION, lessonIds: Array.from({ length: 21 }, (_, i) => `l${i}`) },
      { ...SESSION, wentWell: 'x'.repeat(1001) },
      { ...SESSION, problems: 42 },
    ]) {
      expect((await call('POST', '', { action: 'class.addSession', ...wrong }, a.cls.teacherKey)).status).toBe(400);
    }
    // A day ahead is allowed (the teacher may be in a later time zone).
    await ok(call('POST', '', { action: 'class.addSession', ...SESSION, heldOn: '2026-12-21' }, a.cls.teacherKey));
  });
});

describe("a pilot's numbers and an organisation's own usage", () => {
  it('counts only inside the pilot dates, and only its own learners', async () => {
    const a = await org('Harbour Learning Centre');
    const b = await org('Riverside Centre');
    await ok(call('POST', '', { action: 'sync', learners: [learner(a.cls.code, '11111111-1111-4111-8111-111111111111')], removals: [] }));
    await ok(call('POST', '', { action: 'sync', learners: [learner(b.cls.code, '22222222-2222-4222-8222-222222222222', { language: 'en' })], removals: [] }));
    await ok(call('POST', '', { action: 'admin.setPilot', orgId: a.id, ...PLAN }, ADMIN));
    await ok(call('POST', '', { action: 'class.addSession', heldOn: '2026-11-20' }, a.cls.teacherKey));
    await ok(call('POST', '', { action: 'class.addSession', heldOn: '2026-12-08' }, a.cls.teacherKey));

    const report = await ok<PilotReport>(call('GET', '?action=program.pilot', undefined, a.orgKey));
    // From 1 December: one session, one lesson finished (the other was finished in November), one active learner.
    expect(report.progress).toEqual({ sessions: 1, learners: 1, activeLearners: 1, lessonsFinished: 1, classes: 1 });
    expect(report.courses).toEqual([{ courseId: 'our-world', learners: 1, lessonsFinished: 1 }]);
    expect(report.sessions.map((s) => s.heldOn)).toEqual(['2026-12-08', '2026-11-20']);

    const mine = await ok<UsageStats>(call('GET', '?action=program.usage', undefined, a.orgKey));
    expect(mine.totals).toMatchObject({ orgs: 1, classes: 1, learners: 1, lessonsStarted: 2, lessonsFinished: 2 });
    expect(mine.languages).toEqual([{ language: 'th', learners: 1 }]);
    expect(mine).not.toHaveProperty('orgs');
    expect(JSON.stringify(mine)).not.toContain('Amira');

    const theirs = await ok<UsageStats>(call('GET', `?action=admin.usage&id=${b.id}`, undefined, ADMIN));
    expect(theirs.languages).toEqual([{ language: 'en', learners: 1 }]);
    const all = await ok<AdminStats>(call('GET', '?action=admin', undefined, ADMIN));
    expect(all.totals).toMatchObject({ orgs: 2, classes: 2, learners: 2, lessonsFinished: 4 });
    expect((await call('GET', '?action=admin.usage&id=00000000-0000-4000-8000-000000000000', undefined, ADMIN)).status).toBe(404);
  });
});
