/** The World History course and its locally served teaching materials. */
// The course's pages are the shared lesson pages, print view and teacher
// guide: it depends on their chunks as wholes (src/courses/build.ts).
import '../../app/lazy/lessonPages';
import '../../app/lazy/teacherPages';
import words from 'virtual:thinkerwell/course-messages/world-history';
import { createPreviewCourse } from '../kit';
import { SecondPicture } from '../kit/Pictures';
import { courseStylesheetsReady } from '../kit/stylesheet';
import { COURSE_ID, COURSE_PATH, COURSE_PRINT_PATH, worldHistory, worldHistoryIn } from './content';

export const course = createPreviewCourse(
  {
    id: COURSE_ID,
    content: worldHistory,
    contentFor: worldHistoryIn,
    words,
    // Keep the primary source in view when the main visual is a timeline or route diagram.
    lessonSlot: (lesson, name) =>
      name === 'write:before-prompt' && lesson.secondVisual ? <SecondPicture visual={lesson.secondVisual} /> : null,
    wordKeys: {
      switchOnBody: 'worldHistory.switch.onBody',
      switchReviewNote: 'worldHistory.switch.reviewNote',
      pathNote: 'worldHistory.pathNote',
    },
    icon: 'Landmark',
    path: COURSE_PATH,
    printPath: COURSE_PRINT_PATH,
  },
  // No styles of its own: the kit's.
  courseStylesheetsReady(),
);
