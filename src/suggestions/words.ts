import type { LessonProgress, WordReview } from '../storage/types';
import { WORD_FIRST_AFTER_DAYS, WORD_INTERVAL_DAYS, WORDS_PER_SITTING } from './rules';

const DAY = 86_400_000;

/** A glossary word to review: which lesson, its index in read.glossary, and its key in Learner.words. */
export interface WordToReview {
  key: string;
  lessonId: string;
  index: number;
}

export function wordKey(lessonId: string, index: number): string {
  return `${lessonId}:${index}`;
}

/**
 * The words due now, most overdue first, at most WORDS_PER_SITTING: every
 * word the learner opened, from a day after the lesson (for one never
 * reviewed) or when its review says. `known` says whether the word still
 * exists in the content on screen (a removed one is skipped).
 */
export function dueWords(
  progress: readonly LessonProgress[],
  words: Readonly<Record<string, WordReview>> | undefined,
  now: Date,
  known: (lessonId: string, index: number) => boolean,
  limit: number = WORDS_PER_SITTING,
): WordToReview[] {
  const due: Array<WordToReview & { at: number }> = [];
  for (const record of progress) {
    for (const index of record.wordsOpened ?? []) {
      if (!known(record.lessonId, index)) continue;
      const key = wordKey(record.lessonId, index);
      const review = words?.[key];
      const at = review ? Date.parse(review.due) : Date.parse(record.updatedAt) + WORD_FIRST_AFTER_DAYS * DAY;
      if (at <= now.getTime()) due.push({ key, lessonId: record.lessonId, index, at });
    }
  }
  return due
    .sort((a, b) => a.at - b.at || a.key.localeCompare(b.key))
    .slice(0, limit)
    .map(({ key, lessonId, index }) => ({ key, lessonId, index }));
}

/** A word's review after "I knew it" (up a box, further away) or "Not yet" (box 1, tomorrow). */
export function afterReview(previous: WordReview | undefined, knew: boolean, now: Date): WordReview {
  // A word never reviewed is in box 1, so a first "I knew it" moves it up, and box 1 always means "Not yet" last time.
  const box = knew ? Math.min((previous?.box ?? 1) + 1, WORD_INTERVAL_DAYS.length) : 1;
  return { box, due: new Date(now.getTime() + WORD_INTERVAL_DAYS[box - 1]! * DAY).toISOString() };
}

/** How many words the learner said "Not yet" to the last time they came back (the reading suggestion reads it). */
export function missedWords(words: Readonly<Record<string, WordReview>> | undefined): number {
  return Object.values(words ?? {}).filter((review) => review.box === 1).length;
}
