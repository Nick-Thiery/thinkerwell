import { useMemo } from 'react';
import { CourseRows } from '../app/CourseRows';
import { worksheetsPath } from '../app/lessonUrls';
import { useFullPageTitle } from '../app/usePageTitle';
import { Button } from '../components/ds';
import { courseSummaries } from '../content/catalog';
import { DEFAULT_COURSE_ID } from '../content/courses';
import { useCatalog } from '../content/useCatalog';
import { useI18n } from '../i18n';
import { useLearnerProgress, useLearnerSession } from '../session';
import { isLessonComplete } from '../storage';
import './CoursesPage.css';

/**
 * Every course (/courses), where the header's "Courses" goes (27 December
 * 2026: it opened Exploring Our World's own page, with the other courses
 * behind "Change course"). Exploring Our World's address, /course, is as it was.
 */
export function CoursesPage() {
  const { t } = useI18n();
  useFullPageTitle(t('seo.courses.title'));
  const catalog = useCatalog();
  const session = useLearnerSession();
  const { progress } = useLearnerProgress(session.activeLearner?.id ?? null);
  const ourWorldIds = useMemo(() => catalog.getLessons().map((lesson) => lesson.id), [catalog]);
  const completedIn = (courseId: string) =>
    (courseId === DEFAULT_COURSE_ID ? ourWorldIds : (courseSummaries[courseId]?.lessonIds ?? [])).filter((id) => isLessonComplete(progress.get(id))).length;
  return (
    <div className="tw-courses-page">
      <header className="tw-courses-head">
        <div className="tw-courses-title">
          <h1 className="h1" tabIndex={-1}>
            {t('courseChoice.label')}
          </h1>
          <Button variant="secondary" icon="Printer" href={worksheetsPath()} className="tw-no-print">
            {t('courseChoice.printWorksheets')}
          </Button>
        </div>
        <p className="body-lg">{t('pages.home.dashboard.coursesIntro')}</p>
      </header>
      <CourseRows completedIn={completedIn} heading="h2" />
    </div>
  );
}
