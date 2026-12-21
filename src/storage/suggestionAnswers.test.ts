// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mergeSuggestionAnswers, planImport } from './mergeWork';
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
