/**
 * World Geography: People and Places (Justin's handoff of December 2026), a
 * preview course (src/content/courses.ts): the one entry to its code, loaded
 * only by src/courses/preview.tsx when someone opens the course. Its pages are
 * the preview kit's (src/courses/kit/) with its lessons and words. It and
 * everything only it uses (its lessons, pictures and words) are one chunk in
 * assets/preview/world-geography/, which the service worker never precaches
 * and a first visit never downloads (src/courses/build.ts).
 */
// The course's pages are the shared lesson pages, print view and teacher
// guide: it depends on their chunks as wholes (src/courses/build.ts).
import '../../app/lazy/lessonPages';
import '../../app/lazy/teacherPages';
import words from 'virtual:thinkerwell/course-messages/world-geography';
import { createPreviewCourse } from '../kit';
import { SecondPicture } from '../kit/Pictures';
import { courseStylesheetsReady } from '../kit/stylesheet';
import { COURSE_ID, COURSE_PATH, COURSE_PRINT_PATH, worldGeography, worldGeographyIn } from './content';

export const course = createPreviewCourse(
  {
    id: COURSE_ID,
    content: worldGeography,
    contentFor: worldGeographyIn,
    words,
    lessonSlot: (lesson, name) =>
      name === 'write:before-prompt' && lesson.secondVisual ? <SecondPicture visual={lesson.secondVisual} /> : null,
    wordKeys: {
      switchOnBody: 'worldGeography.switch.onBody',
      switchReviewNote: 'worldGeography.switch.reviewNote',
      pathNote: 'worldGeography.pathNote',
    },
    icon: 'Globe',
    path: COURSE_PATH,
    printPath: COURSE_PRINT_PATH,
  },
  // No styles of its own: the kit's.
  courseStylesheetsReady(),
);
