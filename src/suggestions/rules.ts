/**
 * Every number the Suggestions use, in one place (docs/content/PERSONALIZATION_SPEC.md,
 * "Risks": thresholds are set from pilot data before release). Change them
 * here, with their tests, and say so in the pull request.
 */

import { QUIZ_SKILLS } from '../content/quizSkills';

/** The four skills every check question is tagged with: the content's own list. */
export const SKILLS = QUIZ_SKILLS;
export type Skill = (typeof SKILLS)[number];

/**
 * Bayesian knowledge tracing (Corbett and Anderson, 1995): for each skill,
 * the chance the learner has it, updated after every answer. Starting values
 * are cautious defaults from the knowledge-tracing literature, to be refitted
 * from pilot data that an organisation has agreed to.
 */
export const TRACING = {
  /** Chance the learner already had the skill before their first answer. */
  start: 0.35,
  /** Chance of learning it between one answer and the next. */
  learn: 0.12,
  /** Chance of a wrong answer although they have it (a slip). */
  slip: 0.1,
  /** Chance of a right answer without having it: a guess among the options. Every check question has 3. */
  guess: 1 / 3,
} as const;

/** Only the most recent answers per skill count, so a slow start, or someone else on the learner's tile, washes out. */
export const WINDOW = 8;
/** Fewer answers than this for a skill: no estimate and no suggestion. */
export const MIN_ANSWERS = 4;
/** Below this the skill is "getting there"; at or above STRONG, "strong". In between, "on track". */
export const GETTING_THERE_BELOW = 0.5;
export const STRONG_FROM = 0.85;

/** Reading level: look at the last 3 finished lessons read at one level, 2 choice questions each. */
export const READING_LESSONS = 3;
/** Reading Standard and right first time on this many or fewer of the 6: suggest Simpler (about what guessing gives). */
export const SIMPLER_AT_MOST = 2;
/** Reading Simpler and right first time on this many or more of the 6: offer Standard. */
export const STANDARD_AT_LEAST = 5;

/** After an answer ("Use it" or "No thanks"), the same suggestion waits until this many more lessons are finished. */
export const HOLD_LESSONS = 3;
