// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mergeStartingCheck, mergeSuggestionAnswers, planImport } from './mergeWork';
import type { Learner } from './types';
import { buildWorkFile, checkWorkFile, serialiseWorkFile, type KnownContent } from './workFile';

/** A learner's answers to suggestions travel in the work file and merge per suggestion (December 2026). */

const known: KnownContent = { lessonIds: new Set(['towns-near-rivers']), sectionIds: new Set(['history']) };
const BASE: Learner = { id: '6f1c2d3e-0000-4000-8000-000000000001', name: 'Amina', colour: 'geography', createdAt: '2026-09-01T08:00:00.000Z' };
const early = { response: 'no-thanks' as const, at: '2026-12-01T08:00:00.000Z', lessonsDone: 3 };
const late = { response: 'took' as const, at: '2026-12-05T08:00:00.000Z', lessonsDone: 6 };

function load(learner: unknown) {
  const text = serialiseWorkFile(buildWorkFile([{ learner: BASE, progress: [], quizAttempts: [] }], new Date('2026-12-20T00:00:00.000Z')));
  const parsed = JSON.parse(text) as { learners: Array<{ learner: unknown }> };
  parsed.learners[0]!.learner = learner;
  return checkWorkFile(JSON.stringify(parsed), known);
}

describe("a learner's answers to suggestions in the work file", () => {
  it('are kept when saved and loaded', () => {
    const check = load({ ...BASE, suggestions: { 'reading:simpler': early } });
    expect(check.ok && check.file.learners[0]!.learner.suggestions).toEqual({ 'reading:simpler': early });
  });

  it('refuse a file with a wrong answer, key or count', () => {
    for (const bad of [
      { 'reading:simpler': { ...early, response: 'maybe' } },
      { 'Reading Simpler!': early },
      { 'reading:simpler': { ...early, lessonsDone: -1 } },
      { 'reading:simpler': { ...early, at: 'yesterday' } },
      Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`look:${i}`, early])),
    ]) {
      expect(load({ ...BASE, suggestions: bad }).ok).toBe(false);
    }
  });

  it('merge per suggestion, the later answer winning', () => {
    expect(mergeSuggestionAnswers({ 'reading:simpler': early }, { 'reading:simpler': late, 'look:evidence': early })).toEqual({
      'reading:simpler': late,
      'look:evidence': early,
    });
    expect(mergeSuggestionAnswers({ 'reading:simpler': late }, { 'reading:simpler': early })).toEqual({ 'reading:simpler': late });
    expect(mergeSuggestionAnswers(undefined, undefined)).toBeUndefined();
  });

  it("update a learner already on the device, keeping their other details", () => {
    const here = { ...BASE, name: 'Amina here', suggestions: { 'reading:simpler': early } };
    const plan = planImport(
      [{ learner: { ...BASE, suggestions: { 'reading:simpler': late } }, progress: [], quizAttempts: [] }],
      new Map([[BASE.id, { learner: here, progress: [], quizAttempts: [] }]]),
    );
    expect(plan.learners).toEqual([{ ...here, suggestions: { 'reading:simpler': late } }]);
    expect(plan.summary.updated).toHaveLength(1);
  });
});

describe('"My words" in the work file', () => {
  it('keeps reviews and opened words, refuses wrong ones, and merges them', async () => {
    const { mergeWordReviews, mergeProgress } = await import('./mergeWork');
    const review = { box: 2, due: '2026-12-24T08:00:00.000Z' };
    const check = load({ ...BASE, words: { 'towns-near-rivers:0': review } });
    expect(check.ok && check.file.learners[0]!.learner.words).toEqual({ 'towns-near-rivers:0': review });
    for (const bad of [{ 'towns-near-rivers:0': { ...review, box: 6 } }, { 'Towns:0': review }, { 'towns-near-rivers:x': review }]) {
      expect(load({ ...BASE, words: bad }).ok).toBe(false);
    }
    expect(mergeWordReviews({ 'a:0': review }, { 'a:0': { box: 1, due: '2026-12-30T08:00:00.000Z' }, 'b:1': review })).toEqual({
      'a:0': { box: 1, due: '2026-12-30T08:00:00.000Z' },
      'b:1': review,
    });
    const { emptyProgress } = await import('./store');
    const base = { ...emptyProgress(BASE.id, 'towns-near-rivers'), startedAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };
    expect(mergeProgress({ ...base, wordsOpened: [0, 3] }, { ...base, wordsOpened: [1, 3] }).wordsOpened).toEqual([0, 1, 3]);
  });

  it('merges opened hints as the most steps opened on either side', async () => {
    const { mergeProgress } = await import('./mergeWork');
    const { emptyProgress } = await import('./store');
    const base = { ...emptyProgress(BASE.id, 'towns-near-rivers'), startedAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' };
    expect(mergeProgress({ ...base, hintsOpened: { 0: 2 } }, { ...base, hintsOpened: { 0: 1, 1: 1 } }).hintsOpened).toEqual({ 0: 2, 1: 1 });
    expect('hintsOpened' in mergeProgress(base, base)).toBe(false);
  });
});

describe('the starting check in the work file', () => {
  const first = { answers: { 'start-01': 0, 'start-02': 2 }, finishedAt: '2026-12-02T08:00:00.000Z' };
  const second = { answers: { 'start-01': 1 }, finishedAt: '2026-12-09T08:00:00.000Z' };
  const third = { answers: {}, finishedAt: '2026-12-15T08:00:00.000Z' };

  it('is kept when saved and loaded', () => {
    const record = { first, latest: second, attempts: 2 };
    const check = load({ ...BASE, startingCheck: record });
    expect(check.ok && check.file.learners[0]!.learner.startingCheck).toEqual(record);
  });

  it('refuses a file with a wrong question id, answer, date or count', () => {
    for (const bad of [
      { first: { ...first, answers: { 'history-01': 0 } }, latest: second, attempts: 2 },
      { first: { ...first, answers: { 'start-01': 12 } }, latest: second, attempts: 2 },
      { first: { ...first, finishedAt: 'yesterday' }, latest: second, attempts: 2 },
      { first, latest: second, attempts: 0 },
      { first, attempts: 1 },
    ]) {
      const check = load({ ...BASE, startingCheck: bad });
      expect(check.ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it('merges the earlier first attempt, the later latest one and the larger count', () => {
    expect(mergeStartingCheck({ first: second, latest: second, attempts: 1 }, { first, latest: third, attempts: 2 })).toEqual({ first, latest: third, attempts: 2 });
    expect(mergeStartingCheck(undefined, { first, latest: first, attempts: 1 })).toEqual({ first, latest: first, attempts: 1 });
    expect(mergeStartingCheck(undefined, undefined)).toBeUndefined();
  });

  it('updates a learner already on the device', () => {
    const plan = planImport(
      [{ learner: { ...BASE, startingCheck: { first, latest: third, attempts: 3 } }, progress: [], quizAttempts: [] }],
      new Map([[BASE.id, { learner: { ...BASE, startingCheck: { first: second, latest: second, attempts: 1 } }, progress: [], quizAttempts: [] }]]),
    );
    expect(plan.learners[0]?.startingCheck).toEqual({ first, latest: third, attempts: 3 });
    expect(plan.summary.updated.map((l) => l.id)).toEqual([BASE.id]);
  });
});
