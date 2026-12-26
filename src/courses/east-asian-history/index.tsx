/** The East Asian History course and its locally served teaching materials. */
// The course's pages are the shared lesson pages, print view and teacher
// guide: it depends on their chunks as wholes (src/courses/build.ts).
import '../../app/lazy/lessonPages';
import '../../app/lazy/teacherPages';
import words from 'virtual:thinkerwell/course-messages/east-asian-history';
import { createPreviewCourse } from '../kit';
import { SecondPicture } from '../kit/Pictures';
import { courseStylesheetsReady } from '../kit/stylesheet';
import { COURSE_ID, COURSE_PATH, COURSE_PRINT_PATH, eastAsianHistory, eastAsianHistoryIn } from './content';

export const course = createPreviewCourse(
  {
    id: COURSE_ID,
    content: eastAsianHistory,
    contentFor: eastAsianHistoryIn,
    words,
    lessonSlot: (lesson, name) =>
      name === 'write:review-evidence' && lesson.secondVisual ? <SecondPicture visual={lesson.secondVisual} /> : null,
    wordKeys: {
      switchOnBody: 'eastAsianHistory.switch.onBody',
      switchReviewNote: 'eastAsianHistory.switch.reviewNote',
      pathNote: 'eastAsianHistory.pathNote',
    },
    icon: 'BookOpen',
    path: COURSE_PATH,
    printPath: COURSE_PRINT_PATH,
  },
  // No styles of its own: the kit's.
  courseStylesheetsReady(),
);
