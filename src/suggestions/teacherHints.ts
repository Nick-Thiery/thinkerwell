import { STARTING_CHECK_KEY } from './startingCheckKey';
import type { LearnerWork } from '../storage';
import type { ReadingLevel } from '../storage/types';
import type { SkillContent } from './observations';
import type { Skill } from './rules';
import { learnerModel } from './suggest';

/** A hint for a teacher about one learner (PERSONALIZATION_SPEC.md 3.3): never a number, a band or a comparison. */
export type TeacherHint =
  | { kind: 'simpler'; lessonIds: string[] }
  | { kind: 'standard'; lessonIds: string[] }
  | { kind: 'skill'; skill: Skill; lessonId: string | null };

/** At most two hints for one learner: their reading level first, then the trickiest skill. Worked out from their saved work, nothing stored. */
export function teacherHints(work: LearnerWork, content: SkillContent, deviceLevel: ReadingLevel): TeacherHint[] {
  const model = learnerModel({
    progress: work.progress,
    quizzes: work.quizAttempts,
    content,
    readingLevel: work.learner.readingLevel ?? deviceLevel,
    start: work.learner.startingCheck ? { attempt: work.learner.startingCheck.latest, key: STARTING_CHECK_KEY } : undefined,
  });
  const hints: TeacherHint[] = [];
  for (const s of model.suggestions) {
    if (s.kind === 'try-simpler' && s.reason.kind === 'reading-tricky') hints.push({ kind: 'simpler', lessonIds: s.reason.lessonIds });
    if (s.kind === 'try-standard' && s.reason.kind === 'reading-easy') hints.push({ kind: 'standard', lessonIds: s.reason.lessonIds });
    if (s.kind === 'look-again' && !hints.some((h) => h.kind === 'skill')) hints.push({ kind: 'skill', skill: s.skill, lessonId: s.lessonId });
  }
  return hints.slice(0, 2);
}
