/**
 * The courses Thinkerwell holds. Pure, with no imports, so the build
 * (vite.config.ts), the tools and the app all read the same list.
 *
 * Exploring Our World is the default course: its files are where they have
 * always been (content/course.json, content/lessons/, content/quizzes/,
 * content/visuals/), its pages are /course, /lesson/:id/:stage and the
 * rest, and it is the only course a learner sees unless a device has turned
 * a preview on.
 *
 * Every other course lives in content/courses/<id>/ (course.json and
 * lessons/), has its own section ids (src/content/schema.ts), and lesson ids
 * that start with its own prefix, so they never clash with Our World's and
 * its lessons share Our World's addresses (/lesson/dw-what-ai-is/read).
 *
 * A course other than Our World is built as a "preview" course: its
 * lessons, its activities, its code and its own interface words are in
 * chunks that load only when someone opens the course, from files outside
 * the precache that a first visit never downloads (vite.config.ts,
 * docs/notes/digital-world-preview.md). A device keeps them for offline use
 * once they have been opened or saved (src/offline/courseFiles.ts).
 *
 * Whether a device shows a course is separate. A course marked `open` is
 * shown on every device (the whole-platform pilot, 9 November 2026); one
 * that is not stays invisible unless a device turns it on by visiting
 * /preview/<id> (a device setting, `previewCourses`).
 */

export const COURSE_DISCIPLINES = ['foundations', 'history', 'geography', 'artsCulture', 'technology'] as const;
export type CourseDiscipline = (typeof COURSE_DISCIPLINES)[number];

export interface CourseDefinition {
  /** The field shown on the course map and used to group the course lists. */
  readonly discipline: CourseDiscipline;
  /** Stable id: 'our-world', 'digital-world'. A preview course's map is /course/<id>. */
  readonly id: string;
  /** Its folder under content/ ('' for Our World, whose files sit in content/ itself). */
  readonly dir: string;
  /**
   * Built apart from the app and loaded when opened (the course's code,
   * lessons and words are in assets/preview/). True for every course but Our World.
   */
  readonly preview: boolean;
  /**
   * Shown on every device, in the course choice, with no hidden address to
   * visit first. A course without it is shown only on devices that turned it
   * on at /preview/<id>.
   */
  readonly open?: boolean;
  /** The icon beside its name in the course choice (a Lucide name). */
  readonly icon?: string;
  /** Every lesson id starts with this ('dw-'); '' for Our World. */
  readonly lessonIdPrefix: string;
  /**
   * Its own interface words: a top-level group of src/i18n/messages/*.json
   * that the build leaves out of the app's messages and gives to the
   * course's own code instead (vite.config.ts), so a learner without the
   * preview never downloads them. Our World's words are the app's.
   */
  readonly messages?: string;
  /**
   * A preview course's section ids (the same as its schema's, which a test
   * checks), so /section/:id/check finds the course without loading it.
   */
  readonly sectionIds?: readonly string[];
}

export const DEFAULT_COURSE_ID = 'our-world';

export const COURSES: readonly CourseDefinition[] = [
  { id: DEFAULT_COURSE_ID, discipline: 'foundations', dir: '', preview: false, lessonIdPrefix: '' },
  {
    id: 'digital-world',
    discipline: 'technology',
    dir: 'courses/digital-world',
    preview: true,
    open: true,
    icon: 'Lightbulb',
    lessonIdPrefix: 'dw-',
    messages: 'digitalWorld',
    sectionIds: ['thinking-machines', 'who-builds-ai', 'ai-in-daily-life', 'truth-and-power'],
  },
  {
    id: 'southeast-asia-through-time',
    discipline: 'history',
    dir: 'courses/southeast-asia-through-time',
    preview: true,
    open: true,
    icon: 'Map',
    lessonIdPrefix: 'sat-',
    messages: 'southeastAsia',
    sectionIds: ['evidence-and-connections', 'sea-routes-and-states', 'mainland-and-island-kingdoms', 'ports-faiths-and-merchants', 'trade-and-power', 'conquest-and-reform', 'colonial-economies', 'national-movements', 'war-and-independence', 'regional-conflicts', 'politics-and-recovery', 'memory-and-shared-histories'],
  },
  {
    id: 'art-architecture-society',
    discipline: 'artsCulture',
    dir: 'courses/art-architecture-society',
    preview: true,
    open: true,
    icon: 'Palette',
    lessonIdPrefix: 'aas-',
    messages: 'artArchitecture',
    sectionIds: ['objects-making-power', 'buildings-belief-places', 'stories-lives-memory', 'museums-heritage-connections'],
  },
  {
    id: 'world-geography',
    discipline: 'geography',
    dir: 'courses/world-geography',
    preview: true,
    open: true,
    icon: 'Globe',
    lessonIdPrefix: 'wg-',
    messages: 'worldGeography',
    sectionIds: [
      'explaining-places',
      'plates-and-hazards',
      'rivers-and-coasts',
      'land-water-climate',
      'ecosystems-and-conservation',
      'population-movement-cities',
      'migration-and-borders',
      'urban-life',
      'food-and-water',
      'development-and-inequality',
      'resources-global-connections',
      'climate-and-planning',
    ],
  },
  {
    id: 'world-history',
    dir: 'courses/world-history',
    discipline: 'history',
    preview: true,
    open: true,
    icon: 'Landmark',
    lessonIdPrefix: 'wh-',
    messages: 'worldHistory',
    sectionIds: ['first-communities', 'early-states', 'empires-and-frontiers', 'knowledge-and-cities', 'land-and-sea', 'oceans-and-empires', 'atlantic-and-asian-worlds', 'revolutions-and-industry', 'nations-and-empires', 'first-world-war', 'war-and-independence-world', 'cold-war-and-globalisation'],
  },
  {
    id: 'east-asian-history',
    dir: 'courses/east-asian-history',
    discipline: 'history',
    preview: true,
    open: true,
    icon: 'BookOpen',
    lessonIdPrefix: 'eah-',
    messages: 'eastAsianHistory',
    sectionIds: ['early-east-asia', 'han-and-yamato', 'tang-silla-heian', 'song-and-yuan', 'ming-and-joseon', 'edo-and-qing', 'treaties-and-meiji', 'republic-and-empire', 'war-in-east-asia', 'postwar-east-asia', 'east-asia-to-2000'],
  },
];

/** The courses every device shows (`open`), Our World first, then the others in order. */
export const OPEN_COURSE_IDS: readonly string[] = COURSES.filter((course) => course.open).map((course) => course.id);

/** The preview courses, in order. */
export const PREVIEW_COURSES: readonly CourseDefinition[] = COURSES.filter((course) => course.preview);

/** A preview course by its id, or undefined (Our World and unknown ids). */
export function findPreviewCourse(id: string | undefined): CourseDefinition | undefined {
  return id === undefined ? undefined : PREVIEW_COURSES.find((course) => course.id === id.toLowerCase());
}

/** The preview course a lesson id belongs to (by its prefix, in any case), or undefined for Our World's. */
export function previewCourseOfLesson(lessonId: string | undefined): CourseDefinition | undefined {
  if (!lessonId) return undefined;
  const id = lessonId.toLowerCase();
  return PREVIEW_COURSES.find((course) => id.startsWith(course.lessonIdPrefix));
}

/** The preview course a section id belongs to, or undefined for Our World's (and unknown ids). */
export function previewCourseOfSection(sectionId: string | undefined): CourseDefinition | undefined {
  if (!sectionId) return undefined;
  const id = sectionId.toLowerCase();
  return PREVIEW_COURSES.find((course) => course.sectionIds?.includes(id));
}
