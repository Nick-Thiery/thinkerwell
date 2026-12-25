/**
 * Sends the progress of this device's learners who joined an online class
 * (docs/notes/online-classes.md), when there is something new and the
 * device is online: shortly after the app opens, every two minutes while it
 * is on screen, when the connection comes back, and as the page is hidden.
 * Loaded only on a device where someone joined a class (./ClassSyncGate.tsx).
 * A failed send changes nothing; the next one tries again.
 */
import { getStore, type ClassLink } from '../storage';
import { lookupClass, sendSync } from './client';
import { fingerprint, newLinkIdentity, snapshotFor } from './links';
import { SYNC_BATCH_BYTES, type SyncLearner, type SyncRemoval, type SyncResponse } from './protocol';
import { checkShareKinds } from './sharing';

const EVERY_MS = 2 * 60_000;
const FIRST_MS = 3_000;
/** How often an open device asks whether its classes share something new. */
const CLASS_CHECK_MS = 10 * 60_000;
/** Send an unchanged learner again after this long, so their teacher sees they are still around. */
const REFRESH_MS = 3 * 86_400_000;

let running = false;

/** As many learners as one request takes: 30, or fewer where they share a lot of writing (always at least one). */
export function firstBatch<S extends { snapshot: SyncLearner }>(sending: readonly S[]): S[] {
  const batch: S[] = [];
  let bytes = 0;
  for (const item of sending.slice(0, 30)) {
    bytes += new TextEncoder().encode(JSON.stringify(item.snapshot)).length;
    if (batch.length > 0 && bytes > SYNC_BATCH_BYTES) break;
    batch.push(item);
  }
  return batch;
}

/**
 * Asks whether each class someone here is in shares something new (its
 * teacher switched writing on, say), so the learner's Home can ask them. Only
 * the class's code is sent. A failed look changes nothing.
 */
export async function checkClasses(): Promise<void> {
  const store = await getStore();
  const { classLinks = {} } = await store.getSettings();
  const codes = new Set(Object.values(classLinks).flatMap((link) => (link.ended ? [] : [link.code])));
  for (const code of codes) {
    let shares;
    try {
      shares = checkShareKinds((await lookupClass(code)).shares ?? []);
    } catch {
      continue;
    }
    if (!shares) continue;
    const found = shares;
    const same = (link: ClassLink) => (link.shares ?? []).join() === found.join();
    if (Object.values(classLinks).every((link) => link.code !== code || link.ended || same(link))) continue;
    await store.changeSettings((current) => ({
      classLinks: Object.fromEntries(
        Object.entries(current.classLinks ?? {}).map(([learnerId, link]) => [learnerId, link.code === code && !link.ended && !same(link) ? { ...link, shares: found } : link]),
      ),
    }));
  }
}

/** One sync now. Resolves to what happened, for the tests. */
export async function syncClasses(options: { keepalive?: boolean; now?: () => Date } = {}): Promise<'sent' | 'nothing' | 'failed'> {
  if (running) return 'nothing';
  running = true;
  try {
    const now = options.now ?? (() => new Date());
    const store = await getStore();
    const settings = await store.getSettings();
    const links = settings.classLinks ?? {};
    const learners = new Map((await store.listLearners()).map((learner) => [learner.id, learner]));
    const builtAt = now().toISOString();

    const sending: Array<{
      learnerId: string;
      link: ClassLink;
      snapshot: SyncLearner;
      fp: string;
    }> = [];
    const removals: SyncRemoval[] = [...(settings.classRemovals ?? [])];
    const gone: string[] = [];
    for (const [learnerId, link] of Object.entries(links)) {
      if (link.ended) continue;
      const learner = learners.get(learnerId);
      if (!learner) {
        removals.push({ id: link.id, secret: link.secret });
        gone.push(learnerId);
        continue;
      }
      const [progress, quizzes] = await Promise.all([store.listProgress(learnerId), store.listQuizRecords(learnerId)]);
      const snapshot = snapshotFor(learner, link, progress, quizzes, settings.preferredReadingLevel);
      const fp = fingerprint(snapshot);
      const stale = !link.lastSentAt || Date.parse(builtAt) - Date.parse(link.lastSentAt) > REFRESH_MS;
      if (fp !== link.lastSentHash || stale || snapshot.days.length > 0) sending.push({ learnerId, link, snapshot, fp });
    }
    if (sending.length === 0 && removals.length === 0) return 'nothing';

    const batch = firstBatch(sending);
    let results: Record<string, string>;
    let sharing: SyncResponse['sharing'];
    try {
      ({ results, sharing } = await sendSync(
        {
          action: 'sync',
          learners: batch.map((s) => s.snapshot),
          removals: removals.slice(0, 30),
        },
        options.keepalive,
      ));
    } catch {
      return 'failed';
    }

    const sentRemovals = new Set(removals.slice(0, 30).map((r) => r.id));
    await store.changeSettings((current) => {
      const next: Record<string, ClassLink> = { ...current.classLinks };
      for (const learnerId of gone) {
        if (next[learnerId] && sentRemovals.has(next[learnerId].id)) delete next[learnerId];
      }
      for (const { learnerId, link, fp } of batch) {
        const saved = next[learnerId];
        // The learner left or joined another class meanwhile: leave the new state alone.
        if (!saved || saved.id !== link.id) continue;
        const outcome = results[link.id];
        if (outcome === 'saved') {
          const shares = checkShareKinds(sharing?.[link.id]);
          next[learnerId] = { ...saved, lastSentAt: builtAt, lastSentHash: fp, ...(shares && (shares.length > 0 || saved.shares) ? { shares } : {}) };
        }
        else if (outcome === 'removed' || outcome === 'unknown-class') next[learnerId] = { ...saved, ended: 'removed' };
        else if (outcome === 'forbidden') {
          // The id belongs to someone else (it came from another device): join again as a new learner.
          const { lastSentAt: _a, lastSentHash: _b, ...rest } = saved;
          next[learnerId] = { ...rest, ...newLinkIdentity() };
        }
      }
      return {
        classLinks: next,
        classRemovals: (current.classRemovals ?? []).filter((r) => !sentRemovals.has(r.id)),
      };
    });
    return 'sent';
  } catch {
    return 'failed';
  } finally {
    running = false;
  }
}

/** Starts syncing; returns a function that stops it. */
export function startClassSync(): () => void {
  let checkedAt = 0;
  const tick = () => {
    if (document.visibilityState !== 'visible') return;
    const look = Date.now() - checkedAt >= CLASS_CHECK_MS && navigator.onLine;
    if (look) checkedAt = Date.now();
    // What the class shares now, first: a kind switched off is then left out of this send.
    void (look ? checkClasses().catch(() => undefined) : Promise.resolve()).then(() => syncClasses());
  };
  const first = window.setTimeout(tick, FIRST_MS);
  const timer = window.setInterval(tick, EVERY_MS);
  const online = () => void syncClasses();
  const hidden = () => {
    if (document.visibilityState === 'hidden') void syncClasses({ keepalive: true });
  };
  window.addEventListener('online', online);
  document.addEventListener('visibilitychange', hidden);
  return () => {
    window.clearTimeout(first);
    window.clearInterval(timer);
    window.removeEventListener('online', online);
    document.removeEventListener('visibilitychange', hidden);
  };
}
