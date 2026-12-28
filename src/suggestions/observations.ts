import type { LessonProgress, SectionQuizRecord, StartingCheckAttempt } from '../storage/types';
import type { Skill } from './rules';
import type { StartingCheckKeyEntry } from './startingCheckKey';
import type { Observation, ReadingResult } from './types';

/**
 * Which skill each check question tests, from the content on screen, for
 * every course. Untagged quick-check questions (Our World's, until the
 * content team tags them) and think questions are left out.
 */
export interface SkillContent {
  /** Per lesson id, in course order: the skill of each quick-check question by index (undefined: untagged or a think question). */
  lessonChecks: ReadonlyMap<string, ReadonlyArray<Skill | undefined>>;
  /** Per section id: its questions, with the lesson each is about and the index of the right option. */
  sectionChecks: ReadonlyMap<string, ReadonlyArray<{ id: string; skill: Skill; lessonId: string | null; correctIndex: number }>>;
  /** Per lesson id: which course it is in (its place in the list given to skillContentFrom), so practice can span courses. */
  lessonCourse?: ReadonlyMap<string, number>;
}

/** The parts of a lesson and a section check this needs; the content types fit them. */
export interface LessonLike {
  id: string;
  number: number;
  read: { checks?: ReadonlyArray<{ type: string; skill?: Skill }> } | null;
}
export interface QuizLike {
  section: string;
  questions: ReadonlyArray<{ id: string; lesson: number; skill: Skill; options: ReadonlyArray<{ correct: boolean }> }>;
}

/** Builds SkillContent from each course's lessons and section checks (lesson numbers are per course). */
export function skillContentFrom(courses: ReadonlyArray<{ lessons: readonly LessonLike[]; quizzes: readonly QuizLike[] }>): SkillContent {
  const lessonChecks = new Map<string, Array<Skill | undefined>>();
  const sectionChecks = new Map<string, Array<{ id: string; skill: Skill; lessonId: string | null; correctIndex: number }>>();
  const lessonCourse = new Map<string, number>();
  for (const [place, course] of courses.entries()) {
    const byNumber = new Map(course.lessons.map((lesson) => [lesson.number, lesson.id]));
    for (const lesson of course.lessons) {
      lessonCourse.set(lesson.id, place);
      lessonChecks.set(
        lesson.id,
        (lesson.read?.checks ?? []).map((check) => (check.type === 'choice' ? check.skill : undefined)),
      );
    }
    for (const quiz of course.quizzes) {
      sectionChecks.set(
        quiz.section,
        quiz.questions.map((q) => ({
          id: q.id,
          skill: q.skill,
          lessonId: byNumber.get(q.lesson) ?? null,
          correctIndex: q.options.findIndex((o) => o.correct),
        })),
      );
    }
  }
  return { lessonChecks, sectionChecks, lessonCourse };
}

/** When a lesson's answers were saved, as near as the record says. */
function lessonTime(progress: LessonProgress): string {
  return progress.completedAt ?? progress.updatedAt;
}

/**
 * True for a question that was right the first time, but with a hint open
 * ("Give me a hint", ./QuestionHints.tsx). It is left out of everything
 * below: it doesn't show the learner has the skill on their own, and asking
 * for help is never counted against them.
 */
function rightWithHint(record: LessonProgress, index: number): boolean {
  const answer = record.checkAnswers[index];
  return answer?.type === 'choice' && answer.correct && answer.tries === 1 && (record.hintsOpened?.[index] ?? 0) > 0;
}

/**
 * Every answer that tests a skill: quick checks (right the first time, or
 * not) and each section check's latest attempt. Answers to questions that no
 * longer exist are ignored, as the work file does for removed lessons.
 */
export function observationsFrom(
  progress: readonly LessonProgress[],
  quizzes: readonly SectionQuizRecord[],
  content: SkillContent,
  /** The starting check's latest attempt and its answer key (./startingCheckKey.ts), when there is one. */
  start?: { attempt: StartingCheckAttempt; key: readonly StartingCheckKeyEntry[] },
): Observation[] {
  const out: Observation[] = [];
  for (const record of progress) {
    const skills = content.lessonChecks.get(record.lessonId);
    if (!skills) continue;
    for (const [key, answer] of Object.entries(record.checkAnswers)) {
      const index = Number(key);
      const skill = skills[index];
      if (!skill || answer.type !== 'choice' || rightWithHint(record, index)) continue;
      out.push({
        skill,
        correct: answer.correct && answer.tries === 1,
        source: 'quick-check',
        lessonId: record.lessonId,
        at: lessonTime(record),
        order: index,
      });
    }
  }
  for (const record of quizzes) {
    const questions = content.sectionChecks.get(record.sectionId);
    // A revised section may reuse positional IDs for different questions.
    // Keep the original result, but do not score it against a different length of check.
    if (!questions || record.latest.total !== questions.length) continue;
    questions.forEach((q, index) => {
      const chosen = record.latest.answers[q.id];
      if (chosen === undefined) return;
      out.push({
        skill: q.skill,
        correct: chosen === q.correctIndex,
        source: 'section-check',
        lessonId: q.lessonId,
        at: record.latest.finishedAt,
        order: index,
      });
    });
  }
  // The starting check counts like a section check: its latest attempt, about no lesson.
  start?.key.forEach((q, index) => {
    const chosen = start.attempt.answers[q.id];
    if (chosen === undefined) return;
    out.push({ skill: q.skill, correct: chosen === q.correctIndex, source: 'starting-check', lessonId: null, at: start.attempt.finishedAt, order: index });
  });
  return out;
}

/**
 * Each finished lesson's quick-check result at the reading level it was read
 * at. Lessons without a saved level (finished before it was saved) are left
 * out: the level is "not known".
 */
export function readingResultsFrom(progress: readonly LessonProgress[]): ReadingResult[] {
  const out: ReadingResult[] = [];
  for (const record of progress) {
    if (!record.completedAt || !record.readLevel) continue;
    const choices = Object.entries(record.checkAnswers).flatMap(([key, a]) => (a.type === 'choice' && !rightWithHint(record, Number(key)) ? [a] : []));
    if (choices.length === 0) continue;
    out.push({
      lessonId: record.lessonId,
      level: record.readLevel,
      finishedAt: record.completedAt,
      answered: choices.length,
      rightFirstTime: choices.filter((a) => a.correct && a.tries === 1).length,
    });
  }
  return out;
}
