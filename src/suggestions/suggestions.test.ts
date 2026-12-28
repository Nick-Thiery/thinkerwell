import { describe, expect, it } from 'vitest';
import { getLessons, getQuizzes } from '../content';
import type { CheckAnswer, LessonProgress, SectionQuizRecord } from '../storage/types';
import { estimateSkill, traceStep } from './knowledgeTracing';
import { observationsFrom, readingResultsFrom, skillContentFrom, type SkillContent } from './observations';
import { MIN_ANSWERS, TRACING, WINDOW, WORDS_MISSED, type Skill } from './rules';
import { learnerModel, practiceFor, readingSuggestion } from './suggest';
import type { Observation } from './types';

const right: CheckAnswer = { type: 'choice', selected: 0, correct: true, tries: 1 };
const wrong: CheckAnswer = { type: 'choice', selected: 1, correct: false, tries: 1 };
/** Wrong first, then right: not "right first time". */
const second: CheckAnswer = { type: 'choice', selected: 0, correct: true, tries: 2 };

function lesson(lessonId: string, day: number, answers: CheckAnswer[], over: Partial<LessonProgress> = {}): LessonProgress {
  const at = `2026-12-${String(day).padStart(2, '0')}T03:00:00.000Z`;
  return {
    learnerId: 'learner-1',
    lessonId,
    stagesDone: ['read', 'write', 'speak', 'reflect'],
    currentStage: 'reflect',
    warmUpAnswer: null,
    checkAnswers: Object.fromEntries(answers.map((a, i) => [i, a])),
    writing: { text: '', planning: {}, selfCheck: {} },
    speak: { practisedWith: null },
    watch: { reflection: '' },
    reflections: {},
    startedAt: at,
    updatedAt: at,
    completedAt: at,
    readLevel: 'standard',
    ...over,
  } as LessonProgress;
}

function obs(skill: Skill, pattern: string, lessonId = 'l1'): Observation[] {
  return [...pattern].map((c, i) => ({ skill, correct: c === '1', source: 'quick-check', lessonId: `${lessonId}-${i}`, at: `2026-12-01T00:00:${String(i).padStart(2, '0')}Z`, order: 0 }));
}

describe('knowledge tracing', () => {
  it('moves up after a right answer and down after a wrong one, and stays between 0 and 1', () => {
    expect(traceStep(0.35, true)).toBeGreaterThan(0.35);
    expect(traceStep(0.35, false)).toBeLessThan(0.35);
    let known = 0.5;
    for (let i = 0; i < 50; i++) known = traceStep(known, i % 3 !== 0);
    expect(known).toBeGreaterThan(0);
    expect(known).toBeLessThan(1);
  });

  it('matches the formula worked by hand', () => {
    // Right: 0.35·0.9 / (0.35·0.9 + 0.65·(1/3)) = 0.315 / 0.531667 = 0.592476; then + (1 − 0.592476)·0.12.
    expect(traceStep(0.35, true)).toBeCloseTo(0.592476 + 0.407524 * 0.12, 5);
    // Wrong: 0.35·0.1 / (0.35·0.1 + 0.65·(2/3)) = 0.035 / 0.468333 = 0.074733; then + (1 − 0.074733)·0.12.
    expect(traceStep(0.35, false)).toBeCloseTo(0.074733 + 0.925267 * 0.12, 5);
  });

  it('gives no estimate with fewer than the minimum answers', () => {
    const few = estimateSkill('evidence', obs('evidence', '1'.repeat(MIN_ANSWERS - 1)));
    expect(few).toMatchObject({ band: 'not-enough', mastery: null, answers: MIN_ANSWERS - 1 });
  });

  it('reads all right as strong, mostly wrong as getting there, a mix as on track', () => {
    expect(estimateSkill('evidence', obs('evidence', '11111111')).band).toBe('strong');
    expect(estimateSkill('evidence', obs('evidence', '00100100')).band).toBe('getting-there');
    expect(estimateSkill('evidence', obs('evidence', '10110101')).band).toBe('on-track');
  });

  it('counts only the most recent answers, so an early run of misses washes out', () => {
    const early = obs('apply', '0000000000' + '11111111');
    const estimate = estimateSkill('apply', early);
    expect(estimate.answers).toBe(WINDOW);
    expect(estimate.band).toBe('strong');
  });

  it('weighs recent answers more than old ones', () => {
    const improving = estimateSkill('apply', obs('apply', '00001111')).mastery!;
    const slipping = estimateSkill('apply', obs('apply', '11110000')).mastery!;
    expect(improving).toBeGreaterThan(slipping);
  });

  it('keeps the parameters in one place, sensible as probabilities', () => {
    for (const value of Object.values(TRACING)) {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThan(1);
    }
    expect(TRACING.guess + TRACING.slip).toBeLessThan(1);
  });
});

describe('reading level (spec 3.1)', () => {
  it('Amina: Standard, right first time on 2 of 6 in her last 3 lessons, so suggest Simpler', () => {
    const progress = [lesson('l2', 2, [right, wrong]), lesson('l3', 3, [wrong, second]), lesson('l4', 4, [right, wrong])];
    expect(readingSuggestion(readingResultsFrom(progress), 'standard')).toEqual({
      kind: 'try-simpler',
      reason: { kind: 'reading-tricky', lessonIds: ['l2', 'l3', 'l4'] },
    });
  });

  it('Budi: Simpler, all 6 right first time, so offer Standard', () => {
    const progress = [5, 6, 7].map((d) => lesson(`l${d}`, d, [right, right], { readLevel: 'simpler' }));
    expect(readingSuggestion(readingResultsFrom(progress), 'simpler')?.kind).toBe('try-standard');
  });

  it('Rina: Standard, 3 of 6 right, and 3 words still "Not yet" in My words, so Simpler comes a step sooner', () => {
    const progress = [lesson('l2', 2, [right, wrong]), lesson('l3', 3, [right, wrong]), lesson('l4', 4, [right, wrong])];
    const results = readingResultsFrom(progress);
    expect(readingSuggestion(results, 'standard')).toBeNull();
    expect(readingSuggestion(results, 'standard', WORDS_MISSED - 1)).toBeNull();
    expect(readingSuggestion(results, 'standard', WORDS_MISSED)).toEqual({
      kind: 'try-simpler',
      reason: { kind: 'reading-tricky', lessonIds: ['l2', 'l3', 'l4'], words: true },
    });
  });

  it('waits to offer Standard while words are still "Not yet"', () => {
    const progress = [5, 6, 7].map((d) => lesson(`l${d}`, d, [right, right], { readLevel: 'simpler' }));
    expect(readingSuggestion(readingResultsFrom(progress), 'simpler', WORDS_MISSED)).toBeNull();
  });

  it('says nothing with fewer than 3 lessons at the level, a middle result, or no saved level', () => {
    expect(readingSuggestion(readingResultsFrom([lesson('l1', 1, [wrong, wrong]), lesson('l2', 2, [wrong, wrong])]), 'standard')).toBeNull();
    const middle = [lesson('l1', 1, [right, right]), lesson('l2', 2, [right, wrong]), lesson('l3', 3, [wrong, right])];
    expect(readingSuggestion(readingResultsFrom(middle), 'standard')).toBeNull();
    const unknown = [1, 2, 3].map((d) => lesson(`l${d}`, d, [wrong, wrong], { readLevel: undefined }));
    expect(readingResultsFrom(unknown)).toEqual([]);
  });

  it('only counts lessons read at the level the learner uses now, and only finished ones', () => {
    const progress = [
      lesson('l1', 1, [wrong, wrong], { readLevel: 'simpler' }),
      lesson('l2', 2, [right, right]),
      lesson('l3', 3, [right, wrong]),
      lesson('l4', 4, [wrong, wrong], { completedAt: null }),
    ];
    expect(readingSuggestion(readingResultsFrom(progress), 'standard')).toBeNull();
  });
});

describe('skills from saved work', () => {
  const content: SkillContent = {
    lessonChecks: new Map<string, Array<Skill | undefined>>([
      ['l1', ['evidence', 'vocabulary', undefined]],
      ['l2', ['evidence', 'understand']],
      ['l3', ['evidence', 'apply']],
      ['l4', ['evidence', 'evidence']],
      ['sat1', ['evidence', 'evidence']],
      ['sat2', ['apply', 'vocabulary']],
    ]),
    sectionChecks: new Map([
      [
        'history',
        [
          { id: 'h1', skill: 'evidence', lessonId: 'l2', correctIndex: 0 },
          { id: 'h2', skill: 'evidence', lessonId: 'l3', correctIndex: 2 },
          { id: 'h3', skill: 'vocabulary', lessonId: 'l1', correctIndex: 1 },
        ],
      ],
    ]),
  };

  function quiz(answers: Record<string, number>): SectionQuizRecord {
    const attempt = { answers, score: 0, total: 3, finishedAt: '2026-12-10T03:00:00.000Z' };
    return { learnerId: 'learner-1', sectionId: 'history', best: attempt, latest: attempt, attempts: 1 };
  }

  it('leaves old attempts out of suggestions when a section check changes length', () => {
    const previous = quiz({ h1: 0, h2: 1 });
    previous.latest.total = 2;
    expect(observationsFrom([], [previous], content)).toEqual([]);
  });

  it('reads quick checks (right first time) and the latest section check, and skips untagged and removed questions', () => {
    const progress = [lesson('l1', 1, [right, second, right]), lesson('gone', 2, [wrong])];
    const found = observationsFrom(progress, [quiz({ h1: 0, h2: 1, gone: 0 })], content);
    expect(found.map((o) => [o.skill, o.correct, o.source])).toEqual([
      ['evidence', true, 'quick-check'],
      ['vocabulary', false, 'quick-check'],
      ['evidence', true, 'section-check'],
      ['evidence', false, 'section-check'],
    ]);
  });

  it('leaves out a question right the first time with a hint open, but still counts one that was missed', () => {
    const progress = [lesson('l2', 1, [right, wrong], { hintsOpened: { 0: 1, 1: 2 } })];
    expect(observationsFrom(progress, [], content).map((o) => [o.skill, o.correct])).toEqual([['understand', false]]);
    const read = { completedAt: '2026-12-10T03:00:00.000Z', readLevel: 'standard' as const };
    expect(readingResultsFrom([lesson('l2', 1, [right, wrong], { ...read, hintsOpened: { 0: 1 } })])).toMatchObject([{ answered: 1, rightFirstTime: 0 }]);
    // Every question right with help: nothing to go on, so the lesson is left out.
    expect(readingResultsFrom([lesson('l2', 1, [right, right], { ...read, hintsOpened: { 0: 1, 1: 1 } })])).toEqual([]);
  });

  it('Leila: evidence often tricky, so look again at the lesson where she last missed it, and practise it in a lesson not done yet', () => {
    const progress = [lesson('l1', 1, [wrong, right]), lesson('l2', 2, [right, right]), lesson('l3', 3, [wrong, right]), lesson('l4', 6, [wrong, second])];
    const model = learnerModel({ progress, quizzes: [quiz({ h1: 1, h2: 2 })], content, readingLevel: 'standard' });
    const evidence = model.estimates.find((e) => e.skill === 'evidence')!;
    expect(evidence.band).toBe('getting-there');
    expect(evidence.lastMissLessonId).toBe('l2');
    const look = model.suggestions.find((s) => s.kind === 'look-again');
    expect(look).toMatchObject({ kind: 'look-again', skill: 'evidence', lessonId: 'l2', practice: ['sat1'] });
  });

  it('suggests nothing for a skill with too few answers, or one going well', () => {
    const progress = [lesson('l1', 1, [right, right]), lesson('l2', 2, [right, right]), lesson('l3', 3, [right, right]), lesson('l4', 4, [right, right])];
    const model = learnerModel({ progress, quizzes: [], content, readingLevel: 'standard' });
    expect(model.estimates.find((e) => e.skill === 'evidence')!.band).not.toBe('getting-there');
    expect(model.estimates.find((e) => e.skill === 'apply')!.band).toBe('not-enough');
    expect(model.suggestions).toEqual([]);
  });

  it('ranks practice lessons by how much they test the skill, leaving out finished ones', () => {
    // l3: one quick-check question and one section-check question; l4 and sat1: two quick-check questions.
    expect(practiceFor('evidence', content, new Set(['l1', 'l2']))).toEqual(['l3', 'l4', 'sat1']);
    expect(practiceFor('apply', content, new Set(['l3']))).toEqual(['sat2']);
  });

  it('spans courses: the best lesson of each course first, so one well-tagged course cannot crowd out the rest', () => {
    const withCourses: SkillContent = {
      ...content,
      lessonCourse: new Map([
        ['l1', 0],
        ['l2', 0],
        ['l3', 0],
        ['l4', 0],
        ['sat1', 1],
        ['sat2', 1],
      ]),
    };
    expect(practiceFor('evidence', withCourses, new Set(['l1', 'l2']))).toEqual(['l3', 'sat1', 'l4']);
    expect(practiceFor('evidence', withCourses, new Set(), 2)).toEqual(['l2', 'sat1']);
  });

  it('is worked out the same way every time from the same work (nothing is kept between calls)', () => {
    const progress = [lesson('l1', 1, [wrong, wrong]), lesson('l2', 2, [wrong, wrong]), lesson('l3', 3, [wrong, wrong])];
    const input = { progress, quizzes: [], content, readingLevel: 'standard' as const };
    expect(learnerModel(input)).toEqual(learnerModel(input));
  });
});

describe('with the real course content', () => {
  const content = skillContentFrom([{ lessons: getLessons(), quizzes: getQuizzes() }]);

  it("maps every one of Our World's section-check questions to a lesson and its right answer", () => {
    const questions = [...content.sectionChecks.values()].flat();
    expect(questions.length).toBeGreaterThanOrEqual(40);
    for (const q of questions) {
      expect(q.lessonId, q.id).not.toBeNull();
      expect(q.correctIndex, q.id).toBeGreaterThanOrEqual(0);
    }
  });

  it("lists every Our World lesson, with a slot for each quick-check question (tagged once the content team tags them)", () => {
    expect(content.lessonChecks.size).toBe(getLessons().length);
    for (const lesson of getLessons()) {
      expect(content.lessonChecks.get(lesson.id)!.length).toBe(lesson.read.checks.length);
    }
  });
});
