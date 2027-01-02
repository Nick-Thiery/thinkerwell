/**
 * Read (docs/screens/LessonRead.dc.html, TabletLesson.dc.html,
 * LessonCheck.dc.html): the evidence, the warm-up about it right under it,
 * then the reading one part at a time with its tools (Listen, and the
 * reading level: Standard, Simpler, or Advanced where the lesson has it) just above it and the key words folded away just below it, then
 * the quick check (docs/notes/simpler-lessons.md). One template for every
 * lesson; all lesson text comes from `lesson` (content/lessons/*.json).
 *
 * - The current part is in the URL (?part=1..n, ?part=check), see useReadPart.
 * - Standard / Simpler / Advanced follows the player's readingLevel (remembered per
 *   learner). The part's text, its glossary marking and Listen all use the
 *   version on screen.
 * - Listen (./useListen.ts) plays the part's recording of a natural voice
 *   (src/audio/, docs/notes/recorded-audio.md), and reads with the device's
 *   own voice (src/speech/voices.ts: the one chosen in Settings, or the
 *   best one there) where there is no recording to play. It shows where
 *   the lessons' language has recordings or the device has a voice for it.
 *   It reads the part on screen, heading first, one sentence at a time,
 *   marking the sentence with mark.tw-speaking and bringing it into view
 *   when it isn't. At the end of a part it moves on to the next part and
 *   carries on, until the last part ends; it stops at the quick check.
 *   Slow / Normal is the device's listening speed.
 * - The lesson's picture is part of the evidence (LessonEvidence), right
 *   after the warm-up.
 * - A lesson without a Watch step (a translated language with no video of
 *   its own for it: CourseContent.stagesFor) keeps the video's key points,
 *   already in the lessons' language, folded under the last part's key
 *   words ("Learn more"): optional, closed, never needed.
 * - When Read counts as done is decided in src/lesson/progressRules.ts: every
 *   choice question answered, or Continue from the quick check.
 */
import { ReadingSuggestion } from '../../../suggestions/ReadingSuggestion';
import { useEffect, useId, useMemo, useRef } from 'react';
import { recordingRef, sectionKey } from '../../../audio/recordings';
import { ListenBar, ReadingCard, SegmentedControl, ToolToggle } from '../../../components/ds';
import { levelsOf } from '../../../content/readingLevels';
import { useLessonContent } from '../../../content/useContent';
import { useI18n } from '../../../i18n';
import { useLessonPlayer } from '../../../lesson';
import { LEVEL_WORDS, PART_WORDS } from '../../../lesson/levelWords';
import { track } from '../../../measurement/track';
import { LessonSlot } from '../../../lesson/extras';
import { isSaveDataOn } from '../../../offline';
import { LISTEN_RATES, listenVoiceFor, speechLangFor, useListenVoiceState } from '../../../speech';
import type { ReadingLevel } from '../../../storage';
import { LessonEvidence } from '../evidence/LessonEvidence';
import { LessonDisclosure } from '../LessonDisclosure';
import { StageActionBar } from '../StageActionBar';
import { KeyWordsPanel } from './KeyWordsPanel';
import { QuickCheck } from './QuickCheck';
import { ReadingPassage } from './ReadingPassage';
import { hasGlossaryTerms, listenPieces, sentenceRanges, visibleSectionText } from './readingPieces';
import { useListen } from './useListen';
import { useReadPart, type ReadView } from './useReadPart';
import { WarmUp } from './WarmUp';
import './ReadStage.css';

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Scrolls `element` to the middle of the screen, but only if it isn't comfortably in view already. */
function bringIntoView(element: Element) {
  if (typeof element.scrollIntoView !== 'function') return;
  const rect = element.getBoundingClientRect();
  const height = window.innerHeight || document.documentElement.clientHeight;
  // Room for the sticky header above and the action bar below.
  if (rect.top >= 96 && rect.bottom <= height - 128) return;
  element.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
}

/** The Read stage, as LessonPage renders it. */
export function ReadStage() {
  const { t, contentLocale, contentLang } = useI18n();
  const { lesson, readingLevel, setReadingLevel, settings, setListeningSpeed, stageEvent, update } = useLessonPlayer();
  // Without a Watch step the video's key points stay with the reading (folded, at the last part).
  const content = useLessonContent();
  const keyPointsHere = !content.stagesFor(lesson).includes('watch');
  // A preview course's lessons have recordings of their own (src/audio/recordings.ts).
  const { courseId } = content;
  const sections = lesson.read.sections;
  const glossary = lesson.read.glossary;
  const total = sections.length;
  // A preview course's lesson may have no quick check: Read then ends with its last part.
  const hasCheck = lesson.read.checks.length > 0;
  const [requestedView, setView] = useReadPart(total);
  const view = requestedView === 'check' && !hasCheck ? total : requestedView;
  const listenToolId = useId();
  const listenBarId = useId();

  const readingRef = useRef<HTMLDivElement>(null);
  const listenBarRef = useRef<HTMLDivElement>(null);
  const checkHeadingRef = useRef<HTMLHeadingElement>(null);
  /** Plays the recordings (in the page, hidden, so tests can see its speed). */
  const audioRef = useRef<HTMLAudioElement>(null);
  /** True when Listen (not the learner) moved on to the next part: don't move focus. */
  const listenMovedOn = useRef(false);

  // What Listen reads: the part on screen, heading first, then each sentence.
  const section = view === 'check' ? null : sections[view - 1]!;
  const text = section ? visibleSectionText(section, readingLevel) : '';
  const sentences = useMemo(() => sentenceRanges(text), [text]);
  const listenItems = useMemo(() => (section ? listenPieces(section.heading, text, sentences) : []), [section, sentences, text]);
  // Reads in the lesson's language (id-ID for Indonesian lessons), never with another language's voice,
  // with the voice chosen for it in Settings when that is still on this device.
  const speechLang = speechLangFor(contentLocale);
  const { voice, settled: voicesListed } = useListenVoiceState(speechLang, listenVoiceFor(settings, speechLang));
  // The part's recording (null for a language without recordings), and the next part's, to download ahead.
  const partNumber = typeof view === 'number' ? view : 0;
  const recording = useMemo(
    () => (section ? recordingRef(speechLang, sectionKey(lesson.id, readingLevel, partNumber), listenItems, courseId) : null),
    [section, speechLang, lesson.id, readingLevel, partNumber, listenItems, courseId],
  );
  const nextSection = typeof view === 'number' ? sections[view] : undefined;
  const nextRecording = useMemo(() => {
    if (!nextSection) return null;
    const nextText = visibleSectionText(nextSection, readingLevel);
    const nextItems = listenPieces(nextSection.heading, nextText, sentenceRanges(nextText));
    return recordingRef(speechLang, sectionKey(lesson.id, readingLevel, partNumber + 1), nextItems, courseId);
  }, [nextSection, readingLevel, speechLang, lesson.id, partNumber, courseId]);
  const focusListenTool = () => document.getElementById(listenToolId)?.focus();
  const listen = useListen({
    voice,
    items: listenItems,
    itemsKey: `${String(view)}:${readingLevel}`,
    recording,
    next: nextRecording,
    lang: speechLang,
    saveData: isSaveDataOn(settings.saveData),
    media: () => audioRef.current,
    rate: LISTEN_RATES[settings.listeningSpeed],
    onPartEnd: () => {
      if (typeof view === 'number' && view < total) {
        listenMovedOn.current = true;
        setView(view + 1);
        return true;
      }
      // The end of the last part: the bar goes, so focus must not go with it.
      if (listenBarRef.current?.contains(document.activeElement)) focusListenTool();
      return false;
    },
  });
  const { stop: stopListening } = listen;

  // Listen reads the reading only: it stops at the quick check.
  useEffect(() => {
    if (view === 'check') stopListening();
  }, [view, stopListening]);

  // When the part changes (not on first load), bring the new part into view
  // and move focus to its heading, so keyboard and screen-reader users land
  // on what just appeared. When Listen moved on by itself, focus stays put.
  const shownView = useRef<ReadView>(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    const byListen = listenMovedOn.current;
    listenMovedOn.current = false;
    const scrollTarget = view === 'check' ? checkHeadingRef.current?.closest<HTMLElement>('.tw-read-check') : readingRef.current;
    const heading =
      view === 'check' ? checkHeadingRef.current : readingRef.current?.querySelector<HTMLElement>('.tw-reading-h');
    if (scrollTarget && typeof scrollTarget.scrollIntoView === 'function') {
      scrollTarget.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
    if (heading && !byListen) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }, [view]);

  // Keep the piece being read in view, gently: only when it isn't already.
  const reading = listen.current;
  useEffect(() => {
    if (reading === null) return;
    const root = readingRef.current;
    const target = root?.querySelector(reading === 0 ? '.tw-reading-h' : 'mark.tw-speaking');
    if (target) bringIntoView(target);
  }, [reading]);

  if (view === 'check' || !section) {
    return <QuickCheck headingRef={checkHeadingRef} onBack={() => setView(total)} />;
  }

  const part = view;
  const isLast = part === total;
  const listening = listen.state !== 'off';
  const highlight = reading !== null && reading > 0 ? (sentences[reading - 1] ?? null) : null;

  return (
    <div className="tw-read">
      {/* Plays the recordings; never shown (the ListenBar is the controls). Its captions are the
          reading itself: the part on screen, with the sentence being played marked. */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={audioRef} preload="auto" hidden className="tw-read-audio" />

      <LessonEvidence evidence={lesson.evidence} visual={lesson.visual} />
      {/* A course's own activity, where its lesson file puts it (src/lesson/extras.tsx); nothing in Our World. */}
      <LessonSlot name="read:after-evidence" />
      <WarmUp />

      <div ref={readingRef} className="tw-read-part">
        {/* A suggested reading level, at the start of Read only, where Settings turned Suggestions on (src/suggestions/). */}
        {part === 1 && settings.suggestions === true ? <ReadingSuggestion /> : null}
        <div role="toolbar" aria-label={t('lessonPlayer.read.toolsLabel')} className="tw-read-tools">
          {voice || recording ? (
            <ToolToggle
              id={listenToolId}
              icon="Volume2"
              pressed={listening}
              aria-controls={listening ? listenBarId : undefined}
              onClick={() => {
                if (listening) {
                  listen.stop();
                } else {
                  listen.start();
                  track('listen_play', { lessonId: lesson.id });
                }
              }}
            >
              {t('lessonPlayer.read.listen')}
            </ToolToggle>
          ) : null}
          <SegmentedControl
            label={t('lessonPlayer.read.levelLabel')}
            options={levelsOf(sections).map((level) => ({ label: t(LEVEL_WORDS[level]), value: level }))}
            value={readingLevel}
            onChange={(value) => setReadingLevel(value as ReadingLevel)}
          />
        </div>
        {/* English lessons simply hide Listen without a voice or recordings; a translated lesson says why it isn't there. */}
        {!voice && !recording && voicesListed && contentLocale.content ? (
          <p className="tw-read-listen-note">{t('lessonPlayer.read.listenNoVoice')}</p>
        ) : null}
        {listen.unavailable ? (
          <p className="tw-read-listen-note" role="status">
            {t('lessonPlayer.read.listenUnavailable')}
          </p>
        ) : null}

        {listening ? (
          <div ref={listenBarRef} id={listenBarId}>
            <ListenBar
              state={listen.state === 'paused' ? 'paused' : 'playing'}
              speed={settings.listeningSpeed}
              label={t(listen.loading ? 'lessonPlayer.read.listenLoading' : 'lessonPlayer.read.listenLabel', { n: part, total })}
              onPlayPause={() => (listen.state === 'playing' ? listen.pause() : listen.play())}
              onSpeedChange={setListeningSpeed}
              onStop={() => {
                listen.stop();
                focusListenTool();
              }}
            />
          </div>
        ) : null}

        <ReadingCard
          part={t(PART_WORDS[readingLevel], { n: part, total })}
          heading={section.heading}
        >
          {/* Keyed by part and version so open definitions close when either changes. */}
          <ReadingPassage
            key={`${part}-${readingLevel}`}
            text={text}
            glossary={glossary}
            highlight={highlight}
            onWordOpened={(entry) => {
              // "My words" (src/suggestions/): which glossary words this learner opened, saved with the lesson.
              const index = glossary.indexOf(entry);
              if (index < 0) return;
              update((p) => (p.wordsOpened?.includes(index) ? p : { ...p, wordsOpened: [...(p.wordsOpened ?? []), index].sort((a, b) => a - b) }));
            }}
          />
        </ReadingCard>

        {/* A course's second picture, after the last part, which talks about it; nothing in Our World. */}
        {isLast ? <LessonSlot name="read:after-reading" /> : null}

        {glossary.length > 0 ? (
          <LessonDisclosure className="tw-read-keywords-disclosure" icon="Search" summary={t('lessonPlayer.read.keyWords')}>
            <KeyWordsPanel glossary={glossary} />
          </LessonDisclosure>
        ) : null}
        {isLast && keyPointsHere && lesson.watch && lesson.watch.keyPoints.length > 0 ? (
          <LessonDisclosure className="tw-read-learn-more" icon="Lightbulb" summary={t('lessonPlayer.read.learnMore')}>
            <ul className="tw-read-key-points" {...contentLang}>
              {lesson.watch.keyPoints.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </LessonDisclosure>
        ) : null}
      </div>

      <StageActionBar
        back={part > 1 ? t('lessonPlayer.read.backPart', { n: part - 1 }) : null}
        onBack={part > 1 ? () => setView(part - 1) : undefined}
        {...(isLast && !hasCheck
          ? // No quick check: the last part's Next finishes Read and goes on, like the quick check's Continue.
            { onNext: () => stageEvent({ stage: 'read', kind: 'continue' }) }
          : {
              next: isLast ? t('lessonPlayer.read.nextCheck') : t('lessonPlayer.read.nextPart', { n: part + 1 }),
              nextStep: null,
              onNext: () => setView(isLast ? 'check' : part + 1),
            })}
        helper={hasGlossaryTerms(text, glossary, contentLocale.code) ? t('lessonPlayer.read.glossaryHelper') : undefined}
      />
    </div>
  );
}
