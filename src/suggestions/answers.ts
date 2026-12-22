import type { Learner, SuggestionResponse } from '../storage/types';
import { HOLD_LESSONS } from './rules';

/** The key a learner's answer is saved under, one per suggestion and direction. */
export type SuggestionKey = 'reading:simpler' | 'reading:standard' | `look:${string}` | 'start';

/** True while a suggestion the learner answered waits: until HOLD_LESSONS more lessons are finished. */
export function isWaiting(learner: Pick<Learner, 'suggestions'>, key: SuggestionKey, lessonsDone: number): boolean {
  const answer = learner.suggestions?.[key];
  return !!answer && lessonsDone < answer.lessonsDone + HOLD_LESSONS;
}

/** The learner's answers with this one added (to save with updateLearner). */
export function withAnswer(
  learner: Pick<Learner, 'suggestions'>,
  key: SuggestionKey,
  response: SuggestionResponse['response'],
  lessonsDone: number,
  now: Date,
): Record<string, SuggestionResponse> {
  return { ...(learner.suggestions ?? {}), [key]: { response, at: now.toISOString(), lessonsDone } };
}
