import type { Page, Request } from '@playwright/test';
import { SHARE_KINDS, type SharedData, type ShareKind } from '../src/classes/sharing';
import type { AdminStats, ClassDetail, ClassSession, PilotReport, ProgramOverview, UsageStats } from '../src/classes/protocol';

// A stand-in for /api/classes (docs/notes/online-classes.md), so the class
// views and joining a class can be walked without a database.

export const FAKE_KEY = 'k'.repeat(43);
export const FAKE_CODE = 'K7M-Q4P';
export const FAKE_CLASS = 'Morning group';
export const FAKE_ORG = 'Harbour Learning Centre';
export const FAKE_NICKNAMES = ['Mohammed Abdirahman', 'Amira'];
/** Everything the stand-in shows that someone typed: names and the code (for the language checks). */
export const FAKE_GOAL = 'Four learners use Our World three times a week.';
export const FAKE_CHANGE = 'Lesson 3 reading made shorter.';
export const FAKE_WENT_WELL = 'They liked the river map.';
export const FAKE_PROBLEM = 'One laptop had no sound.';
export const FAKE_TYPED = [FAKE_CLASS, FAKE_ORG, FAKE_CODE, ...FAKE_NICKNAMES, 'Afternoon group', FAKE_GOAL, FAKE_CHANGE, FAKE_WENT_WELL, FAKE_PROBLEM];

const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

export const FAKE_WRITING = 'Rivers carry boats, so traders came to the town.';
/** What Amira shares once her class has it on. */
const FAKE_WORK: SharedData[] = [
  { kind: 'scores', scope: 'section', id: 'history', data: { latest: 7, total: 10, best: 9, bestTotal: 10 } },
  { kind: 'scores', scope: 'lesson', id: 'towns-near-rivers', data: { right: 1, total: 2 } },
  { kind: 'answers', scope: 'lesson', id: 'towns-near-rivers', data: { chosen: { '0': 0, '1': 1 } } },
  { kind: 'writing', scope: 'lesson', id: 'towns-near-rivers', data: { text: FAKE_WRITING, reflections: { '0': 'Clean water makes a place good.' }, thoughts: {} } },
  { kind: 'writing', scope: 'lesson', id: 'dw-what-ai-is', data: { text: 'A phone that finishes my words.', reflections: {}, thoughts: {} } },
];

export function fakeClass(named = true, sharing: ShareKind[] = []): ClassDetail {
  return {
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    name: FAKE_CLASS,
    code: FAKE_CODE,
    orgName: FAKE_ORG,
    createdAt: ago(30),
    archived: false,
    sharing,
    learners: FAKE_NICKNAMES.map((nickname, i) => ({
      id: named ? `0000000${i}-1111-4111-8111-111111111111` : `learner-${i + 1}`,
      name: named ? nickname : null,
      number: i + 1,
      language: i === 0 ? 'en' : 'id',
      readingLevel: i === 0 ? 'standard' : 'simpler',
      joinedAt: ago(20),
      lastActiveAt: i === 0 ? ago(1) : ago(12),
      progress: [
        {
          lessonId: 'finding-out-about-the-past',
          courseId: 'our-world',
          stagesDone: ['read', 'write', 'speak', 'watch', 'reflect'],
          currentStage: 'reflect',
          updatedAt: ago(2),
          completedAt: ago(2),
        },
        {
          lessonId: 'towns-near-rivers',
          courseId: 'our-world',
          stagesDone: ['read'],
          currentStage: 'write',
          updatedAt: ago(1),
          completedAt: null,
        },
        ...(i === 0
          ? [
              {
                lessonId: 'dw-what-ai-is',
                courseId: 'digital-world',
                stagesDone: ['read' as const],
                currentStage: 'write' as const,
                updatedAt: ago(3),
                completedAt: null,
              },
            ]
          : []),
      ],
      checks: [{ sectionId: 'history', attempts: 2 }],
      agreed: named && i === 1 ? ['scores', 'answers', 'writing'] : [],
    })),
  };
}

export function fakeProgram(): ProgramOverview {
  return {
    id: 'b6f2e0a4-1c3d-4e5f-8a9b-0c1d2e3f4a5b',
    name: FAKE_ORG,
    classes: [
      {
        id: fakeClass().id,
        name: FAKE_CLASS,
        code: FAKE_CODE,
        createdAt: ago(30),
        archived: false,
        learners: 2,
        activeThisWeek: 1,
        lessonsFinished: 2,
      },
      {
        id: '1b4e28ba-2fa1-41d2-883f-0016d3cca427',
        name: 'Afternoon group',
        code: 'XQ4-7PK',
        createdAt: ago(40),
        archived: true,
        learners: 0,
        activeThisWeek: 0,
        lessonsFinished: 0,
      },
    ],
  };
}

export function fakeStats(): AdminStats {
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return {
    generatedAt: new Date().toISOString(),
    totals: {
      orgs: 1,
      classes: 2,
      learners: 2,
      active7: 1,
      active30: 2,
      lessonsStarted: 5,
      lessonsFinished: 2,
      stagesDone: 13,
      checksTried: 4,
    },
    weeks: Array.from({ length: 12 }, (_, i) => {
      const d = new Date(monday.getTime() - (11 - i) * 7 * 86_400_000);
      return {
        week: d.toISOString().slice(0, 10),
        newLearners: i === 8 ? 2 : 0,
        activeLearners: i > 8 ? 2 : i > 4 ? 1 : 0,
        lessonsFinished: i === 10 ? 2 : 0,
      };
    }),
    courses: [
      {
        courseId: 'our-world',
        learners: 2,
        lessonsStarted: 4,
        lessonsFinished: 2,
      },
      {
        courseId: 'digital-world',
        learners: 1,
        lessonsStarted: 1,
        lessonsFinished: 0,
      },
    ],
    languages: [
      { language: 'en', learners: 1 },
      { language: 'id', learners: 1 },
    ],
    readingLevels: [
      { level: 'standard', learners: 1 },
      { level: 'simpler', learners: 1 },
    ],
    stages: [
      { stage: 'read', lessons: 5 },
      { stage: 'write', lessons: 2 },
      { stage: 'speak', lessons: 2 },
      { stage: 'watch', lessons: 2 },
      { stage: 'reflect', lessons: 2 },
    ],
    dropOff: [
      {
        lessonId: 'towns-near-rivers',
        courseId: 'our-world',
        started: 3,
        finished: 1,
      },
    ],
    retention: { cohort: 2, returned: 1 },
    finishedBands: [
      { band: '0', learners: 0 },
      { band: '1–2', learners: 2 },
    ],
    orgs: [
      {
        id: fakeProgram().id,
        name: FAKE_ORG,
        enabled: true,
        createdAt: ago(30),
        pilotStatus: 'running',
        classes: 2,
        learners: 2,
        activeThisWeek: 1,
        lessonsFinished: 2,
      },
    ],
  };
}

/** One organisation's own numbers: the admin's, without the list of organisations. */
export function fakeUsage(): UsageStats {
  const usage: Partial<AdminStats> = fakeStats();
  delete usage.orgs;
  return usage as UsageStats;
}

export function fakeSessions(): ClassSession[] {
  return [
    {
      id: '5d9a3f1e-7b2c-4e8d-9a0f-1c2d3e4f5a6b',
      classId: fakeClass().id,
      className: FAKE_CLASS,
      heldOn: ago(2).slice(0, 10),
      attended: 4,
      lessonIds: ['finding-out-about-the-past', 'towns-near-rivers'],
      wentWell: FAKE_WENT_WELL,
      problems: FAKE_PROBLEM,
      createdAt: ago(2),
    },
  ];
}

/** An organisation's pilot: the plan, its numbers, a session and a change. Counts and notes only. */
export function fakePilot(): PilotReport {
  return {
    orgId: fakeProgram().id,
    orgName: FAKE_ORG,
    generatedAt: new Date().toISOString(),
    plan: {
      status: 'running',
      startsOn: ago(20).slice(0, 10),
      endsOn: new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10),
      goal: FAKE_GOAL,
      targetSessions: 18,
      targetLearners: 4,
      targetLessons: 30,
      updatedAt: ago(20),
    },
    changes: [{ id: '6e0b4a2f-8c3d-4f9e-8b1a-2d3e4f5a6b7c', happenedOn: ago(5).slice(0, 10), note: FAKE_CHANGE }],
    sessions: fakeSessions(),
    progress: { sessions: 1, learners: 2, activeLearners: 2, lessonsFinished: 2, classes: 2 },
    courses: [{ courseId: 'our-world', learners: 2, lessonsFinished: 2 }],
  };
}

/** Answers /api/classes like the server would; returns the requests it saw. */
/** A month's impact snapshot: counts only, as the server sends it (api/_lib/classesDb.ts). */
function fakeSnapshot(orgName: string | null, month: string | null) {
  return {
    month: month ?? '2026-11',
    orgName,
    generatedAt: '2026-11-30T04:00:00.000Z',
    activeLearners: 14,
    lessonsFinished: 37,
    courses: [
      { courseId: 'our-world', learners: 12, lessonsFinished: 30 },
      { courseId: 'southeast-asia-through-time', learners: 5, lessonsFinished: 7 },
    ],
    languages: [
      { language: 'id', learners: 9 },
      { language: 'en', learners: 5 },
    ],
    cameBack: { returned: 8, counted: 11, tooRecent: 3 },
  };
}

export async function standInForClasses(page: Page, startsWith: readonly ShareKind[] = []): Promise<Request[]> {
  const seen: Request[] = [];
  let sharing: ShareKind[] = [...startsWith];
  await page.route('**/api/classes**', async (route) => {
    const request = route.request();
    seen.push(request);
    const url = new URL(request.url());
    const body = request.method() === 'POST' ? (request.postDataJSON() as Record<string, unknown>) : {};
    const action = url.searchParams.get('action') ?? (typeof body.action === 'string' ? body.action : '');
    const json = (status: number, data: unknown) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });
    switch (action) {
      case 'lookup':
        return url.searchParams.get('code') === FAKE_CODE ? json(200, { className: FAKE_CLASS, orgName: FAKE_ORG, shares: sharing }) : json(404, { error: 'unknown-class' });
      case 'sync': {
        const learners = (body.learners as Array<{ id: string }> | undefined) ?? [];
        return json(200, {
          results: Object.fromEntries(learners.map((l) => [l.id, 'saved'])),
          sharing: Object.fromEntries(learners.map((l) => [l.id, sharing])),
        });
      }
      case 'class':
      case 'program.class':
        return json(200, fakeClass(true, sharing));
      case 'class.setSharing':
      case 'program.setSharing':
        sharing = SHARE_KINDS.filter((kind) => (kind === body.kind ? body.on === true : sharing.includes(kind)));
        return json(200, { sharing });
      case 'class.work':
      case 'program.work':
        return json(200, { learnerId: url.searchParams.get('id'), shared: FAKE_WORK.filter((item) => sharing.includes(item.kind)) });
      case 'admin.class':
        return json(200, fakeClass(false));
      case 'program':
      case 'admin.org':
        return json(200, fakeProgram());
      case 'admin':
        return json(200, fakeStats());
      case 'program.createClass':
        return json(200, {
          id: 'a1a1a1a1-b2b2-4c3c-8d4d-e5e5e5e5e5e5',
          name: body.name,
          code: 'PW3-9RT',
          teacherKey: 't'.repeat(43),
        });
      case 'program.snapshot':
        return json(200, fakeSnapshot(FAKE_ORG, url.searchParams.get('month')));
      case 'admin.snapshot':
        return json(200, fakeSnapshot(url.searchParams.get('org') ? FAKE_ORG : null, url.searchParams.get('month')));
      case 'class.sessions':
        return json(200, { sessions: fakeSessions() });
      case 'class.addSession':
        return json(200, { ...fakeSessions()[0], id: 'c3c3c3c3-d4d4-4e5e-8f6f-a7a7a7a7a7a7', heldOn: body.heldOn });
      case 'program.pilot':
      case 'admin.pilot':
        return json(200, fakePilot());
      case 'program.usage':
      case 'admin.usage':
        return json(200, fakeUsage());
      case 'program.newTeacherLink':
        return json(200, { teacherKey: 'n'.repeat(43) });
      case 'admin.newOrgLink':
        return json(200, { orgKey: 'o'.repeat(43) });
      default:
        return json(200, { ok: true });
    }
  });
  return seen;
}
