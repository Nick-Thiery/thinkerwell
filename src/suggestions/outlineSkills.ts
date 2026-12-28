import { outlineQuestionId } from '../content/outlineQuestionId';
import type { CourseOutline } from '../content/outlineTypes';
import type { LessonLike, QuizLike } from './observations';
import type { Skill } from './rules';

const BY_LETTER: Readonly<Record<string, Skill>> = { v: 'vocabulary', u: 'understand', e: 'evidence', a: 'apply' };

/** A course's lessons and section checks as the Suggestions read them, from its build-time outline's short form (outlineTypes.ts). */
export function skillsFromOutline(outline: CourseOutline): { lessons: LessonLike[]; quizzes: QuizLike[] } {
  const lessons: LessonLike[] = outline.lessons.map((l) => ({
    id: l.id,
    number: l.number,
    read: { checks: [...l.checkSkills].map((c) => (BY_LETTER[c] ? { type: 'choice', skill: BY_LETTER[c] } : { type: 'think' })) },
  }));
  const quizzes: QuizLike[] = outline.sections
    .filter((s) => s.checkSkills !== '')
    .map((s) => ({
      section: s.id,
      questions: s.checkSkills.split(' ').flatMap((word, i) => {
        const match = /^([vuea])(\d)\.(\d+)$/.exec(word);
        if (!match) return [];
        const correct = Number(match[2]);
        return [
          {
            id: outlineQuestionId(s.id, i),
            lesson: Number(match[3]),
            skill: BY_LETTER[match[1]!]!,
            options: [0, 1, 2].map((o) => ({ correct: o === correct })),
          },
        ];
      }),
    }));
  return { lessons, quizzes };
}
