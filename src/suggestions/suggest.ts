import type { LessonProgress, ReadingLevel, SectionQuizRecord } from '../storage/types';
import { estimateSkill } from './knowledgeTracing';
import { observationsFrom, readingResultsFrom, type SkillContent } from './observations';
import { READING_LESSONS, SIMPLER_AT_MOST, SKILLS, STANDARD_AT_LEAST, type Skill } from './rules';
import type { ReadingResult, SkillEstimate, Suggestion } from './types';

/** Questions per lesson the reading-level thresholds are written for (two choice questions each). */
const PER_LESSON = 2;

/**
 * Suggest a reading level from the last READING_LESSONS finished lessons read
 * at the level the learner uses now (PERSONALIZATION_SPEC.md 3.1). The
 * thresholds are "of 6" and are scaled when a course's lessons ask fewer
 * questions. Null when there is too little to go on or nothing to suggest.
 */
export function readingSuggestion(results: readonly ReadingResult[], level: ReadingLevel): Suggestion | null {
  const recent = results
    .filter((r) => r.level === level)
    .sort((a, b) => (a.finishedAt < b.finishedAt ? 1 : -1))
    .slice(0, READING_LESSONS);
  if (recent.length < READING_LESSONS) return null;
  const answered = recent.reduce((sum, r) => sum + r.answered, 0);
  const right = recent.reduce((sum, r) => sum + r.rightFirstTime, 0);
  const full = READING_LESSONS * PER_LESSON;
  const lessonIds = recent.map((r) => r.lessonId).reverse();
  if (level === 'standard' && right / answered <= SIMPLER_AT_MOST / full) {
    return { kind: 'try-simpler', reason: { kind: 'reading-tricky', lessonIds } };
  }
  if (level === 'simpler' && right / answered >= STANDARD_AT_LEAST / full) {
    return { kind: 'try-standard', reason: { kind: 'reading-easy', lessonIds } };
  }
  return null;
}

/**
 * Lessons, in any course, that practise a skill and the learner hasn't
 * finished: the ones whose quick checks test it most, in course order.
 * This is what lets a skill missed in one course be practised in another.
 */
export function practiceFor(skill: Skill, content: SkillContent, finished: ReadonlySet<string>, limit = 3): string[] {
  const ranked: Array<{ lessonId: string; count: number; order: number }> = [];
  let order = 0;
  for (const [lessonId, skills] of content.lessonChecks) {
    order += 1;
    const count = skills.filter((s) => s === skill).length;
    if (count > 0 && !finished.has(lessonId)) ranked.push({ lessonId, count, order });
  }
  return ranked
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .slice(0, limit)
    .map((r) => r.lessonId);
}

export interface LearnerModel {
  estimates: SkillEstimate[];
  /** Most useful first; a page shows one at a time. */
  suggestions: Suggestion[];
}

/**
 * Everything the Suggestions know about one learner, worked out from their
 * saved work each time and never stored: delete the work and it is gone.
 */
export function learnerModel(input: {
  progress: readonly LessonProgress[];
  quizzes: readonly SectionQuizRecord[];
  content: SkillContent;
  readingLevel: ReadingLevel;
}): LearnerModel {
  const observations = observationsFrom(input.progress, input.quizzes, input.content);
  const estimates = SKILLS.map((skill) => estimateSkill(skill, observations));
  const finished = new Set(input.progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const suggestions: Suggestion[] = [];
  const reading = readingSuggestion(readingResultsFrom(input.progress), input.readingLevel);
  if (reading) suggestions.push(reading);
  for (const estimate of [...estimates].filter((e) => e.band === 'getting-there').sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0))) {
    suggestions.push({
      kind: 'look-again',
      skill: estimate.skill,
      lessonId: estimate.lastMissLessonId,
      practice: practiceFor(estimate.skill, input.content, finished),
      reason: { kind: 'skill-tricky', skill: estimate.skill, lessonId: estimate.lastMissLessonId },
    });
  }
  return { estimates, suggestions };
}
