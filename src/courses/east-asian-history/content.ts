/** The East Asian History course and its locally served teaching materials. */
import courseJson from '../../../content/courses/east-asian-history/course.json';
import { COURSE_SECTION_LOOKS } from '../kit/courseLooks';
import { createCourseContent, type LessonContent, type SectionLook } from '../../content/courseContent';
import type { AnyQuizFile, EastAsianHistoryCourseFile, EastAsianHistoryLesson, EastAsianHistorySectionId } from '../../content/schema';
import { translatedContents } from '../kit/translatedContent';

export const COURSE_ID = 'east-asian-history';
/** The course map. */
export const COURSE_PATH = `/course/${COURSE_ID}`;
/** Every lesson on paper. */
export const COURSE_PRINT_PATH = `${COURSE_PATH}/print`;

const lessonModules = import.meta.glob<EastAsianHistoryLesson>('../../../content/courses/east-asian-history/lessons/*.json', {
  eager: true,
  import: 'default',
});

/** Each section has its own review. */
const quizModules = import.meta.glob<AnyQuizFile>('../../../content/courses/east-asian-history/quizzes/*.json', {
  eager: true,
  import: 'default',
});

/** Original maps and diagrams, museum objects and archival images. */
const pictureUrls = new Map(
  Object.entries(
    import.meta.glob<string>('../../../content/courses/east-asian-history/visuals/*.{svg,jpg}', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => [path.replace(/^.*\/visuals\//, 'visuals/'), url]),
);

/** Each section's tint and icon (src/courses/kit/courseLooks.ts). */
export const SECTION_LOOKS: Readonly<Record<EastAsianHistorySectionId, SectionLook>> = COURSE_SECTION_LOOKS['east-asian-history'];

const coursePath = (sectionId?: string) => (sectionId ? `${COURSE_PATH}#${sectionId}` : COURSE_PATH);

const options = {
  courseId: COURSE_ID,
  // Its section checks (no certificates).
  hasSectionChecks: true,
  sectionLook: (sectionId: string) => SECTION_LOOKS[sectionId as EastAsianHistorySectionId] ?? SECTION_LOOKS['early-east-asia'],
  // No Educators page for a preview course: a teacher guide goes back to the course map.
  coursePath,
};

export const eastAsianHistory = createCourseContent(courseJson as unknown as EastAsianHistoryCourseFile, Object.values(lessonModules), {
  ...options,
  pictureUrls,
  quizzes: Object.values(quizModules),
});

/** The course in each translated language (content/courses/east-asian-history/<code>/). */
const byLanguage = translatedContents(
  {
    course: courseJson as unknown as EastAsianHistoryCourseFile,
    lessons: lessonModules,
    quizzes: quizModules,
    pictureUrls,
    translations: import.meta.glob('../../../content/courses/east-asian-history/*/{course.json,lessons/*.json,quizzes/*.json}', {
      eager: true,
      import: 'default',
    }),
    // Each language has its own diagram labels.
    translatedPictures: import.meta.glob<string>('../../../content/courses/east-asian-history/*/visuals/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  },
  ['id', 'ms', 'vi', 'th', 'km'],
  options,
);

/** The course in a language its lessons are translated into, or undefined (English). */
export const eastAsianHistoryIn = (code: string): LessonContent | undefined => byLanguage.get(code);
