/**
 * A lesson on paper (/lesson/:id/print; design-system README: "every lesson
 * has a print view (plain black text on white, no header)"): the warm-up,
 * the picture and evidence, the reading with the key words in bold, the key
 * words, the quick check and every task, with lines to write on. The reading
 * prints at one level, chosen on screen above the sheet (the learner's own,
 * else Standard), or both on purpose (docs/notes/simpler-lessons.md). On screen it looks like a sheet of paper under a small toolbar;
 * printed (src/styles/print.css, ./print.css), there is no header,
 * navigation or colour, and the reading levels and tasks start on new
 * pages. Nothing here is saved or read from storage (the chosen learner's
 * reading level comes from the session already on screen).
 */
import { Fragment, useState } from 'react';
import { lessonPath } from '../../app/lessonUrls';
import { usePageTitle } from '../../app/usePageTitle';
import { type CourseLesson, type GlossaryEntry, type ReadSection } from '../../content';
import { SegmentedControl } from '../../components/ds';
import { levelShown, levelsOf } from '../../content/readingLevels';
import { useLessonContent } from '../../content/useContent';
import { AlwaysEn, En, useI18n } from '../../i18n';
import { formatDuration, splitParagraphs } from '../../lesson';
import { LessonSlot } from '../../lesson/extras';
import { LEVEL_WORDS } from '../../lesson/levelWords';
import { useLearnerSession } from '../../session';
import type { ReadingLevel } from '../../storage';
import { DEFAULT_COURSE_ID } from '../../content/courses';
import { LessonEvidence } from '../lesson/evidence/LessonEvidence';
import { buildReading, visibleSectionText } from '../lesson/read/readingPieces';
import { AnswerLines, PrintToolbar } from './PrintToolbar';
import './print.css';

type PrintLevels = ReadingLevel | 'both';

const READING_TITLES = {
  standard: 'print.readingStandard',
  simpler: 'print.readingSimpler',
  advanced: 'print.readingAdvanced',
} as const satisfies Record<ReadingLevel, string>;

export function LessonPrintPage({ lesson }: { lesson: CourseLesson }) {
  const { t } = useI18n();
  usePageTitle(t('print.lessonPageTitle', { number: lesson.number }));
  const { activeLearner } = useLearnerSession();
  const offered = levelsOf(lesson.read.sections);
  const [chosen, setChosen] = useState<PrintLevels | null>(null);
  const shown: PrintLevels = chosen ?? levelShown(lesson.read.sections, activeLearner?.readingLevel ?? 'standard');
  return (
    <div className="tw-print-page">
      <PrintToolbar backHref={lessonPath(lesson.id, 'read')} backLabel={t('print.backToLesson')} />
      <p className="tw-print-intro tw-no-print">{t('print.lessonIntro')}</p>
      <div className="tw-print-levels tw-no-print">
        <span className="label" aria-hidden="true">
          {t('print.levelLabel')}
        </span>
        <SegmentedControl
          label={t('print.levelLabel')}
          options={[
            ...offered.map((level) => ({ label: t(LEVEL_WORDS[level]), value: level })),
            // "Both" is Standard and Simpler, named where there is a third to choose.
            { label: t(offered.length > 2 ? 'print.levelStandardSimpler' : 'print.levelBoth'), value: 'both' },
          ]}
          value={shown}
          onChange={(value) => setChosen(value as PrintLevels)}
        />
      </div>
      <LessonPrintSheet lesson={lesson} levels={shown === 'both' ? ['standard', 'simpler'] : [shown]} />
    </div>
  );
}

export interface LessonPrintSheetProps {
  lesson: CourseLesson;
  /** The title's id (several sheets on one page each need their own). */
  titleId?: string;
  /** Starts the sheet on a new page of paper (every lesson after the first, when several are printed together). */
  newPage?: boolean;
  /** Which reading levels to print, in order. Both unless a page says otherwise. */
  levels?: readonly ReadingLevel[];
}

/** One lesson's sheet: the print view without its toolbar, so a page can print several lessons together. */
const BOTH_LEVELS: readonly ReadingLevel[] = ['standard', 'simpler'];

export function LessonPrintSheet({ lesson, titleId = 'print-title', newPage = false, levels = BOTH_LEVELS }: LessonPrintSheetProps) {
  // Everything from the lesson file is course text, marked as English (`en`).
  const { t, tx, formatNumber, contentLang: en } = useI18n();
  const content = useLessonContent();
  const section = content.getLessonSection(lesson);
  const [min, max] = lesson.estimatedMinutes;
  const { read, write, speak, reflect } = lesson;
  // No Watch step in a translated language without a video of its own for this lesson, or for a lesson with no
  // approved video at all (CourseContent.stagesFor).
  const watch = content.stagesFor(lesson).includes('watch') ? lesson.watch : null;
  // A video's title and channel are English, unless this lesson has an approved video in the language on screen.
  const videoWord = (word: string) => (watch?.localVideo ? word : <AlwaysEn>{word}</AlwaysEn>);

  return (
    <article className={newPage ? 'tw-print-sheet tw-print-new-page' : 'tw-print-sheet'} aria-labelledby={titleId}>
      <header className="tw-print-head">
        <p className="tw-print-brand">
          {/* Another course's sheet names that course, not Exploring Our World. */}
          {content.courseId === DEFAULT_COURSE_ID ? t('print.brand') : tx('print.brandCourse', { course: <En>{content.getCourse().course.title}</En> })}
        </p>
        <LessonSlot name="sheet:top" />
        <p className="tw-print-eyebrow">{tx('pages.course.lessonLabel', { number: lesson.number, section: <En>{section.title}</En> })}</p>
        <h1 id={titleId} className="tw-print-title" tabIndex={-1} {...en}>
          {lesson.title}
        </h1>
        {lesson.essentialQuestion.trim() === lesson.title.trim() ? null : (
          <p className="tw-print-question" {...en}>
            {lesson.essentialQuestion}
          </p>
        )}
        <p>
          <strong>{t('print.learningGoal')}</strong> <En>{lesson.learningGoal}</En>
        </p>
        <p className="tw-print-muted">{t('lesson.minutes', { min, max })}</p>
      </header>

      {/* A preview course's lesson may begin straight with the reading. */}
      {lesson.warmUp ? (
        <section className="tw-print-part">
          <h2>{t('lessonPlayer.read.warmUpEyebrow')}</h2>
          <p {...en}>{lesson.warmUp.question}</p>
          {lesson.warmUp.options ? (
            <ul className="tw-print-boxes" {...en}>
              {lesson.warmUp.options.map((option, index) => (
                <li key={index}>{option}</li>
              ))}
            </ul>
          ) : (
            <AnswerLines count={2} />
          )}
        </section>
      ) : null}

      <section className="tw-print-part tw-print-evidence">
        <h2>{t('lessonPlayer.evidence.sectionLabel')}</h2>
        <LessonEvidence evidence={lesson.evidence} visual={lesson.visual} enlargeablePicture={false} />
      </section>
      <LessonSlot name="print:after-evidence" />

      {levels.map((level) => (
        <Reading
          key={level}
          title={t(READING_TITLES[level])}
          sections={read.sections}
          level={level}
          glossary={read.glossary}
        />
      ))}
      <LessonSlot name="print:after-reading" />

      <section className="tw-print-part">
        <h2>{t('lessonPlayer.read.keyWordsTitle')}</h2>
        <dl className="tw-print-glossary" {...en}>
          {read.glossary.map((entry) => (
            <div key={entry.word} className="tw-print-keep">
              <dt>{entry.word}</dt>
              <dd>
                {entry.definition}
                <br />
                <em>{entry.example}</em>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* A preview course's lesson may have no quick check. */}
      {read.checks.length > 0 ? (
        <section className="tw-print-part">
          <h2>{t('lessonPlayer.read.checkTitle')}</h2>
          <ol className="tw-print-questions">
            {read.checks.map((check, index) => (
              <li key={index} className="tw-print-keep">
                <p>
                  <En>{check.question}</En>
                  {check.type === 'think' && check.optional ? <> {t('print.optional')}</> : null}
                </p>
                {check.type === 'choice' ? (
                  <ul className="tw-print-boxes" {...en}>
                    {check.options.map((option, optionIndex) => (
                      <li key={optionIndex}>{option.text}</li>
                    ))}
                  </ul>
                ) : (
                  <AnswerLines count={3} />
                )}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="tw-print-part tw-print-new-page">
        <h2>{t('stages.write')}</h2>
        <p className="tw-print-task" {...en}>
          {write.prompt}
        </p>
        <div className="tw-print-keep">
          <h3>{t('lessonPlayer.write.modeStarters')}</h3>
          <ul {...en}>
            {write.sentenceStarters.map((starter, index) => (
              <li key={index}>{starter}</li>
            ))}
          </ul>
        </div>
        {write.planningBoxes.length > 0 ? <h3>{t('lessonPlayer.write.modePlan')}</h3> : null}
        {write.planningBoxes.map((box, index) => (
          <div key={index} className="tw-print-keep">
            <p {...en}>{box}</p>
            <AnswerLines count={2} />
          </div>
        ))}
        <h3>{t('lessonPlayer.write.answerLabel')}</h3>
        <AnswerLines count={8} />
        {write.selfCheck.length > 0 ? (
          <div className="tw-print-keep">
            <h3>{t('lessonPlayer.write.selfCheckTitle')}</h3>
            <ul className="tw-print-boxes" {...en}>
              {write.selfCheck.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="tw-print-part">
        <h2>{t('stages.speak')}</h2>
        <div className="tw-print-keep">
          <h3>{t('lessonPlayer.speak.partnerTitle')}</h3>
          <p {...en}>{speak.partnerTask}</p>
        </div>
        <div className="tw-print-keep">
          <h3>{t('lessonPlayer.speak.soloTitle')}</h3>
          <p {...en}>{speak.independentTask}</p>
        </div>
      </section>

      {watch ? (
        <section className="tw-print-part">
          <h2>{t('print.watchTitle')}</h2>
          <p className="tw-print-muted">{tx('print.videoNote', { title: videoWord(watch.title), channel: videoWord(watch.channel) })}</p>
          {watch.startSeconds !== undefined && watch.endSeconds !== undefined ? (
            <p className="tw-print-muted">
              {t('print.videoPart', {
                start: formatDuration(watch.startSeconds, formatNumber),
                end: formatDuration(watch.endSeconds, formatNumber),
              })}
            </p>
          ) : null}
          <div className="tw-print-keep">
            <h3>{t('lessonPlayer.watch.thinkFirst')}</h3>
            <p {...en}>{watch.beforeQuestion}</p>
            <AnswerLines count={2} />
          </div>
          <h3>{tx('print.writtenVersion', { title: videoWord(watch.title) })}</h3>
          {splitParagraphs(watch.summary).map((paragraph, index) => (
            <p key={index} className="tw-print-reading-text" {...en}>
              {paragraph}
            </p>
          ))}
          <div className="tw-print-keep">
            <h4>{t('lessonPlayer.watch.keyPoints')}</h4>
            <ul {...en}>
              {watch.keyPoints.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>
          <div className="tw-print-keep">
            <h3>{t('lessonPlayer.watch.afterEyebrow')}</h3>
            <p {...en}>{watch.afterQuestion}</p>
            <AnswerLines count={3} />
          </div>
        </section>
      ) : null}

      <section className="tw-print-part">
        <h2>{t('stages.reflect')}</h2>
        {reflect.prompts.map((prompt, index) => (
          <div key={index} className="tw-print-keep">
            <p>
              <En>{prompt.text}</En>
              {prompt.required ? null : <> {t('print.optional')}</>}
            </p>
            <AnswerLines count={3} />
          </div>
        ))}
      </section>
    </article>
  );
}

interface ReadingProps {
  title: string;
  sections: readonly ReadSection[];
  level: ReadingLevel;
  glossary: readonly GlossaryEntry[];
}

/** Every part of the reading in one level, key words in bold on their first appearance in each part, as on screen. */
function Reading({ title, sections, level, glossary }: ReadingProps) {
  const { t, contentLang } = useI18n();
  return (
    <section className="tw-print-part tw-print-new-page">
      <h2>{title}</h2>
      <p className="tw-print-muted">{t('print.keyWordsNote')}</p>
      {sections.map((part, index) => (
        <Fragment key={index}>
          <h3 {...contentLang}>{part.heading}</h3>
          {buildReading(visibleSectionText(part, level), glossary).map((paragraph) => (
            <p key={paragraph.start} className="tw-print-reading-text" {...contentLang}>
              {paragraph.runs.flatMap((run) => run.segments).map((segment, index) =>
                segment.kind === 'term' ? <strong key={index}>{segment.text}</strong> : <Fragment key={index}>{segment.text}</Fragment>,
              )}
            </p>
          ))}
        </Fragment>
      ))}
    </section>
  );
}
