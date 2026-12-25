/** The World History course and its locally served teaching materials. */
import courseJson from '../../../content/courses/world-history/course.json';
import { COURSE_SECTION_LOOKS } from '../kit/courseLooks';
import { createCourseContent, type LessonContent, type SectionLook } from '../../content/courseContent';
import type { AnyQuizFile, WorldHistoryCourseFile, WorldHistoryLesson, WorldHistorySectionId } from '../../content/schema';
import { translatedContents } from '../kit/translatedContent';

export const COURSE_ID = 'world-history';
/** The course map. */
export const COURSE_PATH = `/course/${COURSE_ID}`;
/** Every lesson on paper. */
export const COURSE_PRINT_PATH = `${COURSE_PATH}/print`;

const lessonModules = import.meta.glob<WorldHistoryLesson>('../../../content/courses/world-history/lessons/*.json', {
  eager: true,
  import: 'default',
});

/** Each section has its own review. */
const quizModules = import.meta.glob<AnyQuizFile>('../../../content/courses/world-history/quizzes/*.json', {
  eager: true,
  import: 'default',
});

/** Museum and archive photographs and original teaching diagrams. */
const pictureUrls = new Map(
  Object.entries(
    import.meta.glob<string>('../../../content/courses/world-history/visuals/*.{svg,jpg}', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => [path.replace(/^.*\/visuals\//, 'visuals/'), url]),
);

/** Each section's tint and icon (src/courses/kit/courseLooks.ts). */
export const SECTION_LOOKS: Readonly<Record<WorldHistorySectionId, SectionLook>> = COURSE_SECTION_LOOKS['world-history'];

const coursePath = (sectionId?: string) => (sectionId ? `${COURSE_PATH}#${sectionId}` : COURSE_PATH);

const options = {
  courseId: COURSE_ID,
  // Its section checks (no certificates).
  hasSectionChecks: true,
  sectionLook: (sectionId: string) => SECTION_LOOKS[sectionId as WorldHistorySectionId] ?? SECTION_LOOKS['first-communities'],
  // No Educators page for a preview course: a teacher guide goes back to the course map.
  coursePath,
};

export const worldHistory = createCourseContent(courseJson as unknown as WorldHistoryCourseFile, Object.values(lessonModules), {
  ...options,
  pictureUrls,
  quizzes: Object.values(quizModules),
});

/** The course in each translated language (content/courses/world-history/<code>/). */
const byLanguage = translatedContents(
  {
    course: courseJson as unknown as WorldHistoryCourseFile,
    lessons: lessonModules,
    quizzes: quizModules,
    pictureUrls,
    translations: import.meta.glob('../../../content/courses/world-history/*/{course.json,lessons/*.json,quizzes/*.json}', {
      eager: true,
      import: 'default',
    }),
    // The diagrams' words in each language; the photos are the same in every language.
    translatedPictures: import.meta.glob<string>('../../../content/courses/world-history/*/visuals/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  },
  ['id', 'ms', 'vi', 'th', 'km'],
  options,
);

/** The course in a language its lessons are translated into, or undefined (English). */
export const worldHistoryIn = (code: string): LessonContent | undefined => byLanguage.get(code);
