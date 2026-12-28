/** Southeast Asian History retains the original course and lesson routes. */
// The course's pages are the shared lesson pages, print view and teacher
// guide: it depends on their chunks as wholes (src/courses/build.ts).
import '../../app/lazy/lessonPages';
import '../../app/lazy/teacherPages';
import words from 'virtual:thinkerwell/course-messages/southeast-asia-through-time';
import { createPreviewCourse } from '../kit';
import { SecondPicture } from '../kit/Pictures';
import { courseStylesheetsReady } from '../kit/stylesheet';
import { COURSE_ID, COURSE_PATH, COURSE_PRINT_PATH, southeastAsia, southeastAsiaIn } from './content';

export const course = createPreviewCourse(
  {
    id: COURSE_ID,
    content: southeastAsia,
    contentFor: southeastAsiaIn,
    words,
    lessonSlot: (lesson, name) =>
      name === 'write:before-prompt' && lesson.secondVisual ? <SecondPicture visual={lesson.secondVisual} /> : null,
    wordKeys: {
      switchOnBody: 'southeastAsia.switch.onBody',
      switchReviewNote: 'southeastAsia.switch.reviewNote',
      pathNote: 'southeastAsia.pathNote',
    },
    icon: 'Map',
    path: COURSE_PATH,
    printPath: COURSE_PRINT_PATH,
  },
  // No styles of its own: the kit's.
  courseStylesheetsReady(),
);
