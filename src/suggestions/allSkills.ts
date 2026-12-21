import { useMemo } from 'react';
import { getLessons, getQuizzes } from '../content';
import { COURSES, DEFAULT_COURSE_ID } from '../content/courses';
import { useCourseOutlines } from '../content/outline';
import type { CourseOutlines } from '../content/outlineTypes';
import { skillContentFrom, type SkillContent } from './observations';
import { skillsFromOutline } from './outlineSkills';

/** Every course's skills: Our World's from its lessons and checks, the others' from the build-time outline. Only for lazily loaded code (it imports the lessons). */
export function allSkills(outlines: CourseOutlines): SkillContent {
  const others = COURSES.filter((c) => c.id !== DEFAULT_COURSE_ID && outlines[c.id]).map((c) => skillsFromOutline(outlines[c.id]!));
  return skillContentFrom([{ lessons: getLessons(), quizzes: getQuizzes() }, ...others]);
}

/** allSkills() once the outline has loaded (null until then), and the outline itself. */
export function useAllSkills(enabled = true): { content: SkillContent | null; outlines: CourseOutlines | null } {
  const { outlines } = useCourseOutlines(enabled);
  const content = useMemo(() => (outlines ? allSkills(outlines) : null), [outlines]);
  return { content, outlines };
}
