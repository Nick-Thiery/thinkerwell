/**
 * The typed on-device storage API. Everything is kept in IndexedDB on this
 * device. Nothing in it is ever sent anywhere, except the pilot measurement
 * events (src/measurement), which are a separate, off-by-default queue made
 * of codes, counts and answers to choice questions, never anything stored
 * here.
 *
 *   const store = await getStore();
 *   const learners = await store.listLearners();
 */
import { deleteDB, type IDBPDatabase } from 'idb';
import { isReadingLevel } from '../content/readingLevels';
import { LOCALE_CODE_PATTERN } from '../i18n/locales';
import { DB_NAME, openThinkerwellDb, SETTINGS_KEY, type ThinkerwellDB } from './db';
import { announceSettings } from './settingsEvents';
import { planImport, type ImportSummary, type LearnerOnDevice } from './mergeWork';
import { forgetAllUnsavedProgress, recoverUnsavedProgress } from './unsavedProgress';
import type { LearnerWork } from './workFile';
import {
  DEFAULT_SETTINGS,
  LEARNER_COLOURS,
  type DeviceSettings,
  type Learner,
  type LessonProgress,
  type NewLearner,
  type QuizAttempt,
  type Recording,
  type SectionQuizRecord,
  type SettingsPatch,
  type StageId,
} from './types';

export interface ThinkerwellStore {
  // Learners
  /** Every learner on this device, oldest first. */
  listLearners(): Promise<Learner[]>;
  getLearner(id: string): Promise<Learner | undefined>;
  /** Trims the name; throws if it is empty. Drops a blank class code. Throws for a language that isn't a language code. */
  addLearner(input: NewLearner): Promise<Learner>;
  /**
   * Throws if the learner doesn't exist. A blank or undefined classCode
   * removes it; a null language removes the learner's choice, so the
   * device's applies again.
   */
  updateLearner(id: string, patch: LearnerPatch): Promise<Learner>;
  /** Deletes the learner and all their progress, quiz attempts and recordings, all or nothing. */
  removeLearner(id: string): Promise<void>;

  // Progress
  getProgress(learnerId: string, lessonId: string): Promise<LessonProgress | undefined>;
  listProgress(learnerId: string): Promise<LessonProgress[]>;
  /** The lesson this learner worked on most recently, for "Continue". */
  getLatestProgress(learnerId: string): Promise<LessonProgress | undefined>;
  /**
   * Read-modify-write in one transaction. `update` gets the saved progress (or
   * an empty record) and returns the new one; it must not be async.
   */
  updateProgress(
    learnerId: string,
    lessonId: string,
    update: (current: LessonProgress) => LessonProgress,
  ): Promise<LessonProgress>;
  /**
   * Writes a whole record in a single request, issued before this returns
   * (no read first), and asks the browser to commit it at once. For the
   * lesson player's last-moment save on pagehide, when the page may be gone
   * before a read could come back; the caller must hold the full, current
   * record. Everywhere else use updateProgress.
   */
  putProgress(record: LessonProgress): Promise<LessonProgress>;
  /** Adds the stage to stagesDone once, keeping the order stages were finished in. */
  markStageDone(learnerId: string, lessonId: string, stage: StageId): Promise<LessonProgress>;
  setCurrentStage(learnerId: string, lessonId: string, stage: StageId): Promise<LessonProgress>;

  // Section checks
  getQuizRecord(learnerId: string, sectionId: string): Promise<SectionQuizRecord | undefined>;
  listQuizRecords(learnerId: string): Promise<SectionQuizRecord[]>;
  /** Keeps this attempt as the latest, and as the best if it scores at least as well. */
  recordQuizAttempt(learnerId: string, sectionId: string, attempt: QuizAttempt): Promise<SectionQuizRecord>;

  // Recordings (latest clip only, never uploaded)
  getRecording(learnerId: string, lessonId: string): Promise<Recording | undefined>;
  saveRecording(learnerId: string, lessonId: string, blob: Blob, durationMs: number): Promise<Recording>;
  deleteRecording(learnerId: string, lessonId: string): Promise<void>;

  // Moving work between devices (./workFile.ts, ./mergeWork.ts)
  /**
   * Learners with their lesson work and section checks, read in one go, for
   * a work file: the learners with these ids, or everyone when `ids` is
   * undefined, oldest first. No recordings, settings or current learner.
   */
  exportWork(ids?: readonly string[]): Promise<LearnerWork[]>;
  /**
   * Adds the learners from a checked work file who aren't on this device and
   * combines the work of those who are (./mergeWork.ts), all in one
   * transaction: if any write fails, nothing changes. Writes only what
   * would change, so loading the same file twice changes nothing the
   * second time. The current learner is left as it is.
   */
  importWork(work: readonly LearnerWork[]): Promise<ImportSummary>;

  // Device settings
  /** Stored settings over the defaults, so settings added later get their default. */
  getSettings(): Promise<DeviceSettings>;
  /** Merges the patch in (partner options merged key by key) and returns the result. */
  updateSettings(patch: SettingsPatch): Promise<DeviceSettings>;
  /**
   * Read-modify-write in one transaction: `change` gets the saved settings and
   * returns the patch to merge in; it must not be async. For settings two
   * parts of the app may change at once (online classes, src/classes/).
   */
  changeSettings(change: (current: DeviceSettings) => SettingsPatch): Promise<DeviceSettings>;

  // Device values
  /** The current learner, or null if none is set or that learner was removed. */
  getCurrentLearnerId(): Promise<string | null>;
  /** Throws if the learner doesn't exist. null means nobody ("Just look around"). */
  setCurrentLearnerId(id: string | null): Promise<void>;

  close(): void;
}

/** What updateLearner() can change. */
export type LearnerPatch = Partial<Pick<Learner, 'name' | 'colour' | 'classCode' | 'readingLevel' | 'suggestions' | 'words' | 'startingCheck'>> & {
  language?: string | null;
};

const now = (): string => new Date().toISOString();

/** A fresh progress record for a lesson nobody has started yet. */
export function emptyProgress(learnerId: string, lessonId: string): LessonProgress {
  const time = now();
  return {
    learnerId,
    lessonId,
    stagesDone: [],
    currentStage: 'read',
    warmUpAnswer: null,
    checkAnswers: {},
    writing: { text: '', planning: {}, selfCheck: {}, exampleShown: false },
    speak: { practisedHow: null },
    watch: { beforeAnswer: '', afterAnswer: '', readInstead: false },
    reflections: {},
    startedAt: time,
    updatedAt: time,
    completedAt: null,
  };
}

/** DEFAULT_SETTINGS with whatever is stored on top, partner options merged key by key. */
function mergeSettings(base: DeviceSettings, patch: SettingsPatch | undefined): DeviceSettings {
  if (!patch) return { ...base, partner: { ...base.partner } };
  return {
    ...base,
    ...patch,
    partner: { ...base.partner, ...patch.partner },
  };
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('A learner needs a name.');
  return trimmed;
}

function checkLanguage(language: string): void {
  if (!LOCALE_CODE_PATTERN.test(language)) throw new Error(`Not a language code: ${language}`);
}

function checkColour(colour: string): void {
  if (!(LEARNER_COLOURS as readonly string[]).includes(colour)) {
    throw new Error(`Unknown learner colour: ${colour}`);
  }
}

/** Keys from IDBKeyRange.only(learnerId) in a byLearner index. */
function learnerRange(learnerId: string): IDBKeyRange {
  return IDBKeyRange.only(learnerId);
}

/** Every [learnerId, updatedAt] key for one learner in byLearnerUpdated. */
function learnerUpdatedRange(learnerId: string): IDBKeyRange {
  // Arrays sort after strings in IndexedDB, so [learnerId, []] is above every [learnerId, '<date>'].
  return IDBKeyRange.bound([learnerId], [learnerId, []]);
}

function createStore(db: IDBPDatabase<ThinkerwellDB>): ThinkerwellStore {
  async function updateProgress(
    learnerId: string,
    lessonId: string,
    update: (current: LessonProgress) => LessonProgress,
  ): Promise<LessonProgress> {
    const tx = db.transaction('progress', 'readwrite');
    const current = (await tx.store.get([learnerId, lessonId])) ?? emptyProgress(learnerId, lessonId);
    const next: LessonProgress = { ...update(current), learnerId, lessonId, updatedAt: now() };
    await Promise.all([tx.store.put(next), tx.done]);
    return next;
  }

  return {
    async listLearners() {
      return db.getAllFromIndex('learners', 'byCreatedAt');
    },

    async getLearner(id) {
      return db.get('learners', id);
    },

    async addLearner(input) {
      checkColour(input.colour);
      if (input.language !== undefined) checkLanguage(input.language);
      const learner: Learner = {
        id: crypto.randomUUID(),
        name: cleanName(input.name),
        colour: input.colour,
        createdAt: now(),
      };
      const classCode = input.classCode?.trim();
      if (classCode) learner.classCode = classCode;
      if (input.language !== undefined) learner.language = input.language;
      await db.add('learners', learner);
      return learner;
    },

    async updateLearner(id, patch) {
      // Check the patch first, so a bad one never opens a transaction.
      const name = patch.name === undefined ? undefined : cleanName(patch.name);
      if (patch.colour !== undefined) checkColour(patch.colour);
      if (patch.readingLevel !== undefined && !isReadingLevel(patch.readingLevel)) {
        throw new Error(`Unknown reading level: ${String(patch.readingLevel)}`);
      }
      if (typeof patch.language === 'string') checkLanguage(patch.language);
      const tx = db.transaction('learners', 'readwrite');
      const current = await tx.store.get(id);
      if (!current) throw new Error(`No learner with id ${id}`);
      const next: Learner = { ...current };
      if (name !== undefined) next.name = name;
      if (patch.colour !== undefined) next.colour = patch.colour;
      if (patch.readingLevel !== undefined) next.readingLevel = patch.readingLevel;
      if (patch.language === null) delete next.language;
      else if (patch.language !== undefined) next.language = patch.language;
      if (patch.suggestions !== undefined) next.suggestions = patch.suggestions;
      if (patch.words !== undefined) next.words = patch.words;
      if (patch.startingCheck !== undefined) next.startingCheck = patch.startingCheck;
      if ('classCode' in patch) {
        const classCode = patch.classCode?.trim();
        if (classCode) next.classCode = classCode;
        else delete next.classCode;
      }
      await Promise.all([tx.store.put(next), tx.done]);
      return next;
    },

    async removeLearner(id) {
      const tx = db.transaction(['learners', 'progress', 'quizAttempts', 'recordings', 'device'], 'readwrite');
      const progress = tx.objectStore('progress');
      const quizAttempts = tx.objectStore('quizAttempts');
      const recordings = tx.objectStore('recordings');
      const device = tx.objectStore('device');
      const range = learnerRange(id);

      async function deleteAll(): Promise<void> {
        const [progressKeys, quizKeys, recordingKeys, currentId] = await Promise.all([
          progress.index('byLearner').getAllKeys(range),
          quizAttempts.index('byLearner').getAllKeys(range),
          recordings.index('byLearner').getAllKeys(range),
          device.get('currentLearnerId'),
        ]);
        // Every request is tracked (and marked handled) as it is made, so if a
        // later one throws, the earlier ones' abort errors aren't left unhandled.
        const requests: Promise<unknown>[] = [];
        const track = (request: Promise<unknown>): void => {
          request.catch(() => undefined);
          requests.push(request);
        };
        track(tx.objectStore('learners').delete(id));
        for (const key of progressKeys) track(progress.delete(key));
        for (const key of quizKeys) track(quizAttempts.delete(key));
        for (const key of recordingKeys) track(recordings.delete(key));
        if (currentId === id) track(device.put(null, 'currentLearnerId'));
        await Promise.all(requests);
      }

      const work = (async () => {
        try {
          await deleteAll();
        } catch (error) {
          // A failed request aborts the transaction on its own; anything else
          // (a throw before a request was made) must abort it here, so nothing is deleted.
          try {
            tx.abort();
          } catch {
            // Already aborted or finished.
          }
          throw error;
        }
      })();

      await Promise.all([work, tx.done]);
      // And any last-moment copy of their work kept outside IndexedDB.
      forgetAllUnsavedProgress(id);
    },

    async getProgress(learnerId, lessonId) {
      return db.get('progress', [learnerId, lessonId]);
    },

    async listProgress(learnerId) {
      return db.getAllFromIndex('progress', 'byLearner', learnerRange(learnerId));
    },

    async getLatestProgress(learnerId) {
      const cursor = await db
        .transaction('progress')
        .store.index('byLearnerUpdated')
        .openCursor(learnerUpdatedRange(learnerId), 'prev');
      return cursor?.value;
    },

    updateProgress,

    putProgress(record) {
      const next: LessonProgress = { ...record, updatedAt: now() };
      const tx = db.transaction('progress', 'readwrite');
      const put = tx.store.put(next);
      // Not every IndexedDB has commit(); without it the transaction still commits on its own.
      if (typeof tx.commit === 'function') tx.commit();
      return Promise.all([put, tx.done]).then(() => next);
    },

    async markStageDone(learnerId, lessonId, stage) {
      return updateProgress(learnerId, lessonId, (current) =>
        current.stagesDone.includes(stage) ? current : { ...current, stagesDone: [...current.stagesDone, stage] },
      );
    },

    async setCurrentStage(learnerId, lessonId, stage) {
      return updateProgress(learnerId, lessonId, (current) => ({ ...current, currentStage: stage }));
    },

    async getQuizRecord(learnerId, sectionId) {
      return db.get('quizAttempts', [learnerId, sectionId]);
    },

    async listQuizRecords(learnerId) {
      return db.getAllFromIndex('quizAttempts', 'byLearner', learnerRange(learnerId));
    },

    async recordQuizAttempt(learnerId, sectionId, attempt) {
      const tx = db.transaction('quizAttempts', 'readwrite');
      const current = await tx.store.get([learnerId, sectionId]);
      const record: SectionQuizRecord = current
        ? {
            learnerId,
            sectionId,
            // On a tie the newer attempt becomes the best.
            best: attempt.score >= current.best.score ? attempt : current.best,
            latest: attempt,
            attempts: current.attempts + 1,
          }
        : { learnerId, sectionId, best: attempt, latest: attempt, attempts: 1 };
      await Promise.all([tx.store.put(record), tx.done]);
      return record;
    },

    async getRecording(learnerId, lessonId) {
      return db.get('recordings', [learnerId, lessonId]);
    },

    async saveRecording(learnerId, lessonId, blob, durationMs) {
      const recording: Recording = {
        learnerId,
        lessonId,
        blob,
        mimeType: blob.type,
        durationMs,
        createdAt: now(),
      };
      // put() replaces any earlier clip: one per learner and lesson.
      await db.put('recordings', recording);
      return recording;
    },

    async deleteRecording(learnerId, lessonId) {
      await db.delete('recordings', [learnerId, lessonId]);
    },

    async exportWork(ids) {
      const tx = db.transaction(['learners', 'progress', 'quizAttempts']);
      const everyone = await tx.objectStore('learners').index('byCreatedAt').getAll();
      const chosen = ids === undefined ? everyone : everyone.filter((learner) => ids.includes(learner.id));
      return Promise.all(
        chosen.map(async (learner): Promise<LearnerWork> => {
          const range = learnerRange(learner.id);
          const [progress, quizAttempts] = await Promise.all([
            tx.objectStore('progress').index('byLearner').getAll(range),
            tx.objectStore('quizAttempts').index('byLearner').getAll(range),
          ]);
          return { learner, progress, quizAttempts };
        }),
      );
    },

    async importWork(work) {
      const tx = db.transaction(['learners', 'progress', 'quizAttempts'], 'readwrite');
      const learners = tx.objectStore('learners');
      const progress = tx.objectStore('progress');
      const quizAttempts = tx.objectStore('quizAttempts');

      async function readAndWrite(): Promise<ImportSummary> {
        // What this device has for each learner in the file, read in the
        // same transaction as the writes, so nothing can change in between.
        const onDevice = new Map<string, LearnerOnDevice>();
        await Promise.all(
          work.map(async ({ learner }) => {
            const here = await learners.get(learner.id);
            if (!here) return;
            const range = learnerRange(learner.id);
            const [progressHere, quizHere] = await Promise.all([
              progress.index('byLearner').getAll(range),
              quizAttempts.index('byLearner').getAll(range),
            ]);
            onDevice.set(learner.id, { learner: here, progress: progressHere, quizAttempts: quizHere });
          }),
        );
        const plan = planImport(work, onDevice);
        // As in removeLearner: every request is tracked (and marked handled)
        // as it is made, so a later one throwing leaves no unhandled errors.
        const requests: Promise<unknown>[] = [];
        const track = (request: Promise<unknown>): void => {
          request.catch(() => undefined);
          requests.push(request);
        };
        // put, not add: a learner already on this device comes back with merged answers to suggestions and "My words".
        for (const learner of plan.learners) track(learners.put(learner));
        for (const record of plan.progress) track(progress.put(record));
        for (const record of plan.quizAttempts) track(quizAttempts.put(record));
        await Promise.all(requests);
        return plan.summary;
      }

      const done = (async () => {
        try {
          return await readAndWrite();
        } catch (error) {
          // A failed request aborts the transaction on its own; anything else
          // (a throw before a request was made) must abort it here, so nothing is written.
          try {
            tx.abort();
          } catch {
            // Already aborted or finished.
          }
          throw error;
        }
      })();

      const [summary] = await Promise.all([done, tx.done]);
      return summary;
    },

    async getSettings() {
      return mergeSettings(DEFAULT_SETTINGS, await db.get('settings', SETTINGS_KEY));
    },

    async updateSettings(patch) {
      const tx = db.transaction('settings', 'readwrite');
      const current = mergeSettings(DEFAULT_SETTINGS, await tx.store.get(SETTINGS_KEY));
      const next = mergeSettings(current, patch);
      await Promise.all([tx.store.put(next, SETTINGS_KEY), tx.done]);
      announceSettings(next);
      return next;
    },

    async changeSettings(change) {
      const tx = db.transaction('settings', 'readwrite');
      const current = mergeSettings(DEFAULT_SETTINGS, await tx.store.get(SETTINGS_KEY));
      const next = mergeSettings(current, change(current));
      await Promise.all([tx.store.put(next, SETTINGS_KEY), tx.done]);
      announceSettings(next);
      return next;
    },

    async getCurrentLearnerId() {
      const tx = db.transaction(['device', 'learners']);
      const id = await tx.objectStore('device').get('currentLearnerId');
      if (typeof id !== 'string') return null;
      const learner = await tx.objectStore('learners').get(id);
      return learner ? id : null;
    },

    async setCurrentLearnerId(id) {
      const tx = db.transaction(['device', 'learners'], 'readwrite');
      if (id !== null && !(await tx.objectStore('learners').get(id))) {
        throw new Error(`No learner with id ${id}`);
      }
      await Promise.all([tx.objectStore('device').put(id, 'currentLearnerId'), tx.done]);
    },

    close() {
      db.close();
    },
  };
}

/**
 * Opens a store on its own connection. The app uses getStore() instead; this
 * is for tests and tools. `onClose` runs if the connection closes on its own
 * (another tab upgrading the database, or the browser ending it).
 */
export async function openStore(name: string = DB_NAME, onClose?: () => void): Promise<ThinkerwellStore> {
  const db = await openThinkerwellDb(name, onClose ? { onClose } : {});
  return createStore(db);
}

let singleton: Promise<ThinkerwellStore> | undefined;

/**
 * The app-wide store, opened the first time it is asked for. If opening fails
 * (IndexedDB blocked or broken) the next call tries again. Before it is
 * handed out, any lesson work a page kept as a last-moment copy because it
 * went away before its save landed is written back (./unsavedProgress.ts),
 * so every reader sees it.
 */
export function getStore(): Promise<ThinkerwellStore> {
  if (!singleton) {
    const opening: Promise<ThinkerwellStore> = openStore(DB_NAME, () => {
      // The connection closed on its own; open a new one next time.
      if (singleton === opening) singleton = undefined;
    }).then(async (store) => {
      await recoverUnsavedProgress(store);
      return store;
    });
    singleton = opening;
    opening.catch(() => {
      if (singleton === opening) singleton = undefined;
    });
  }
  return singleton;
}

/** Closes the app-wide store if it is open. The next getStore() opens it again. */
async function closeSingleton(): Promise<void> {
  const current = singleton;
  singleton = undefined;
  if (!current) return;
  try {
    (await current).close();
  } catch {
    // It never opened, so there is nothing to close.
  }
}

/**
 * Whether on-device storage works here. Some private windows block IndexedDB;
 * the app then offers "Just look around" only.
 */
export async function isStorageAvailable(): Promise<boolean> {
  try {
    if (typeof indexedDB === 'undefined') return false;
    await getStore();
    return true;
  } catch {
    return false;
  }
}

/**
 * Asks the browser to keep this site's data even when the device runs low on
 * space, so learners' work isn't cleared. Returns whether storage is persistent.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/**
 * Removes everything Thinkerwell stored on this device: every learner, all
 * their work and recordings, and the settings. Cannot be undone.
 */
export async function deleteAllData(name: string = DB_NAME): Promise<void> {
  if (name === DB_NAME) {
    await closeSingleton();
    forgetAllUnsavedProgress();
  }
  await deleteDB(name, {
    blocked() {
      // Another tab has it open; that tab closes its connection in `blocking`.
      console.warn('Thinkerwell storage: waiting for other tabs to close before removing everything.');
    },
  });
  // Pilot results waiting to be sent go too (src/measurement/queue.ts, QUEUE_DB_NAME; a test keeps the names equal).
  if (name === DB_NAME) await deleteDB('thinkerwell-measurement');
}
