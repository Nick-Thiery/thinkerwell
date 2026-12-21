import { GETTING_THERE_BELOW, MIN_ANSWERS, STRONG_FROM, TRACING, WINDOW, type Skill } from './rules.ts';
import type { Band, Observation, SkillEstimate } from './types.ts';

export interface TracingParameters {
  start: number;
  learn: number;
  slip: number;
  guess: number;
}

/**
 * One step of Bayesian knowledge tracing: the chance the learner has the
 * skill after one more answer. First Bayes' rule on the answer (a right
 * answer may be a guess, a wrong one a slip), then the chance they learned
 * it from the question itself.
 */
export function traceStep(known: number, correct: boolean, p: TracingParameters = TRACING): number {
  const given = correct
    ? (known * (1 - p.slip)) / (known * (1 - p.slip) + (1 - known) * p.guess)
    : (known * p.slip) / (known * p.slip + (1 - known) * (1 - p.guess));
  return given + (1 - given) * p.learn;
}

/** Oldest first; answers saved at the same moment keep their order. */
export function byTime(a: Observation, b: Observation): number {
  return a.at === b.at ? a.order - b.order : a.at < b.at ? -1 : 1;
}

function bandOf(answers: number, mastery: number): Band {
  if (answers < MIN_ANSWERS) return 'not-enough';
  if (mastery < GETTING_THERE_BELOW) return 'getting-there';
  return mastery >= STRONG_FROM ? 'strong' : 'on-track';
}

/** The estimate for one skill from its answers (any order): the last WINDOW of them, traced from the start. */
export function estimateSkill(skill: Skill, observations: readonly Observation[], p: TracingParameters = TRACING): SkillEstimate {
  const mine = observations.filter((o) => o.skill === skill).sort(byTime);
  const recent = mine.slice(-WINDOW);
  const mastery = recent.reduce((known, o) => traceStep(known, o.correct, p), p.start);
  const lastMiss = [...mine].reverse().find((o) => !o.correct && o.lessonId);
  return {
    skill,
    answers: recent.length,
    mastery: recent.length < MIN_ANSWERS ? null : mastery,
    band: bandOf(recent.length, mastery),
    lastMissLessonId: lastMiss?.lessonId ?? null,
  };
}
