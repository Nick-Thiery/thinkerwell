/**
 * Every number the Suggestions use, in one place (docs/content/PERSONALIZATION_SPEC.md,
 * "Risks": thresholds are set from pilot data before release). Change them
 * here, with their tests, and say so in the pull request.
 */

import { QUIZ_SKILLS } from '../content/quizSkills.ts';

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
/**
 * Words from "My words" the learner said "Not yet" to last time (in box 1
 * after a review). With at least this many, Simpler is suggested a step
 * sooner (at SIMPLER_AT_MOST_WITH_WORDS of the 6), and Standard is not
 * offered until they come up a box.
 */
export const WORDS_MISSED = 3;
export const SIMPLER_AT_MOST_WITH_WORDS = 3;

/** After an answer ("Use it" or "No thanks"), the same suggestion waits until this many more lessons are finished. */
export const HOLD_LESSONS = 3;

/**
 * "My words" (spaced repetition, Leitner boxes): a word first comes back a
 * day after the lesson where it was opened; each "I knew it" moves it up a
 * box and further away (a word never reviewed counts as box 1), "Not yet"
 * back to box 1 and tomorrow. Box 5 means
 * known: it doesn't come back for a long while.
 */
export const WORD_FIRST_AFTER_DAYS = 1;
/** Days until the next review after reaching box 1, 2, 3, 4 and 5. */
export const WORD_INTERVAL_DAYS = [1, 3, 7, 16, 60] as const;
/** Words shown at one sitting, at most. */
export const WORDS_PER_SITTING = 5;

/**
 * The optional starting check (8 questions, 2 per skill): right on this many
 * or fewer, the end of the check suggests Simpler reading to begin with
 * (about what guessing gives, 8 x 1/3). Its answers also count for the
 * skills, like a section check's.
 */
export const START_SIMPLER_AT_MOST = 3;

