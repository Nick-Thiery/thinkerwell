import english from '../../content/start/check.json';
import type { QuizSkill } from '../content/schema';

/**
 * What the Suggestions need from each starting-check question: its id, skill
 * and the index of its right option, which are the same in every language
 * (./startingCheck.test.ts checks that). From the English file only, so the
 * pages that use the model don't carry every language's questions.
 */
export interface StartingCheckKeyEntry {
  id: string;
  skill: QuizSkill;
  correctIndex: number;
}

export const STARTING_CHECK_KEY: readonly StartingCheckKeyEntry[] = english.questions.map((q) => ({
  id: q.id,
  skill: q.skill as QuizSkill,
  correctIndex: q.options.findIndex((o) => o.correct),
}));
