import type { Learner, LessonProgress } from '../storage/types';

/**
 * How the Suggestions are used on this device, for the class page: counts
 * over every learner together, never per learner and never about how well
 * anyone is doing. Worked out from the learners' records each time; nothing
 * is stored or sent.
 */
export interface SuggestionUse {
  /** Learners who finished the starting check at least once. */
  startingChecks: number;
  /** Answers "Use it" to a suggestion (the reading level, Worth another look). */
  taken: number;
  /** Answers "No thanks", and "Skip for now" on the starting check's offer. */
  declined: number;
  /** Words in learners' My words that have come back for review at least once. */
  wordsPractised: number;
  /** Steps of "Give me a hint" opened. */
  hintsOpened: number;
}

export function suggestionUse(
  learners: readonly Pick<Learner, 'suggestions' | 'words' | 'startingCheck'>[],
  progress: readonly Pick<LessonProgress, 'hintsOpened'>[] = [],
): SuggestionUse {
  const use: SuggestionUse = { startingChecks: 0, taken: 0, declined: 0, wordsPractised: 0, hintsOpened: 0 };
  for (const learner of learners) {
    if (learner.startingCheck) use.startingChecks++;
    for (const answer of Object.values(learner.suggestions ?? {})) {
      if (answer.response === 'took') use.taken++;
      else use.declined++;
    }
    use.wordsPractised += Object.keys(learner.words ?? {}).length;
  }
  for (const record of progress) for (const steps of Object.values(record.hintsOpened ?? {})) use.hintsOpened += steps;
  return use;
}

/** True when there is anything to count. */
export function anyUse(use: SuggestionUse): boolean {
  return use.startingChecks + use.taken + use.declined + use.wordsPractised + use.hintsOpened > 0;
}
