import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge, Icon, type IconName } from '../components/ds';
import { courseSummaries } from '../content/catalog';
import { COURSES, DEFAULT_COURSE_ID, type CourseDefinition } from '../content/courses';
import { useCatalog } from '../content/useCatalog';
import { useI18n, type MessageKey } from '../i18n';
import { useLearnerSession } from '../session';
import { CourseGroups } from './CourseGroups';
import './CourseRows.css';

/** Each course's one-line description (the handoff of December 2026). */
const DESCRIPTIONS: Readonly<Record<string, MessageKey>> = {
  [DEFAULT_COURSE_ID]: 'pages.home.dashboard.courseDescriptions.ourWorld',
  'digital-world': 'pages.home.dashboard.courseDescriptions.digitalWorld',
  'southeast-asia-through-time': 'pages.home.dashboard.courseDescriptions.southeastAsia',
  'art-architecture-society': 'pages.home.dashboard.courseDescriptions.artArchitecture',
  'world-geography': 'pages.home.dashboard.courseDescriptions.worldGeography',
  'world-history': 'pages.home.dashboard.courseDescriptions.worldHistory',
  'east-asian-history': 'pages.home.dashboard.courseDescriptions.eastAsianHistory',
};

export interface CourseRowsProps {
  /** How many of a course's lessons the learner has finished, where someone's progress is shown. */
  completedIn?: (courseId: string) => number;
  /** 'wide' leaves the descriptions out on a phone, where the row is a name, a count and the way in. */
  descriptions?: 'always' | 'wide';
  heading?: 'h2' | 'h3';
}

/**
 * Every course this device shows, by subject, one compact row each: the whole
 * row is the link (27 December 2026; before, seven cards with a button each
 * took several phone screens). The learner Home, the Courses page and For
 * organisations share it, so a new course is in all three at once.
 */
export function CourseRows({ completedIn, descriptions = 'always', heading = 'h3' }: CourseRowsProps) {
  const { t, contentLang, contentLocale } = useI18n();
  const catalog = useCatalog();
  const { previewCourses } = useLearnerSession();
  const courses = COURSES.filter((course) => course.id === DEFAULT_COURSE_ID || (previewCourses.includes(course.id) && courseSummaries[course.id]));

  const row = (course: CourseDefinition): ReactNode => {
    const isIntro = course.id === DEFAULT_COURSE_ID;
    const titles = courseSummaries[course.id]?.titles;
    const translated = isIntro ? catalog.getCourse().course.title : titles?.[contentLocale.code];
    const total = isIntro ? catalog.getLessons().length : courseSummaries[course.id]!.lessonIds.length;
    const completed = completedIn?.(course.id) ?? 0;
    const description = DESCRIPTIONS[course.id];
    return (
      <li key={course.id}>
        <Link className="tw-course-row" to={isIntro ? '/course' : `/course/${course.id}`}>
          <span className="tw-course-row-icon">
            <Icon name={(isIntro ? 'Globe' : (course.icon ?? 'BookOpen')) as IconName} size={22} />
          </span>
          <span className="tw-course-row-text">
            <span className="tw-course-row-head">
              <span className="tw-course-row-name" {...(translated ? contentLang : { lang: 'en', dir: 'ltr' })}>
                {translated ?? titles?.en}
              </span>
              {isIntro ? <Badge tone="ink">{t('pages.course.startHereBadge')}</Badge> : null}
            </span>
            {description ? (
              <span className={descriptions === 'wide' ? 'small tw-course-row-description tw-course-row-description-wide' : 'small tw-course-row-description'}>
                {t(description)}
              </span>
            ) : null}
            <span className="small tw-course-row-count">
              {completed > 0 ? t('pages.home.dashboard.courseCount', { completed, total }) : t('pages.course.lessonsBadge', { count: total })}
            </span>
          </span>
          <Icon name="ChevronRight" size={20} className="tw-course-row-go" />
        </Link>
      </li>
    );
  };

  return (
    <CourseGroups courses={courses} listClassName="tw-course-rows" heading={heading}>
      {row}
    </CourseGroups>
  );
}
