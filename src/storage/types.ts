/**
 * What Thinkerwell keeps on the device, in IndexedDB. Nothing here leaves the
 * device in phase 1. Dates are ISO 8601 strings (new Date().toISOString()).
 *
 * Stores (see ./db.ts for keys, indexes and migrations):
 *   learners      key id                       one per learner on this device
 *   progress      key [learnerId, lessonId]    one per learner and lesson
 *   quizAttempts  key [learnerId, sectionId]   best and latest section check per learner and section
 *   recordings    key [learnerId, lessonId]    the latest Speak clip only
 *   settings      key 'device'                 one record of device settings
 *   device        key name                     device-level values (current learner, ...)
 *
 * The journal is built from progress (writing and reflections); it is not stored separately.
 *
 * When you change these shapes, bump DB_VERSION in ./db.ts and add a migration.
 * Learner, LessonProgress and SectionQuizRecord also travel in work files
 * (Settings, "Move work to another device"): update the checker in
 * ./workFile.ts, the merge rules in ./mergeWork.ts, and WORK_FILE_VERSION if
 * the file's shape changes.
 */
import type { ShareKind } from '../classes/sharing';
import type { ReadingLevel } from '../content/readingLevels';
import type { SectionId } from '../content/schema';
import type { StageId } from '../content/stages';

export type { ReadingLevel, SectionId, StageId };

/**
 * Avatar colours a learner can pick on the NewLearner panel, matching the
 * design system's tw-tone-* classes: Yellow (lemon), Sand (history), Green
 * (geography), Blue (civics), White (paper), exactly as
 * docs/screens/NewLearner.dc.html offers them.
 *
 * The brand book (docs/design-system/README.md) actually lists "learner
 * avatars" as a `lavender` use, and keeps the four section tints
 * (`sec-history`, `sec-geography`, `sec-culture`, `sec-civics`) for section
 * places only, "always beside the section's icon and name" — lavender, not
 * a section tint, is its answer for avatars. NewLearner.dc.html instead
 * reuses lemon, three of the four section tints and paper, and leaves
 * lavender and the "culture" tint out. This file follows the screen, as a
 * deliberate, narrow, RECORDED exception (CLAUDE.md and docs/PRODUCT.md's
 * phase 3 decisions): a learner's own avatar colour is not "in a section
 * place" the way a lesson card or section header is, so seeing it away from
 * that section's icon and name reads as a colour choice, not a mislabelled
 * section. This is still open for Justin and Nick to confirm or revert to
 * the brand book's lavender-avatars rule.
 */
export const LEARNER_COLOURS = ['lemon', 'history', 'geography', 'civics', 'paper'] as const;
export type LearnerColour = (typeof LEARNER_COLOURS)[number];

export interface Learner {
  /** Random id (crypto.randomUUID()). */
  id: string;
  /** The name or nickname the learner typed. Never required to be a real name. */
  name: string;
  colour: LearnerColour;
  createdAt: string;
  /** Optional class code linking the learner to a partner group, e.g. "ABC-07". */
  classCode?: string;
  /**
   * The reading level this learner last chose in a lesson (Standard or
   * Simpler). Missing until they choose: the device's
   * settings.preferredReadingLevel applies until then. Optional, so learners
   * saved before phase 4 need no migration.
   */
  readingLevel?: ReadingLevel;
  /**
   * The language this learner sees the interface in (a code from
   * src/i18n/locales.ts). Missing until they choose one: the device's
   * settings.language applies until then. A code that isn't offered (not
   * ready in this version) is ignored, never an error. Optional, so
   * learners saved before it existed need no migration.
   */
  language?: string;
  /**
   * What this learner said to a suggestion (docs/content/PERSONALIZATION_SPEC.md),
   * by its key ("reading:simpler", "look:evidence"): "Use it" or "No
   * thanks", when, and how many lessons they had finished then, so the same
   * suggestion waits a few lessons before it comes back. Missing until they
   * answer one; optional, so no migration. In the work file; merged per key,
   * the later answer winning.
   */
  suggestions?: Record<string, SuggestionResponse>;
  /**
   * "My words" (src/suggestions/): each glossary word this learner reviewed,
   * by "<lessonId>:<index>", with its box (1 to 5: how well they know it)
   * and when it is next due. Missing until they review one; optional, so no
   * migration. In the work file; merged per word, the later due date winning.
   */
  words?: Record<string, WordReview>;
  /**
   * The optional starting check (src/suggestions/startingCheck.ts): the
   * first and latest attempts, and how many there were. Missing until the
   * learner finishes one; optional, so no migration. In the work file;
   * merged by keeping the earlier first, the later latest and the larger
   * count.
   */
  startingCheck?: StartingCheckRecord;
}

/** One finished starting check: the option chosen per question id (in the content file's order), and when. */
export interface StartingCheckAttempt {
  answers: Record<string, number>;
  finishedAt: string;
}

export interface StartingCheckRecord {
  first: StartingCheckAttempt;
  latest: StartingCheckAttempt;
  attempts: number;
}

/** Where one word stands in "My words": a box from 1 (new) to 5 (known), and when to see it again. */
export interface WordReview {
  box: number;
  due: string;
}

/** A learner's answer to one suggestion. */
export interface SuggestionResponse {
  response: 'took' | 'no-thanks';
  at: string;
  /** Lessons this learner had finished when they answered. */
  lessonsDone: number;
}

/** What addLearner() needs; id and createdAt are filled in. */
export interface NewLearner {
  name: string;
  colour: LearnerColour;
  classCode?: string;
  /** Only when a language other than the device's was chosen. */
  language?: string;
}

/** A saved answer to one quick-check question, keyed by the question's index in lesson.read.checks. */
export type CheckAnswer =
  | {
      type: 'choice';
      /** Index of the chosen option in the content file's order (not the shuffled order). */
      selected: number;
      correct: boolean;
      /** How many times the learner has answered (checks can be retried freely). */
      tries: number;
    }
  | { type: 'think'; text: string };

export interface WritingProgress {
  /** The learner's answer to write.prompt. */
  text: string;
  /** Planning notes, keyed by index in write.planningBoxes. */
  planning: Record<number, string>;
  /** Self-check ticks, keyed by index in write.selfCheck. */
  selfCheck: Record<number, boolean>;
  /** True once the example answer has been shown. */
  exampleShown: boolean;
}

export interface SpeakProgress {
  /** Index into course.json practiceOptions ("I practised with a partner", ...), or null. */
  practisedHow: number | null;
}

export interface WatchProgress {
  beforeAnswer: string;
  afterAnswer: string;
  /** True if the learner used the written version ("Read instead"). */
  readInstead: boolean;
}

/**
 * A lesson's hands-on activity (a Digital World lesson,
 * docs/content/DIGITAL_WORLD_SPEC.md 5.2): what the learner chose or wrote,
 * keyed by the activity's own ids, and what they opened or finished. Only
 * a lesson with an activity has it. Optional, so records saved before it
 * existed, and every Our World lesson, need no migration (DB_VERSION is
 * unchanged). Work files leave it out: ./workFile.ts keeps only the fields
 * it knows, and no Digital World lesson moves between devices yet.
 */
export interface ActivityProgress {
  /** A choice (a group id, an option's index) or a piece of writing, by item, question or step id. */
  answers: Record<string, string>;
  /** Ids of what was opened, tapped or finished (sources, chart views, message parts, rounds), once each, in order. */
  seen: string[];
}

/** One learner's work on one lesson. */
export interface LessonProgress {
  learnerId: string;
  lessonId: string;
  /** Stages the learner has finished, in the order they finished them. */
  stagesDone: StageId[];
  /** Where the learner is now (for "Continue"). */
  currentStage: StageId;
  warmUpAnswer: string | null;
  /** Quick-check answers keyed by index in lesson.read.checks. */
  checkAnswers: Record<number, CheckAnswer>;
  writing: WritingProgress;
  speak: SpeakProgress;
  watch: WatchProgress;
  /** Reflections keyed by index in lesson.reflect.prompts. */
  reflections: Record<number, string>;
  startedAt: string;
  updatedAt: string;
  /** Set when the required reflect prompt is answered. */
  completedAt: string | null;
  /** The lesson's activity, if it has one and the learner has started it. */
  activity?: ActivityProgress;
  /**
   * The reading level the learner had on screen when Read first counted as
   * done. Optional, saved once and never changed, so older records read as
   * "not known". Kept for the planned Suggestions feature
   * (docs/content/PERSONALIZATION_SPEC.md); nothing shows it yet.
   */
  readLevel?: ReadingLevel;
  /**
   * The glossary words the learner opened in this lesson, by their index in
   * read.glossary (the same in every language), for "My words"
   * (src/suggestions/). Optional; no migration. In the work file, merged
   * as the words opened on either side.
   */
  wordsOpened?: number[];
  /**
   * How many steps of "Give me a hint" were opened per quick-check question
   * (by its index in read.checks, like checkAnswers). Optional; no
   * migration. A question right the first time with a hint open tells the
   * learner model nothing either way (src/suggestions/observations.ts). In
   * the work file, merged as the larger number.
   */
  hintsOpened?: Record<number, number>;
}

/** One go at a section check. */
export interface QuizAttempt {
  /** Chosen option index per question, keyed by question id (question ids come with content/quizzes in phase 7). */
  answers: Record<string, number>;
  score: number;
  total: number;
  finishedAt: string;
}

/** Section-check results for one learner and section: the best and the latest attempt. */
export interface SectionQuizRecord {
  learnerId: string;
  /** Our World's (history, …) or a preview course's (evidence-and-connections, …). */
  sectionId: string;
  best: QuizAttempt;
  latest: QuizAttempt;
  attempts: number;
}

/** The latest Speak recording for one learner and lesson. Never uploaded. */
export interface Recording {
  learnerId: string;
  lessonId: string;
  blob: Blob;
  mimeType: string;
  durationMs: number;
  createdAt: string;
}

export type ListeningSpeed = 'slow' | 'normal';

/**
 * What the browser said when asked whether it can turn English speech into
 * text on the device (SpeechRecognition.available({ processLocally: true })):
 * 'available' now, 'downloadable' or 'downloading' after a language pack
 * download, 'unavailable', or 'unsupported' where the browser has no
 * on-device option at all.
 */
export type OnDeviceSpeechStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported';

/** The result of "Check this device" on the Settings page. */
export interface SpeechCheck {
  status: OnDeviceSpeechStatus;
  /** When the check ran. */
  checkedAt: string;
}

/**
 * The voice an educator chose for Listen in one lesson language (Settings,
 * "Listen voice"): what the browser calls it, so it can be found again
 * among the device's voices (src/speech/voices.ts).
 */
export interface ListenVoiceChoice {
  name: string;
  voiceURI: string;
  lang: string;
}

/** Per-device settings (shared by everyone who uses this device). */
export interface DeviceSettings {
  /**
   * "Save data" (Settings): videos off, so Watch opens on the written
   * version. true or false once someone chooses; null until then, when the
   * browser's own data-saver hint decides (src/offline/saveData.ts).
   */
  saveData: boolean | null;
  listeningSpeed: ListeningSpeed;
  preferredReadingLevel: ReadingLevel;
  /** Options a partner organisation turns on. All off by default. */
  partner: {
    /** Allow "Say it" to use a browser speech service that may send audio online. */
    allowOnlineDictation: boolean;
    /**
     * "Share pilot results" (Settings): an educator turned on sending the
     * pilot measurement events for learners who use a pilot code. Off when
     * missing. Needs organisationCode too (src/measurement/gate.ts; consent
     * first: docs/notes/pilot-measurement.md). Optional, so records saved
     * before it existed need no migration.
     */
    sharePilotResults?: boolean;
    /** The organisation's code, like "help-jakarta", given by Thinkerwell; see sharePilotResults. */
    organisationCode?: string;
  };
  /**
   * The last "Check this device" an educator ran in Settings, or null until
   * someone runs it. Lessons offer on-device Say it only when this says
   * 'available': they never ask the browser themselves, because asking
   * crashed the tab in some browsers (docs/notes/phase-5.md). Records saved
   * before this setting existed get null from getSettings(), so it needs no
   * migration.
   */
  speechCheck: SpeechCheck | null;
  /**
   * The same check for Say it in another lesson language (Indonesian), by
   * its speech tag ("id-ID"): src/speech/language.ts. Missing until an
   * educator checks; records saved before it existed need no migration.
   */
  speechChecks?: Record<string, SpeechCheck>;
  /**
   * The voice Listen reads with, chosen in Settings, by the lessons'
   * language ("en", "id"): src/speech/language.ts. A language with no entry
   * is "Automatic", the best voice on the device. Missing until an educator
   * chooses; records saved before it existed need no migration.
   */
  listenVoices?: Record<string, ListenVoiceChoice>;
  /**
   * The interface language for the home screen, anyone looking around and
   * any learner who hasn't chosen one (a code from src/i18n/locales.ts), or
   * null for English. Records saved before this setting existed get null
   * from getSettings(), so it needs no migration.
   */
  language: string | null;
  /**
   * "Show suggestions to learners" (Settings): the on-device Suggestions
   * (docs/content/PERSONALIZATION_SPEC.md) show only where an educator
   * turned this on. Missing means off; no migration.
   */
  suggestions?: boolean;
  /**
   * Preview courses this device shows (src/content/courses.ts): a draft
   * course is hidden everywhere until someone visits its hidden address
   * (/preview/digital-world), and again once they turn it off. Missing or
   * empty for every other device; records saved before it existed need no
   * migration.
   */
  previewCourses?: string[];
  /**
   * What a reviewer of local-language Watch videos has said on this device
   * (/review/videos, src/courses/video-review/): their name, and for each
   * "<lang>/<lesson>" ("id/L05") their answer and comment. Only on a device
   * someone reviewed on; never sent anywhere (they copy it and send it
   * themselves), not in the work file. Missing everywhere else; no migration.
   */
  videoReview?: {
    reviewer?: string;
    answers: Record<string, { decision?: 'use' | 'change' | 'no'; comment?: string }>;
  };
  /**
   * Online classes (docs/notes/online-classes.md): each learner on this
   * device who joined one, by the device's learner id. Missing everywhere
   * no one joined; records saved before it existed need no migration. Not
   * in the work file.
   */
  classLinks?: Record<string, ClassLink>;
  /**
   * Learners who stopped sharing or were removed from this device, whose
   * data the server hasn't yet been told to delete (sent with the next sync).
   */
  classRemovals?: Array<{ id: string; secret: string }>;
}

/**
 * A learner's place in an online class (docs/notes/online-classes.md), made
 * when they tap "Join this class" with a code an organisation gave them. The
 * device sends their progress to Thinkerwell's server under `id` and
 * `secret` (src/classes/runner.ts), and their scores, answers or writing only
 * where the class asks for it and they said yes (src/classes/sharing.ts);
 * never their recordings. The sharing fields are optional: older records read
 * as progress only.
 */
export interface ClassLink {
  /** Random: what the server knows this learner by in this class (not the device's learner id). */
  id: string;
  /** Random; the server keeps only its hash. */
  secret: string;
  /** The class's code ("K7M-Q4P"). */
  code: string;
  className: string;
  orgName: string;
  joinedAt: string;
  /** When the server last took this learner's progress. */
  lastSentAt?: string;
  /** A fingerprint of what was last sent, so nothing unchanged is sent again. */
  lastSentHash?: string;
  /** Set when the teacher removed them or the class closed: nothing more is sent, and Home says so once. */
  ended?: 'removed';
  /** What the class shares besides progress, as the server last said. */
  shares?: ShareKind[];
  /** What this learner said yes to sharing. */
  agreed?: ShareKind[];
  /** What this learner was asked to share and said "Not now" to; they aren't asked again. */
  declined?: ShareKind[];
}

/** A change to the settings: any of them, and for the partner options only the ones that change. */
export type SettingsPatch = Omit<Partial<DeviceSettings>, 'partner'> & { partner?: Partial<DeviceSettings['partner']> };

export const DEFAULT_SETTINGS: DeviceSettings = {
  saveData: null,
  listeningSpeed: 'normal',
  preferredReadingLevel: 'standard',
  partner: { allowOnlineDictation: false },
  speechCheck: null,
  language: null,
};

/** Device-level values in the `device` store, by name. Add new ones here. */
export interface DeviceValues {
  /** The learner using the device now, or null for nobody / "Just look around". */
  currentLearnerId: string | null;
}
export type DeviceKey = keyof DeviceValues;
