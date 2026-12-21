// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TRACING } from '../../src/suggestions/rules';
import type { LessonProgress } from '../../src/storage/types';
import { fitReport, learnersIn, MIN_LEARNERS, sequencesFrom, skillContentFromFiles, startingCheckKeyFromFiles } from './fit';
import { seededRandom, simulate, type Sequence } from './model';

const content = skillContentFromFiles();
const key = startingCheckKeyFromFiles();

/** A tagged Our World lesson and its two choice questions' skills. */
const [lessonId, skills] = [...content.lessonChecks].find(([, s]) => s.filter(Boolean).length === 2)!;

function workFile(learners: unknown[]): string {
  return JSON.stringify({ format: 'thinkerwell-work', version: 1, savedAt: '2026-12-21T00:00:00.000Z', learners });
}

function progress(learnerId: string, right: boolean[]): LessonProgress {
  return {
    learnerId,
    lessonId,
    stagesDone: ['read'],
    currentStage: 'write',
    warmUp: '',
    checkAnswers: Object.fromEntries(right.map((r, i) => [i, { type: 'choice', selected: 0, correct: r, tries: 1 }])),
    writing: { text: '', planning: {} },
    selfCheck: {},
    speak: {},
    watch: {},
    reflections: {},
    startedAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    completedAt: '2026-12-01T00:00:00.000Z',
  } as unknown as LessonProgress;
}

describe('fitting the learner model to work files', () => {
  it("reads every course's tagged checks and the starting check's key from the content", () => {
    expect(skills.filter(Boolean)).toHaveLength(2);
    expect(content.sectionChecks.size).toBeGreaterThanOrEqual(4);
    expect(key).toHaveLength(8);
  });

  it("turns work files into answer sequences per learner and skill, never mixing learners, joining a learner's files", () => {
    const amina = { id: 'a', name: 'Amina', colour: 'lemon', createdAt: '2026-12-01T00:00:00.000Z' };
    const budi = { id: 'b', name: 'Budi', colour: 'lemon', createdAt: '2026-12-01T00:00:00.000Z' };
    const learners = [
      ...learnersIn(workFile([{ learner: amina, progress: [progress('a', [true, false])], quizAttempts: [] }])),
      ...learnersIn(workFile([{ learner: amina, progress: [progress('a', [true, true])], quizAttempts: [] }, { learner: budi, progress: [progress('b', [false, false])], quizAttempts: [] }])),
    ];
    const { byLearner } = sequencesFrom(learners, content, key);
    expect([...byLearner.keys()].sort()).toEqual(['a', 'b']);
    // Amina's lesson is counted once, from the first file that has it.
    expect(byLearner.get('a')!.flat()).toHaveLength(2);
    expect(byLearner.get('b')!.flat()).toEqual([false, false]);
  });

  it('refuses a file that is not a work file', () => {
    expect(() => learnersIn('{"format":"something-else"}')).toThrow('not a Thinkerwell work file');
  });

  it(`fits nothing below ${MIN_LEARNERS} learners, and with enough finds numbers that predict at least as well as the app's`, () => {
    const few = new Map<string, Sequence[]>([['a', [[true, false, true, true]]]]);
    expect(fitReport(few)).toMatchObject({ learners: 1, fitted: null, heldOut: null });

    const truth = { start: 0.25, learn: 0.08, slip: 0.15, guess: 0.28 };
    const random = seededRandom(3);
    const many = new Map<string, Sequence[]>(Array.from({ length: 200 }, (_, i) => [`learner-${i}`, Array.from({ length: 4 }, () => simulate(truth, 12, random).answers)]));
    const report = fitReport(many);
    expect(report.learners).toBe(200);
    expect(report.fitted!.guess).toBeCloseTo(truth.guess, 1);
    expect(report.heldOut!.fitted.logLoss).toBeLessThan(report.heldOut!.app.logLoss);
    expect(TRACING.start).toBe(0.35);
  });
});
