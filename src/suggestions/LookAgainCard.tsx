import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { lessonPath } from '../app/lessonUrls';
import { getLessons, getQuizzes } from '../content';
import { COURSES, DEFAULT_COURSE_ID } from '../content/courses';
import { useCourseOutlines } from '../content/outline';
import type { CourseOutlines } from '../content/outlineTypes';
import { useCatalog } from '../content/useCatalog';
import { useLearnerSession } from '../session';
import { getStore } from '../storage/store';
import type { Learner, LessonProgress, SectionQuizRecord } from '../storage/types';
import { isWaiting, withAnswer, type SuggestionKey } from './answers';
import { skillContentFrom, type SkillContent } from './observations';
import { skillsFromOutline } from './outlineSkills';
import type { Skill } from './rules';
import { learnerModel } from './suggest';
import { SuggestionCard } from './SuggestionCard';
import { useSuggestionWords } from './useSuggestionWords';

/** Every course's skills: Our World's from its lessons and checks, the others' from the build-time outline. */
function allSkills(outlines: CourseOutlines): SkillContent {
  const others = COURSES.filter((c) => c.id !== DEFAULT_COURSE_ID && outlines[c.id]).map((c) => skillsFromOutline(outlines[c.id]!));
  return skillContentFrom([{ lessons: getLessons(), quizzes: getQuizzes() }, ...others]);
}

export interface LookAgainCardProps {
  learner: Learner;
  /** A course's name in the language on screen (the learner home's). */
  courseName: (courseId: string) => { node: ReactNode; text: string };
}

/**
 * "Worth another look" on the learner home (PERSONALIZATION_SPEC.md 3.2):
 * for a skill that has been tricky, the lesson where it was last missed, and
 * a lesson not done yet, in any course, that practises it. Loaded only where
 * Settings turned Suggestions on; worked out on the device, nothing sent.
 */
export default function LookAgainCard({ learner, courseName }: LookAgainCardProps) {
  const { t, tx, contentLang, contentLocale } = useSuggestionWords();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const { reloadLearners } = useLearnerSession();
  const { outlines } = useCourseOutlines(true);
  const [work, setWork] = useState<{ progress: LessonProgress[]; quizzes: SectionQuizRecord[] } | null>(null);
  const [answered, setAnswered] = useState(false);

  useEffect(() => {
    let live = true;
    void getStore()
      .then((store) => Promise.all([store.listProgress(learner.id), store.listQuizRecords(learner.id)]))
      .then(([progress, quizzes]) => live && setWork({ progress, quizzes }))
      .catch(() => live && setWork(null));
    return () => {
      live = false;
    };
  }, [learner.id]);

  const content = useMemo(() => (outlines ? allSkills(outlines) : null), [outlines]);
  if (!work || !content || !outlines || answered) return null;
  const lessonsDone = work.progress.filter((p) => p.completedAt).length;
  const model = learnerModel({ ...work, content, readingLevel: learner.readingLevel ?? 'standard' });
  const look = model.suggestions.find(
    (s): s is Extract<typeof s, { kind: 'look-again' }> => s.kind === 'look-again' && !isWaiting(learner, `look:${s.skill}`, lessonsDone),
  );
  if (!look) return null;

  const ourWorld = new Set(catalog.getLessons().map((l) => l.id));
  const courseOf = (lessonId: string): string | null =>
    ourWorld.has(lessonId) ? DEFAULT_COURSE_ID : (COURSES.find((c) => outlines[c.id]?.lessons.some((l) => l.id === lessonId))?.id ?? null);
  const lessonName = (lessonId: string): ReactNode | null => {
    const courseId = courseOf(lessonId);
    if (!courseId) return null;
    if (courseId === DEFAULT_COURSE_ID) {
      const lesson = catalog.getLessons().find((l) => l.id === lessonId);
      return lesson ? tx('suggestions.look.lessonName', { course: courseName(courseId).node, number: lesson.number, title: <span {...contentLang}>{lesson.title}</span> }) : null;
    }
    const lesson = outlines[courseId]?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return null;
    const title = lesson.titles[contentLocale.code];
    return tx('suggestions.look.lessonName', {
      course: courseName(courseId).node,
      number: lesson.number,
      title: <span {...(title ? contentLang : { lang: 'en' })}>{title ?? lesson.titles.en}</span>,
    });
  };

  const skill: Skill = look.skill;
  const key: SuggestionKey = `look:${skill}`;
  const missed = look.lessonId ? lessonName(look.lessonId) : null;
  // Another lesson to practise in: one in a different course from the missed one, if there is one.
  const missedCourse = look.lessonId ? courseOf(look.lessonId) : null;
  const practiceId = look.practice.find((id) => courseOf(id) !== missedCourse) ?? look.practice[0] ?? null;
  const practice = practiceId ? lessonName(practiceId) : null;
  if (!missed && !practice) return null;

  const answer = (response: 'took' | 'no-thanks') => {
    setAnswered(true);
    void getStore()
      .then((store) => store.updateLearner(learner.id, { suggestions: withAnswer(learner, key, response, lessonsDone, new Date()) }))
      .then(reloadLearners)
      .catch(() => undefined);
  };
  const open = () => {
    answer('took');
    // The lesson where the skill was missed opens on its quick check; without one, the practice lesson from the start.
    void navigate(look.lessonId ? `${lessonPath(look.lessonId, 'read')}?part=check` : lessonPath(practiceId!, 'read'));
  };

  return (
    <SuggestionCard
      message={t(`suggestions.look.title.${skill}`)}
      take={t('suggestions.look.open')}
      decline={t('suggestions.look.noThanks')}
      whyLabel={t('suggestions.why')}
      why={missed ? tx(`suggestions.look.why.${skill}`, { lesson: missed }) : t(`suggestions.look.whyNoLesson.${skill}`)}
      onTake={open}
      onDecline={() => answer('no-thanks')}
    >
      {missed ? <p className="tw-suggestion-lesson">{missed}</p> : null}
      {practice && practiceId !== look.lessonId ? (
        <p className="tw-suggestion-lesson">
          {tx('suggestions.look.practice', {
            lesson: (
              <Link to={lessonPath(practiceId!, 'read')} onClick={() => answer('took')}>
                {practice}
              </Link>
            ),
          })}
        </p>
      ) : null}
    </SuggestionCard>
  );
}
