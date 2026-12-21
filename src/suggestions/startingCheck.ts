import type { StartingCheckFile, StartingCheckQuestion } from '../content';
import type { StartingCheckAttempt } from '../storage/types';
import { START_SIMPLER_AT_MOST } from './rules';
import { STARTING_CHECK_KEY } from './startingCheckKey';

/**
 * The optional starting check's questions (content/start/check.json; a full
 * copy in each translated language at content/<code>/start/check.json),
 * checked against their schema by ./startingCheck.test.ts. Imported only by
 * lazily loaded code (the check's page and the Suggestions), so nothing of it
 * reaches a first visit.
 */
const files = import.meta.glob<StartingCheckFile>(['../../content/start/check.json', '../../content/*/start/check.json'], {
  eager: true,
  import: 'default',
});

const ENGLISH = files['../../content/start/check.json']!;

/** The questions in a content language, or English (english: true) where there is no translation. */
export function startingCheckIn(code: string): { questions: readonly StartingCheckQuestion[]; english: boolean } {
  const translated = code === 'en' ? undefined : files[`../../content/${code}/start/check.json`];
  return translated ? { questions: translated.questions, english: false } : { questions: ENGLISH.questions, english: code !== 'en' };
}

/** How many questions of an attempt were answered with the right option. Never shown to the learner. */
export function startingCheckRight(attempt: StartingCheckAttempt): number {
  return STARTING_CHECK_KEY.filter((q) => attempt.answers[q.id] === q.correctIndex).length;
}

/** The reading level to suggest after a starting check: Simpler at START_SIMPLER_AT_MOST right or fewer, else none. */
export function startingReadingLevel(attempt: StartingCheckAttempt): 'simpler' | null {
  return startingCheckRight(attempt) <= START_SIMPLER_AT_MOST ? 'simpler' : null;
}
