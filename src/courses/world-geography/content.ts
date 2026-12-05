/**
 * World Geography: People and Places' content (content/courses/world-geography/),
 * checked at build time like Our World's (vite.config.ts, checkContent; zod
 * never reaches the browser). Only this course's chunk imports it, so its
 * lessons and pictures load only when someone opens the course.
 */
import courseJson from '../../../content/courses/world-geography/course.json';
import { COURSE_SECTION_LOOKS } from '../kit/courseLooks';
import { createCourseContent, type LessonContent, type SectionLook } from '../../content/courseContent';
import type { AnyQuizFile, WorldGeographyCourseFile, WorldGeographyLesson, WorldGeographySectionId } from '../../content/schema';
import { translatedContents } from '../kit/translatedContent';

export const COURSE_ID = 'world-geography';
/** The course map. */
export const COURSE_PATH = `/course/${COURSE_ID}`;
/** Every lesson on paper. */
export const COURSE_PRINT_PATH = `${COURSE_PATH}/print`;

const lessonModules = import.meta.glob<WorldGeographyLesson>('../../../content/courses/world-geography/lessons/*.json', {
  eager: true,
  import: 'default',
});

/**
 * Section checks (content/courses/world-geography/quizzes/): none yet. The
 * handoff asks for no extra quizzes; a check added here would show on the map.
 */
const quizModules = import.meta.glob<AnyQuizFile>('../../../content/courses/world-geography/quizzes/*.json', {
  eager: true,
  import: 'default',
});

/**
 * Each lesson's two pictures: real photos, maps and satellite images (JPEGs,
 * resized and served from this site, never fetched from another server) and
 * original diagrams (SVGs).
 */
const pictureUrls = new Map(
  Object.entries(
    import.meta.glob<string>('../../../content/courses/world-geography/visuals/*.{svg,jpg}', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => [path.replace(/^.*\/visuals\//, 'visuals/'), url]),
);

/** Each section's tint and icon (src/courses/kit/courseLooks.ts). */
export const SECTION_LOOKS: Readonly<Record<WorldGeographySectionId, SectionLook>> = COURSE_SECTION_LOOKS['world-geography'];

const coursePath = (sectionId?: string) => (sectionId ? `${COURSE_PATH}#${sectionId}` : COURSE_PATH);

const options = {
  courseId: COURSE_ID,
  // No section checks yet (the handoff asks for no extra quizzes) and no certificates.
  hasSectionChecks: false,
  sectionLook: (sectionId: string) => SECTION_LOOKS[sectionId as WorldGeographySectionId] ?? SECTION_LOOKS['explaining-places'],
  // No Educators page for a preview course: a teacher guide goes back to the course map.
  coursePath,
};

export const worldGeography = createCourseContent(courseJson as unknown as WorldGeographyCourseFile, Object.values(lessonModules), {
  ...options,
  pictureUrls,
  quizzes: Object.values(quizModules),
});

/** The course in each translated language (content/courses/world-geography/<code>/). */
const byLanguage = translatedContents(
  {
    course: courseJson as unknown as WorldGeographyCourseFile,
    lessons: lessonModules,
    quizzes: quizModules,
    pictureUrls,
    translations: import.meta.glob('../../../content/courses/world-geography/*/{course.json,lessons/*.json,quizzes/*.json}', {
      eager: true,
      import: 'default',
    }),
    // The diagrams' words in each language; the photos are the same in every language.
    translatedPictures: import.meta.glob<string>('../../../content/courses/world-geography/*/visuals/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  },
  ['id', 'ms', 'vi', 'th'],
  options,
);

/** The course in a language its lessons are translated into, or undefined (English). */
export const worldGeographyIn = (code: string): LessonContent | undefined => byLanguage.get(code);
