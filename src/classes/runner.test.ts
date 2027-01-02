import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteAllData, getStore } from '../storage';
import { answerSharing, declineSharing, joinClass, leaveClass } from './links';
import { checkSyncRequest, type SyncRequest } from './protocol';
import { checkClasses, firstBatch, syncClasses } from './runner';
import { sharedNow, stillToAsk, type ShareKind } from './sharing';

const FOUND = {
  code: 'K7M-Q4P',
  className: 'Morning group',
  orgName: 'HELP for Refugees',
};
const NOW = () => new Date(Date.now() + 1000);

let sent: SyncRequest[];
let answer: (request: SyncRequest) => Record<string, string>;

beforeEach(() => {
  sent = [];
  answer = (request) => Object.fromEntries(request.learners.map((l) => [l.id, 'saved']));
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init: RequestInit) => {
      const body = JSON.parse(init.body as string) as SyncRequest;
      sent.push(body);
      return Promise.resolve(
        new Response(JSON.stringify({ results: answer(body) }), {
          status: 200,
        }),
      );
    }),
  );
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await deleteAllData();
});

async function learnerWithWork() {
  const store = await getStore();
  const learner = await store.addLearner({
    name: 'Amira',
    colour: 'lemon',
    language: 'id',
  });
  await store.updateProgress(learner.id, 'towns-near-rivers', (p) => ({
    ...p,
    stagesDone: ['read', 'write'],
    currentStage: 'speak',
    writing: { ...p.writing, text: 'My secret answer about rivers' },
    reflections: { 0: 'A private reflection' },
  }));
  await store.updateProgress(learner.id, 'dw-what-ai-is', (p) => ({
    ...p,
    stagesDone: ['read'],
    currentStage: 'write',
  }));
  await store.recordQuizAttempt(learner.id, 'history', {
    answers: { q1: 2 },
    score: 7,
    total: 10,
    finishedAt: '2026-11-18T03:30:00.000Z',
  });
  return { store, learner };
}

describe('online class sync', () => {
  it('sends nothing on a device where no one joined a class', async () => {
    await learnerWithWork();
    expect(await syncClasses({ now: NOW })).toBe('nothing');
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends a joined learner's steps and times, never their writing, answers, scores or recordings", async () => {
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, FOUND);
    expect((await store.getLearner(learner.id))?.classCode).toBe('K7M-Q4P');
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(sent).toHaveLength(1);
    const body = sent[0]!;
    // The server's own checker takes it as it is.
    expect(checkSyncRequest(body)).not.toBeNull();
    const text = JSON.stringify(body);
    expect(text).not.toContain('secret answer');
    expect(text).not.toContain('private reflection');
    expect(text).not.toContain('"score"');
    expect(text).not.toContain(learner.id);
    const mine = body.learners[0]!;
    expect(mine).toMatchObject({
      classCode: 'K7M-Q4P',
      nickname: 'Amira',
      language: 'id',
    });
    expect(mine.progress.find((p) => p.lessonId === 'towns-near-rivers')).toMatchObject({
      courseId: 'our-world',
      stagesDone: ['read', 'write'],
      currentStage: 'speak',
    });
    expect(mine.progress.find((p) => p.lessonId === 'dw-what-ai-is')?.courseId).toBe('digital-world');
    expect(mine.checks).toEqual([{ sectionId: 'history', attempts: 1, lastAt: '2026-11-18T03:30:00.000Z' }]);
    expect(mine.days.length).toBeGreaterThan(0);
  });

  it('sends Advanced as the level a learner chose, in a request the server takes', async () => {
    const { store, learner } = await learnerWithWork();
    await store.updateLearner(learner.id, { readingLevel: 'advanced' });
    await joinClass(store, learner.id, FOUND);
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(sent[0]!.learners[0]!.readingLevel).toBe('advanced');
    expect(checkSyncRequest(sent[0])?.learners[0]!.readingLevel).toBe('advanced');
  });

  it('sends nothing again until something changes', async () => {
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, FOUND);
    await syncClasses({ now: NOW });
    expect(await syncClasses({ now: NOW })).toBe('nothing');
    await store.markStageDone(learner.id, 'towns-near-rivers', 'speak');
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(sent).toHaveLength(2);
  });

  it('keeps what it had when the send fails, and tries again next time', async () => {
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, FOUND);
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('offline'));
    expect(await syncClasses({ now: NOW })).toBe('failed');
    expect((await store.getSettings()).classLinks?.[learner.id]?.lastSentAt).toBeUndefined();
    expect(await syncClasses({ now: NOW })).toBe('sent');
  });

  it('stops sharing when the teacher took the learner out of the class', async () => {
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, FOUND);
    answer = (request) => Object.fromEntries(request.learners.map((l) => [l.id, 'removed']));
    await syncClasses({ now: NOW });
    expect((await store.getSettings()).classLinks?.[learner.id]?.ended).toBe('removed');
    expect(await syncClasses({ now: NOW })).toBe('nothing');
  });

  it('tells the server to forget a learner who stops sharing, or is removed from the device', async () => {
    const { store, learner } = await learnerWithWork();
    const link = await joinClass(store, learner.id, FOUND);
    await syncClasses({ now: NOW });
    await leaveClass(store, learner.id);
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(sent.at(-1)).toMatchObject({
      learners: [],
      removals: [{ id: link.id, secret: link.secret }],
    });
    expect((await store.getSettings()).classRemovals).toEqual([]);

    const other = await store.addLearner({ name: 'Budi', colour: 'paper' });
    const otherLink = await joinClass(store, other.id, FOUND);
    await syncClasses({ now: NOW });
    await store.removeLearner(other.id);
    await syncClasses({ now: NOW });
    expect(sent.at(-1)!.removals).toEqual([{ id: otherLink.id, secret: otherLink.secret }]);
    expect((await store.getSettings()).classLinks?.[other.id]).toBeUndefined();
  });

  it('joins again under a new id when the old one belongs to someone else', async () => {
    const { store, learner } = await learnerWithWork();
    const link = await joinClass(store, learner.id, FOUND);
    answer = (request) => Object.fromEntries(request.learners.map((l) => [l.id, 'forbidden']));
    await syncClasses({ now: NOW });
    const after = (await store.getSettings()).classLinks?.[learner.id];
    expect(after?.id).not.toBe(link.id);
    expect(after?.ended).toBeUndefined();
  });
});

describe('sharing more than progress', () => {
  const ALL: ShareKind[] = ['scores', 'answers', 'writing'];
  /** The server says what the class shares, to a lookup and to a sync. */
  function classShares(shares: ShareKind[]) {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        if (!init?.body) return Promise.resolve(new Response(JSON.stringify({ className: 'Morning group', orgName: 'HELP', shares })));
        const body = JSON.parse(init.body as string) as SyncRequest;
        sent.push(body);
        return Promise.resolve(new Response(JSON.stringify({ results: answer(body), sharing: Object.fromEntries(body.learners.map((l) => [l.id, shares])) })));
      }),
    );
  }
  const linkOf = async (id: string) => (await (await getStore()).getSettings()).classLinks?.[id];

  it('sends scores, answers and writing only when the learner said yes as they joined', async () => {
    classShares(ALL);
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, { ...FOUND, shares: ALL }, new Date(), ['scores', 'writing']);
    await syncClasses({ now: NOW });
    const mine = sent[0]!.learners[0]!;
    expect(checkSyncRequest(sent[0])).not.toBeNull();
    expect(mine.agreed).toEqual(['scores', 'writing']);
    expect(new Set(mine.shared!.map((item) => item.kind))).toEqual(new Set(['scores', 'writing']));
    expect(mine.shared).toContainEqual({ kind: 'scores', scope: 'section', id: 'history', data: { latest: 7, total: 10, best: 7, bestTotal: 10 } });
    expect(mine.shared).toContainEqual({
      kind: 'writing',
      scope: 'lesson',
      id: 'towns-near-rivers',
      data: { text: 'My secret answer about rivers', reflections: { '0': 'A private reflection' }, thoughts: {} },
    });
    expect(stillToAsk(await linkOf(learner.id))).toEqual([]);
  });

  it('asks a learner already in the class when it switches something on, and sends none of it before they answer', async () => {
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, FOUND);
    classShares(['writing']);
    await checkClasses();
    expect(stillToAsk(await linkOf(learner.id))).toEqual(['writing']);
    await syncClasses({ now: NOW });
    expect(JSON.stringify(sent)).not.toContain('secret answer');

    await declineSharing(store, learner.id);
    expect(stillToAsk(await linkOf(learner.id))).toEqual([]);
    expect(sharedNow(await linkOf(learner.id))).toEqual([]);

    await answerSharing(store, learner.id, 'all');
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(JSON.stringify(sent.at(-1))).toContain('secret answer');

    // Back to progress only: the next send carries none of it, so the server deletes what it had.
    await answerSharing(store, learner.id, 'progress');
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(sent.at(-1)!.learners[0]).not.toHaveProperty('shared');
    expect(sent.at(-1)!.learners[0]).not.toHaveProperty('agreed');
  });

  it('stops sending a kind the class switched off', async () => {
    classShares(['writing']);
    const { store, learner } = await learnerWithWork();
    await joinClass(store, learner.id, { ...FOUND, shares: ['writing'] }, new Date(), ['writing']);
    await syncClasses({ now: NOW });
    classShares([]);
    await checkClasses();
    expect(await syncClasses({ now: NOW })).toBe('sent');
    expect(JSON.stringify(sent.at(-1))).not.toContain('secret answer');
  });

  it('splits a class with a lot of writing into several requests, never leaving a learner out', () => {
    const big = (n: number) => ({ snapshot: { nickname: 'x'.repeat(n) } as never });
    expect(firstBatch([big(400_000), big(400_000)])).toHaveLength(1);
    expect(firstBatch([big(900_000)])).toHaveLength(1);
    expect(firstBatch(Array.from({ length: 40 }, () => big(100)))).toHaveLength(30);
  });
});
