import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon, type IconName } from '../components/ds';
import { COURSES, DEFAULT_COURSE_ID } from '../content/courses';
import { courseSummaries } from '../content/catalog';
import { useCatalog } from '../content/useCatalog';
import { useI18n } from '../i18n';
import { useLearnerSession } from '../session';
import { CourseGroups } from './CourseGroups';
import './CourseChoice.css';

/** The map and guest Home both let learners browse the courses available on this device. */
export function CourseChoice({ current }: { current?: string }) {
  // A history navigation (including Back or a section hash) also dismisses the disclosure.
  const location = useLocation();
  return <CourseSwitcher key={location.key} current={current} />;
}

function CourseSwitcher({ current }: { current?: string }) {
  const { t, contentLang, contentLocale } = useI18n();
  const { previewCourses } = useLearnerSession();
  const ourWorld = useCatalog().getCourse().course.title;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    }
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('keydown', dismissOnEscape);
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      document.removeEventListener('keydown', dismissOnEscape);
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [open]);

  const courses = COURSES
    .filter((course) => course.id === DEFAULT_COURSE_ID || (previewCourses.includes(course.id) && courseSummaries[course.id]))
    .map((course) => {
      const isIntro = course.id === DEFAULT_COURSE_ID;
      const titles = courseSummaries[course.id]?.titles;
      const translated = isIntro ? ourWorld : titles?.[contentLocale.code];
      return {
        id: course.id,
        discipline: course.discipline,
        icon: (isIntro ? 'Globe' : (course.icon ?? 'BookOpen')) as IconName,
        to: isIntro ? '/course' : `/course/${course.id}`,
        title: translated ?? titles?.en,
        language: translated ? contentLang : { lang: 'en', dir: 'ltr' },
      };
    });
  if (courses.length < 2) return null;
  const selected = courses.find((course) => course.id === current);

  return (
    <nav ref={nav} className="tw-course-choice tw-no-print" aria-label={t('courseChoice.label')}>
      {selected && (
        <div className="tw-course-choice-current">
          <Icon name={selected.icon} size={20} />
          <span {...selected.language}>{selected.title}</span>
        </div>
      )}
      <button
        ref={trigger}
        type="button"
        className="tw-course-choice-trigger"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        {!selected && <Icon name="BookOpen" size={18} />}
        {t(selected ? 'courseChoice.change' : 'courseChoice.browse')}
        <Icon name="ChevronDown" size={16} className="tw-course-choice-chevron" />
      </button>
      {open && (
        <div id={panelId} className="tw-course-switch-panel">
          <CourseGroups courses={courses} listClassName="tw-course-choice-list">
            {(course) => (
              <li key={course.id}>
                <Link
                  className="tw-course-choice-link"
                  to={course.to}
                  aria-current={course.id === current ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon name={course.icon} size={18} />
                  <span {...course.language}>{course.title}</span>
                  {course.id === current && <Icon name="Check" size={18} />}
                </Link>
              </li>
            )}
          </CourseGroups>
        </div>
      )}
    </nav>
  );
}
