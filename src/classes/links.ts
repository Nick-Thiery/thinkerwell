/**
 * Joining an online class, stopping, and what a learner's device sends
 * (docs/notes/online-classes.md). The saved state is the device settings'
 * `classLinks` and `classRemovals` (src/storage/types.ts), changed only in
 * one transaction at a time (store.changeSettings).
 */
import { DEFAULT_COURSE_ID, previewCourseOfLesson } from '../content/courses';
import type { ClassLink, Learner, LessonProgress, ReadingLevel, SectionQuizRecord, ThinkerwellStore } from '../storage';
import { MAX_DAYS_PER_LEARNER, MAX_NICKNAME, type SyncLearner, type SyncStage } from './protocol';
import { MAX_SHARED_TEXT, MAX_SHARED_WRITING, sharedNow, stillToAsk, type SharedData, type ShareKind } from './sharing';

function randomBase64Url(bytes: number): string {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  let text = '';
  for (const byte of data) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function newLinkIdentity(): { id: string; secret: string } {
  return { id: crypto.randomUUID(), secret: randomBase64Url(32) };
}

/**
 * Joins a class: from now on this learner's progress is sent with the next
 * sync, and of what the class shares besides (`found.shares`) only the kinds in
 * `agreed`, which the learner saw and said yes to.
 */
export async function joinClass(
  store: ThinkerwellStore,
  learnerId: string,
  found: { code: string; className: string; orgName: string; shares?: ShareKind[] },
  now = new Date(),
  agreed: readonly ShareKind[] = [],
): Promise<ClassLink> {
  const shares = found.shares ?? [];
  const link: ClassLink = {
    ...newLinkIdentity(),
    code: found.code,
    className: found.className,
    orgName: found.orgName,
    joinedAt: now.toISOString(),
    ...(shares.length > 0
      ? { shares, agreed: shares.filter((kind) => agreed.includes(kind)), declined: shares.filter((kind) => !agreed.includes(kind)) }
      : {}),
  };
  await store.changeSettings((current) => {
    const old = current.classLinks?.[learnerId];
    // Joining another class: the server forgets the old one.
    const removals = old && !old.ended ? [...(current.classRemovals ?? []), { id: old.id, secret: old.secret }] : current.classRemovals;
    return {
      classLinks: { ...current.classLinks, [learnerId]: link },
      classRemovals: removals,
    };
  });
  await store.updateLearner(learnerId, { classCode: found.code });
  return link;
}

/** Stops sharing: nothing more is sent, and the server is told to delete what it has. */
export async function leaveClass(store: ThinkerwellStore, learnerId: string): Promise<void> {
  await store.changeSettings((current) => {
    const links = { ...current.classLinks };
    const old = links[learnerId];
    delete links[learnerId];
    const removals = old && !old.ended ? [...(current.classRemovals ?? []), { id: old.id, secret: old.secret }] : current.classRemovals;
    return { classLinks: links, classRemovals: removals };
  });
  await forgetClassCode(store, learnerId);
}

/**
 * The learner said no to the class whose code they gave (or left it), so
 * their Home stops asking about it. They can type a code again at any time.
 */
export async function forgetClassCode(store: ThinkerwellStore, learnerId: string): Promise<void> {
  await store.updateLearner(learnerId, { classCode: undefined });
}

/**
 * The learner's answer to what their class asks for: yes to every kind it has
 * on, or only progress. "Only progress" also takes back an earlier yes; the
 * next sync then sends none of it, and the server deletes what it had.
 */
export async function answerSharing(store: ThinkerwellStore, learnerId: string, share: 'all' | 'progress'): Promise<void> {
  await store.changeSettings((current) => {
    const link = current.classLinks?.[learnerId];
    if (!link) return {};
    const shares = link.shares ?? [];
    const next: ClassLink = share === 'all' ? { ...link, agreed: shares, declined: [] } : { ...link, agreed: [], declined: shares };
    return { classLinks: { ...current.classLinks, [learnerId]: next } };
  });
}

/** "Not now" to what the class newly asks for: what the learner already shares stays. */
export async function declineSharing(store: ThinkerwellStore, learnerId: string): Promise<void> {
  await store.changeSettings((current) => {
    const link = current.classLinks?.[learnerId];
    if (!link) return {};
    return { classLinks: { ...current.classLinks, [learnerId]: { ...link, declined: [...(link.declined ?? []), ...stillToAsk(link)] } } };
  });
}

/** True when this device has anything to send: someone in a class, or a removal to tell the server about. */
export function hasClassWork(settings: { classLinks?: Record<string, ClassLink>; classRemovals?: unknown[] }): boolean {
  return Object.values(settings.classLinks ?? {}).some((link) => !link.ended) || (settings.classRemovals?.length ?? 0) > 0;
}

/** YYYY-MM-DD on this device's calendar: a key, never shown. */
export function localDay(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const STAGES: readonly SyncStage[] = ['read', 'write', 'speak', 'watch', 'reflect'];

const isSlug = (id: string) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);

/** The learner's scores, answers and writing, only of the kinds given (./sharing.ts). Never recordings, planning notes or anything else. */
export function sharedWork(kinds: readonly ShareKind[], progress: readonly LessonProgress[], quizzes: readonly SectionQuizRecord[]): SharedData[] {
  const list: SharedData[] = [];
  let left = MAX_SHARED_WRITING;
  const cut = (text: string): string => {
    const kept = text.slice(0, Math.min(MAX_SHARED_TEXT, left));
    left -= kept.length;
    return kept;
  };
  const written = (texts: Array<[string, string]>) => Object.fromEntries(texts.filter(([, text]) => text.trim() !== '').map(([key, text]) => [key, cut(text)]));
  if (kinds.length === 0) return list;
  for (const { sectionId: id, latest, best } of quizzes.slice(0, 60)) {
    if (!isSlug(id)) continue;
    if (kinds.includes('scores')) list.push({ kind: 'scores', scope: 'section', id, data: { latest: latest.score, total: latest.total, best: best.score, bestTotal: best.total } });
    if (kinds.includes('answers')) list.push({ kind: 'answers', scope: 'section', id, data: { chosen: latest.answers } });
  }
  const newestFirst = [...progress].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  for (const p of newestFirst.filter((item) => isSlug(item.lessonId)).slice(0, 200)) {
    const id = p.lessonId;
    const choices = Object.entries(p.checkAnswers).flatMap(([index, answer]) => (answer.type === 'choice' ? [[index, answer] as const] : []));
    if (choices.length > 0) {
      if (kinds.includes('scores')) list.push({ kind: 'scores', scope: 'lesson', id, data: { right: choices.filter(([, a]) => a.correct).length, total: choices.length } });
      if (kinds.includes('answers')) list.push({ kind: 'answers', scope: 'lesson', id, data: { chosen: Object.fromEntries(choices.map(([index, a]) => [index, a.selected])) } });
    }
    if (kinds.includes('writing')) {
      const text = p.writing.text.trim() === '' ? '' : cut(p.writing.text);
      const reflections = written(Object.entries(p.reflections));
      const thoughts = written(Object.entries(p.checkAnswers).flatMap(([index, a]) => (a.type === 'think' ? [[index, a.text] as [string, string]] : [])));
      if (text || Object.keys(reflections).length > 0 || Object.keys(thoughts).length > 0) list.push({ kind: 'writing', scope: 'lesson', id, data: { text, reflections, thoughts } });
    }
  }
  return list;
}

/**
 * What the device sends for one learner: the name on the device, language,
 * reading level, each lesson's finished steps and times, how many times each
 * section check was tried, and the days they worked since `since`. What they
 * scored, chose or wrote goes only where the class asks for it and they said
 * yes (sharedNow). Never what they recorded.
 */
export function snapshotFor(
  learner: Learner,
  link: ClassLink,
  progress: readonly LessonProgress[],
  quizzes: readonly SectionQuizRecord[],
  preferredLevel: ReadingLevel | null,
): SyncLearner {
  const since = link.lastSentAt ?? null;
  const days = new Set<string>();
  const addDay = (iso: string | null | undefined) => {
    if (!iso || (since && iso <= since)) return;
    const d = localDay(iso);
    if (d) days.add(d);
  };
  for (const p of progress) {
    addDay(p.startedAt);
    addDay(p.updatedAt);
    addDay(p.completedAt);
  }
  for (const q of quizzes) addDay(q.latest.finishedAt);
  const shared = sharedWork(sharedNow(link), progress, quizzes);
  return {
    id: link.id,
    secret: link.secret,
    classCode: link.code,
    nickname: learner.name.trim().replace(/\s+/g, ' ').slice(0, MAX_NICKNAME) || '?',
    language: learner.language ?? null,
    readingLevel: learner.readingLevel ?? preferredLevel,
    progress: progress
      .filter((p) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(p.lessonId))
      .slice(0, 200)
      .map((p) => ({
        lessonId: p.lessonId,
        courseId: previewCourseOfLesson(p.lessonId)?.id ?? DEFAULT_COURSE_ID,
        stagesDone: p.stagesDone.filter((stage, i, all) => STAGES.includes(stage) && all.indexOf(stage) === i),
        currentStage: STAGES.includes(p.currentStage) ? p.currentStage : null,
        startedAt: p.startedAt || null,
        updatedAt: p.updatedAt || null,
        completedAt: p.completedAt,
      })),
    checks: quizzes.slice(0, 60).map((q) => ({
      sectionId: q.sectionId,
      attempts: q.attempts,
      lastAt: q.latest.finishedAt || null,
    })),
    days: [...days].sort().slice(-MAX_DAYS_PER_LEARNER),
    ...(link.agreed?.length ? { agreed: link.agreed } : {}),
    ...(shared.length > 0 ? { shared } : {}),
  };
}

/** A fingerprint of a snapshot without its days and secret, so an unchanged learner isn't sent again. */
export function fingerprint(learner: SyncLearner): string {
  const { days: _days, secret: _secret, ...rest } = learner;
  const text = JSON.stringify(rest);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${text.length}:${(hash >>> 0).toString(36)}`;
}
