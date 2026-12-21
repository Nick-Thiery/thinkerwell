import type { LessonProgress, ReadingLevel, SectionQuizRecord, StartingCheckAttempt } from '../storage/types';
import type { StartingCheckKeyEntry } from './startingCheckKey';
import { estimateSkill } from './knowledgeTracing';
import { observationsFrom, readingResultsFrom, type SkillContent } from './observations';
import { READING_LESSONS, SIMPLER_AT_MOST, SIMPLER_AT_MOST_WITH_WORDS, SKILLS, STANDARD_AT_LEAST, WORDS_MISSED, type Skill } from './rules';
import type { ReadingResult, SkillEstimate, Suggestion } from './types';

/** Questions per lesson the reading-level thresholds are written for (two choice questions each). */
const PER_LESSON = 2;

/**
 * Suggest a reading level from the last READING_LESSONS finished lessons read
 * at the level the learner uses now (PERSONALIZATION_SPEC.md 3.1). The
 * thresholds are "of 6" and are scaled when a course's lessons ask fewer
 * questions. `wordsMissed` is how many "My words" were last answered "Not
 * yet" (./words.ts, missedWords): with WORDS_MISSED or more, Simpler comes a
 * step sooner and Standard waits. Null when there is too little to go on or
 * nothing to suggest.
 */
export function readingSuggestion(results: readonly ReadingResult[], level: ReadingLevel, wordsMissed = 0): Suggestion | null {
  const recent = results
    .filter((r) => r.level === level)
    .sort((a, b) => (a.finishedAt < b.finishedAt ? 1 : -1))
    .slice(0, READING_LESSONS);
  if (recent.length < READING_LESSONS) return null;
  const answered = recent.reduce((sum, r) => sum + r.answered, 0);
  const right = recent.reduce((sum, r) => sum + r.rightFirstTime, 0);
  const full = READING_LESSONS * PER_LESSON;
  const lessonIds = recent.map((r) => r.lessonId).reverse();
  const words = wordsMissed >= WORDS_MISSED;
  if (level === 'standard' && right / answered <= (words ? SIMPLER_AT_MOST_WITH_WORDS : SIMPLER_AT_MOST) / full) {
    return { kind: 'try-simpler', reason: { kind: 'reading-tricky', lessonIds, ...(words && right / answered > SIMPLER_AT_MOST / full ? { words: true } : {}) } };
  }
  if (level === 'simpler' && !words && right / answered >= STANDARD_AT_LEAST / full) {
    return { kind: 'try-standard', reason: { kind: 'reading-easy', lessonIds } };
  }
  return null;
}

/**
 * Lessons that practise a skill, for "Worth another look": the ones whose
 * quick checks and section-check questions test it most, leaving out
 * finished ones. The list spans courses: the best lesson of each course
 * comes first, in rank order, and only then a second from the same course,
 * so a course whose checks are all tagged (Exploring Our World's) can't
 * crowd out the others. A lesson with no quick check (a course whose Read
 * teaches through the reading alone) still counts through its section
 * check's questions.
 */
export function practiceFor(skill: Skill, content: SkillContent, finished: ReadonlySet<string>, limit = 3): string[] {
  const fromSections = new Map<string, number>();
  for (const questions of content.sectionChecks.values()) {
    for (const q of questions) if (q.lessonId && q.skill === skill) fromSections.set(q.lessonId, (fromSections.get(q.lessonId) ?? 0) + 1);
  }
  const ranked: Array<{ lessonId: string; count: number; order: number }> = [];
  let order = 0;
  for (const [lessonId, skills] of content.lessonChecks) {
    order += 1;
    const count = skills.filter((s) => s === skill).length + (fromSections.get(lessonId) ?? 0);
    if (count > 0 && !finished.has(lessonId)) ranked.push({ lessonId, count, order });
  }
  ranked.sort((a, b) => b.count - a.count || a.order - b.order);
  const picked: string[] = [];
  const coursesSeen = new Set<number | undefined>();
  for (const r of ranked) {
    const course = content.lessonCourse?.get(r.lessonId);
    if (course === undefined || coursesSeen.has(course)) continue;
    coursesSeen.add(course);
    picked.push(r.lessonId);
  }
  for (const r of ranked) if (!picked.includes(r.lessonId)) picked.push(r.lessonId);
  return picked.slice(0, limit);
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
  /** The learner's starting check and its answer key (./startingCheckKey.ts), if they took one. */
  start?: { attempt: StartingCheckAttempt; key: readonly StartingCheckKeyEntry[] };
}): LearnerModel {
  const observations = observationsFrom(input.progress, input.quizzes, input.content, input.start);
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
