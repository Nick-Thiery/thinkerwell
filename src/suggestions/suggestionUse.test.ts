import { describe, expect, it } from 'vitest';
import { anyUse, suggestionUse } from './suggestionUse';

describe('how suggestions are used on a device', () => {
  const at = '2026-12-10T00:00:00.000Z';
  it('counts over everyone together: starting checks, answers to suggestions and words practised', () => {
    const use = suggestionUse([
      {
        startingCheck: { first: { answers: {}, finishedAt: at }, latest: { answers: {}, finishedAt: at }, attempts: 2 },
        suggestions: { 'reading:simpler': { response: 'took', at, lessonsDone: 3 }, start: { response: 'no-thanks', at, lessonsDone: 0 } },
        words: { 'a:0': { box: 1, due: at }, 'a:1': { box: 3, due: at } },
      },
      { suggestions: { 'look:apply': { response: 'took', at, lessonsDone: 5 } } },
      {},
    ], [{ hintsOpened: { 0: 2, 1: 1 } }, {}]);
    expect(use).toEqual({ startingChecks: 1, taken: 2, declined: 1, wordsPractised: 2, hintsOpened: 3 });
    expect(anyUse(use)).toBe(true);
  });

  it('is empty for learners who used none', () => {
    expect(anyUse(suggestionUse([{}, {}]))).toBe(false);
  });
});
