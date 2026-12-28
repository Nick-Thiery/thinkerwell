import { useId, type ReactNode } from 'react';
import { Badge, type BadgeProps } from '../components/ds';
import { COURSE_DISCIPLINES, type CourseDiscipline } from '../content/courses';
import { useI18n } from '../i18n';
import './CourseGroups.css';

const TONES = {
  foundations: 'outline',
  history: 'history',
  geography: 'geography',
  artsCulture: 'culture',
  technology: 'civics',
} as const satisfies Record<CourseDiscipline, BadgeProps['tone']>;

export function CourseDisciplineBadge({ discipline }: { discipline: CourseDiscipline }) {
  const { t } = useI18n();
  return <Badge tone={TONES[discipline]}>{t(`courseDisciplines.${discipline}`)}</Badge>;
}

interface CourseGroupsProps<T> {
  courses: readonly T[];
  listClassName: string;
  heading?: 'span' | 'h2' | 'h3';
  children: (course: T) => ReactNode;
}

/** The course switcher and learner Home share subject order, colours and accessible labels. */
export function CourseGroups<T extends { discipline: CourseDiscipline }>({
  courses, listClassName, heading: Heading = 'span', children,
}: CourseGroupsProps<T>) {
  const groupId = useId();
  return COURSE_DISCIPLINES.map((discipline) => {
    const members = courses.filter((course) => course.discipline === discipline);
    if (!members.length) return null;
    const labelId = `${groupId}-${discipline}`;
    return (
      <div key={discipline} className="tw-course-group">
        <Heading id={labelId} className="tw-course-group-label">
          <CourseDisciplineBadge discipline={discipline} />
        </Heading>
        <ul role="list" aria-labelledby={labelId} className={listClassName}>
          {members.map(children)}
        </ul>
      </div>
    );
  });
}
