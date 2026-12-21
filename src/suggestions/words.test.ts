import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../storage';
import type { LessonProgress } from '../storage/types';
import { WORD_INTERVAL_DAYS } from './rules';
import { afterReview, dueWords, missedWords, wordKey } from './words';

const now = new Date('2026-12-21T08:00:00.000Z');
const DAY = 86_400_000;
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();

function opened(lessonId: string, words: number[], updatedDaysAgo: number): LessonProgress {
  return { ...emptyProgress('l', lessonId), updatedAt: ago(updatedDaysAgo), wordsOpened: words };
}

const everyWord = () => true;

describe('My words: spaced review', () => {
  it('brings a word back a day after the lesson, never sooner', () => {
    expect(dueWords([opened('a', [0, 2], 0.5)], undefined, now, everyWord)).toEqual([]);
    expect(dueWords([opened('a', [0, 2], 2)], undefined, now, everyWord).map((w) => w.key)).toEqual([wordKey('a', 0), wordKey('a', 2)]);
  });

  it('follows each review: "I knew it" moves it up a box and further away, "Not yet" back to box 1 and tomorrow', () => {
    // A word never reviewed is in box 1: a first "I knew it" moves it to box 2.
    let review = afterReview(undefined, true, now);
    expect(review).toEqual({ box: 2, due: new Date(now.getTime() + WORD_INTERVAL_DAYS[1] * DAY).toISOString() });
    review = afterReview(review, true, now);
    expect(review.box).toBe(3);
    expect(Date.parse(review.due) - now.getTime()).toBe(WORD_INTERVAL_DAYS[2] * DAY);
    expect(afterReview(undefined, false, now).box).toBe(1);
    expect(afterReview(review, false, now)).toEqual({ box: 1, due: new Date(now.getTime() + DAY).toISOString() });
    let top = review;
    for (let i = 0; i < 10; i++) top = afterReview(top, true, now);
    expect(top.box).toBe(WORD_INTERVAL_DAYS.length);
  });

  it('shows the most overdue first, at most five, and skips words not reviewed yet due, or no longer in the lesson', () => {
    const words = {
      [wordKey('a', 0)]: { box: 2, due: ago(5) },
      [wordKey('a', 1)]: { box: 3, due: new Date(now.getTime() + DAY).toISOString() },
    };
    const progress = [opened('a', [0, 1, 2], 3), opened('b', [0, 1, 2, 3, 4], 2)];
    const due = dueWords(progress, words, now, (lessonId, i) => !(lessonId === 'b' && i === 4));
    expect(due.map((w) => w.key)).toEqual(['a:0', 'a:2', 'b:0', 'b:1', 'b:2']);
  });

  it('counts the words last answered "Not yet" (box 1 after a review)', () => {
    expect(missedWords(undefined)).toBe(0);
    const later = new Date(now.getTime() + DAY).toISOString();
    expect(missedWords({ a: { box: 1, due: later }, b: { box: 2, due: later }, c: { box: 1, due: later } })).toBe(2);
  });
});
