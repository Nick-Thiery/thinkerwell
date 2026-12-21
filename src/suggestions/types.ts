import type { ReadingLevel } from '../storage/types';
import type { Skill } from './rules';

/**
 * What the Suggestions read, as plain data: built from a learner's saved
 * progress and the content on screen (observations.ts), never stored.
 */

/** One answer to a check question that tests a skill. */
export interface Observation {
  skill: Skill;
  /** Right the first time it was answered (a quick check can be retried; a section check's latest attempt counts). */
  correct: boolean;
  /** Where it came from: a lesson's quick check or a section check. */
  source: 'quick-check' | 'section-check' | 'starting-check';
  /** The lesson the question is about, when known. */
  lessonId: string | null;
  /** When it was answered, as near as saved data says (ISO). */
  at: string;
  /** Orders answers saved at the same moment. */
  order: number;
}

export type Band = 'not-enough' | 'getting-there' | 'on-track' | 'strong';

/** The model's view of one skill. Never shown as a number, a band name or a comparison. */
export interface SkillEstimate {
  skill: Skill;
  /** Answers counted (at most WINDOW). */
  answers: number;
  /** Chance the learner has the skill, from knowledge tracing; null with too few answers. */
  mastery: number | null;
  band: Band;
  /** The most recent finished lesson where a question on this skill was missed, if any. */
  lastMissLessonId: string | null;
}

/** A finished lesson's quick-check result at the reading level it was read at. */
export interface ReadingResult {
  lessonId: string;
  level: ReadingLevel;
  finishedAt: string;
  /** Choice questions answered, and how many right first time. */
  answered: number;
  rightFirstTime: number;
}

/** Why a suggestion is made, as data; one message per kind turns it into words. */
export type SuggestionReason =
  | { kind: 'reading-tricky'; lessonIds: string[]; /** True when missed words, not the quick checks alone, made the suggestion. */ words?: true }
  | { kind: 'reading-easy'; lessonIds: string[] }
  | { kind: 'skill-tricky'; skill: Skill; lessonId: string | null };

export type Suggestion =
  | { kind: 'try-simpler'; reason: SuggestionReason }
  | { kind: 'try-standard'; reason: SuggestionReason }
  | {
      kind: 'look-again';
      skill: Skill;
      /** The finished lesson to look at again: where a question on this skill was most recently missed. */
      lessonId: string | null;
      /** Unfinished lessons, in any course, that practise the skill. */
      practice: string[];
      reason: SuggestionReason;
    };
