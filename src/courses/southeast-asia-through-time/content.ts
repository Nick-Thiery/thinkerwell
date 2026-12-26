/**
 * Southeast Asian History's content
 * (content/courses/southeast-asia-through-time/), checked at build time like
 * Our World's (vite.config.ts, checkContent; zod never reaches the browser).
 * Course assets load when the course opens or a learner saves it offline.
 */
import courseJson from '../../../content/courses/southeast-asia-through-time/course.json';
import { COURSE_SECTION_LOOKS } from '../kit/courseLooks';
import { createCourseContent, type LessonContent, type SectionLook } from '../../content/courseContent';
import type { AnyQuizFile, SoutheastAsiaCourseFile, SoutheastAsiaLesson, SoutheastAsiaSectionId } from '../../content/schema';
import { translatedContents } from '../kit/translatedContent';

export const COURSE_ID = 'southeast-asia-through-time';
/** The course map. */
export const COURSE_PATH = `/course/${COURSE_ID}`;
/** Every lesson on paper. */
export const COURSE_PRINT_PATH = `${COURSE_PATH}/print`;

const lessonModules = import.meta.glob<SoutheastAsiaLesson>('../../../content/courses/southeast-asia-through-time/lessons/*.json', {
  eager: true,
  import: 'default',
});

/** Section checks, one for each group of five lessons. */
const quizModules = import.meta.glob<AnyQuizFile>('../../../content/courses/southeast-asia-through-time/quizzes/*.json', {
  eager: true,
  import: 'default',
});

/** Local diagrams and credited photographs, including the original paired sources. */
const pictureUrls = new Map(
  Object.entries(
    import.meta.glob<string>('../../../content/courses/southeast-asia-through-time/visuals/*.{svg,jpg}', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => [path.replace(/^.*\/visuals\//, 'visuals/'), url]),
);

/** Section colours and icons follow the shared course palette. */
export const SECTION_LOOKS: Readonly<Record<SoutheastAsiaSectionId, SectionLook>> = COURSE_SECTION_LOOKS['southeast-asia-through-time'];

const coursePath = (sectionId?: string) => (sectionId ? `${COURSE_PATH}#${sectionId}` : COURSE_PATH);

const options = {
  courseId: COURSE_ID,
  // Its section checks (no certificates yet).
  hasSectionChecks: true,
  sectionLook: (sectionId: string) => SECTION_LOOKS[sectionId as SoutheastAsiaSectionId] ?? SECTION_LOOKS['evidence-and-connections'],
  // No Educators page for a preview course: a teacher guide goes back to the course map.
  coursePath,
};

export const southeastAsia = createCourseContent(courseJson as unknown as SoutheastAsiaCourseFile, Object.values(lessonModules), {
  ...options,
  pictureUrls,
  quizzes: Object.values(quizModules),
});

/**
 * The course in five languages (content/courses/southeast-asia-through-time/<code>/:
 * every lesson, check and diagram, drafted by AI and flagged for native-speaker
 * review, as Our World's are).
 */
const byLanguage = translatedContents(
  {
    course: courseJson as unknown as SoutheastAsiaCourseFile,
    lessons: lessonModules,
    quizzes: quizModules,
    pictureUrls,
    translations: import.meta.glob('../../../content/courses/southeast-asia-through-time/*/{course.json,lessons/*.json,quizzes/*.json}', {
      eager: true,
      import: 'default',
    }),
    translatedPictures: import.meta.glob<string>('../../../content/courses/southeast-asia-through-time/*/visuals/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  },
  ['id', 'ms', 'vi', 'th', 'km'],
  options,
);

/** The course in a language its lessons are translated into, or undefined (English). */
export const southeastAsiaIn = (code: string): LessonContent | undefined => byLanguage.get(code);
